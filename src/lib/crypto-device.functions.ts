import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseFunctionAuth } from "@/lib/supabase-function-auth";
import { cryptoDeviceClientAuth } from "@/lib/crypto-device-auth-middleware";
import { assertModuleAccess } from "@/lib/module-access";
import {
  cleanDeviceInput,
  validateChallengeSecret,
  validateDeviceCredential,
  validateDeviceId,
  validatePairingCode,
  type DeviceInput,
} from "@/lib/crypto-device.validation";

function adminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASESERVICEROLEKEY;
  if (!url || !key) throw new Error("Secure device pairing is not configured on the server.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function enforcePairingRateLimit(db: ReturnType<typeof adminClient>) {
  const requestIp = getRequestHeader("x-real-ip")?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASESERVICEROLEKEY;
  if (!requestIp || requestIp.length > 128 || !serviceKey) {
    throw new Error(
      "Pairing security check is unavailable. Please try again from the official website.",
    );
  }
  const ipHash = createHmac("sha256", serviceKey).update(requestIp).digest("hex");
  // The RPC is private to service_role. Fail closed if the rate-limit service is unavailable.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (db as any).rpc("consume_crypto_pairing_rate_limit", {
    p_ip_hash: ipHash,
  });
  if (error) throw new Error("Pairing security check failed. Please try again later.");
  if (data !== true)
    throw new Error("Too many pairing attempts. Wait 10 minutes before trying again.");
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function safeHashEqual(a: string, b: string) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

function randomCode() {
  // Crockford-style alphabet avoids visually ambiguous characters.
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = randomBytes(8);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export const startCryptoDevicePairing = createServerFn({ method: "POST" })
  .validator((data: DeviceInput) => cleanDeviceInput(data))
  .handler(async ({ data }) => {
    const db = adminClient();
    await enforcePairingRateLimit(db);
    const code = randomCode();
    const challengeSecret = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { error } = await db.from("crypto_device_pairing_challenges").insert({
      device_name: data.deviceName,
      operating_system: data.operatingSystem,
      code_hash: sha256(code),
      challenge_secret_hash: sha256(challengeSecret),
      expires_at: expiresAt,
      status: "pending",
    });
    if (error) throw new Error("Could not create a pairing challenge. Please try again.");

    return {
      code,
      challengeSecret,
      expiresAt,
      pollIntervalSeconds: 3,
      message:
        "Enter the displayed pairing code in your signed-in Crypto Harvest Hub account. Keep the challenge secret on this device.",
    };
  });

export const approveCryptoDevicePairing = createServerFn({ method: "POST" })
  .validator((data: { code: string }) => {
    return { code: validatePairingCode(data?.code) };
  })
  .middleware([cryptoDeviceClientAuth, requireSupabaseFunctionAuth])
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const db = adminClient();
    await enforcePairingRateLimit(db);
    const now = new Date().toISOString();
    const { data: challenge, error: lookupError } = await db
      .from("crypto_device_pairing_challenges")
      .select("id,device_name,operating_system,expires_at")
      .eq("code_hash", sha256(data.code))
      .eq("status", "pending")
      .gt("expires_at", now)
      .maybeSingle();

    if (lookupError || !challenge)
      throw new Error("Pairing code is invalid, expired, or already used.");

    const { data: approved, error } = await db
      .from("crypto_device_pairing_challenges")
      .update({ status: "approved", user_id: context.userId, approved_at: now })
      .eq("id", challenge.id)
      .eq("status", "pending")
      .gt("expires_at", now)
      .select("id")
      .maybeSingle();

    if (error || !approved)
      throw new Error("This pairing code was already approved or expired. Generate a new code.");
    return {
      approved: true,
      deviceName: challenge.device_name,
      operatingSystem: challenge.operating_system,
    };
  });

export const getCryptoDevicePairingStatus = createServerFn({ method: "POST" })
  .validator((data: { code: string; challengeSecret: string }) => {
    return {
      code: validatePairingCode(data?.code),
      challengeSecret: validateChallengeSecret(data?.challengeSecret),
    };
  })
  .handler(async ({ data }) => {
    const db = adminClient();
    const { data: challenge, error } = await db
      .from("crypto_device_pairing_challenges")
      .select("status,expires_at,challenge_secret_hash")
      .eq("code_hash", sha256(data.code))
      .maybeSingle();
    if (
      error ||
      !challenge ||
      !safeHashEqual(challenge.challenge_secret_hash, sha256(data.challengeSecret))
    ) {
      throw new Error("Pairing request not found or device proof is invalid.");
    }
    if (challenge.status === "pending" && new Date(challenge.expires_at).getTime() <= Date.now()) {
      return { status: "expired" as const, canExchange: false };
    }
    return {
      status: challenge.status as "pending" | "approved" | "consumed" | "expired" | "revoked",
      canExchange:
        challenge.status === "approved" && new Date(challenge.expires_at).getTime() > Date.now(),
    };
  });

export const exchangeCryptoDevicePairing = createServerFn({ method: "POST" })
  .validator((data: { code: string; challengeSecret: string; appVersion?: string }) => {
    const code = validatePairingCode(data?.code);
    const challengeSecret = validateChallengeSecret(data?.challengeSecret);
    const appVersion = typeof data.appVersion === "string" ? data.appVersion.slice(0, 40) : null;
    return { code, challengeSecret, appVersion };
  })
  .handler(async ({ data }) => {
    const db = adminClient();
    await enforcePairingRateLimit(db);
    const { data: challenge, error: lookupError } = await db
      .from("crypto_device_pairing_challenges")
      .select("id,user_id,device_name,operating_system,challenge_secret_hash")
      .eq("code_hash", sha256(data.code))
      .eq("status", "approved")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (
      lookupError ||
      !challenge ||
      !challenge.user_id ||
      !safeHashEqual(challenge.challenge_secret_hash, sha256(data.challengeSecret))
    ) {
      throw new Error(
        "Pairing has not been approved, has expired, or the device proof is invalid.",
      );
    }

    // One database transaction consumes the challenge and registers the device.
    // If the insert fails, PostgreSQL rolls back the challenge consumption as well.
    const credential = randomBytes(32).toString("base64url");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: deviceId, error: pairingError } = await (db as any).rpc(
      "complete_crypto_device_pairing",
      {
        p_challenge_id: challenge.id,
        p_challenge_secret_hash: sha256(data.challengeSecret),
        p_credential_hash: sha256(credential),
        p_app_version: data.appVersion,
      },
    );

    if (pairingError || typeof deviceId !== "string") {
      throw new Error("Pairing could not be completed safely. Start a new pairing request.");
    }

    return {
      deviceId,
      deviceCredential: credential,
      issuedAt: new Date().toISOString(),
      message:
        "Store this credential in the operating system secure credential vault. It is shown only once.",
    };
  });

export const listMyCryptoDevices = createServerFn({ method: "GET" })
  .middleware([cryptoDeviceClientAuth, requireSupabaseFunctionAuth])
  .handler(async ({ context }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const db = adminClient();
    const { data, error } = await db
      .from("crypto_devices")
      .select(
        "id,device_name,operating_system,app_version,status,created_at,last_seen_at,revoked_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not load your paired devices.");
    return data ?? [];
  });

export const revokeMyCryptoDevice = createServerFn({ method: "POST" })
  .validator((data: { deviceId: string }) => {
    return { deviceId: validateDeviceId(data?.deviceId) };
  })
  .middleware([cryptoDeviceClientAuth, requireSupabaseFunctionAuth])
  .handler(async ({ data, context }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const db = adminClient();
    const now = new Date().toISOString();
    const { data: revoked, error } = await db
      .from("crypto_devices")
      .update({ status: "revoked", revoked_at: now, credential_hash: null })
      .eq("id", data.deviceId)
      .eq("user_id", context.userId)
      .neq("status", "revoked")
      .select("id")
      .maybeSingle();
    if (error || !revoked) throw new Error("Device not found or already revoked.");
    return { revoked: true, deviceId: revoked.id };
  });

export const heartbeatCryptoDevice = createServerFn({ method: "POST" })
  .validator((data: { deviceCredential: string; appVersion?: string }) => {
    return {
      deviceCredential: validateDeviceCredential(data?.deviceCredential),
      appVersion: typeof data.appVersion === "string" ? data.appVersion.slice(0, 40) : null,
    };
  })
  .handler(async ({ data }) => {
    const db = adminClient();
    const now = new Date().toISOString();
    const { data: device, error } = await db
      .from("crypto_devices")
      .update({ last_seen_at: now, ...(data.appVersion ? { app_version: data.appVersion } : {}) })
      .eq("credential_hash", sha256(data.deviceCredential))
      .eq("status", "paired")
      .is("revoked_at", null)
      .select("id,status")
      .maybeSingle();
    if (error || !device) throw new Error("Device credential is invalid or has been revoked.");
    return { active: true, deviceId: device.id, checkedAt: now };
  });
