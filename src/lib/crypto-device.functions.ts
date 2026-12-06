import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cryptoDeviceClientAuth } from "@/lib/crypto-device-auth-middleware";

type OperatingSystem = "windows" | "macos" | "linux";
type DeviceInput = { deviceName: string; operatingSystem: OperatingSystem };

function cleanDeviceInput(data: DeviceInput): DeviceInput {
  if (!data || typeof data.deviceName !== "string" || data.deviceName.trim().length < 1 || data.deviceName.trim().length > 80) {
    throw new Error("Device name must contain 1–80 characters.");
  }
  if (!["windows", "macos", "linux"].includes(data.operatingSystem)) {
    throw new Error("Unsupported desktop operating system.");
  }
  return { deviceName: data.deviceName.trim(), operatingSystem: data.operatingSystem };
}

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
    throw new Error("Pairing security check is unavailable. Please try again from the official website.");
  }
  const ipHash = createHmac("sha256", serviceKey).update(requestIp).digest("hex");
  // The RPC is private to service_role. Fail closed if the rate-limit service is unavailable.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (db as any).rpc("consume_crypto_pairing_rate_limit", { p_ip_hash: ipHash });
  if (error) throw new Error("Pairing security check failed. Please try again later.");
  if (data !== true) throw new Error("Too many pairing attempts. Wait 10 minutes before trying again.");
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
  .inputValidator((data: DeviceInput) => cleanDeviceInput(data))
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
      message: "Enter the displayed pairing code in your signed-in Crypto Harvest Hub account. Keep the challenge secret on this device.",
    };
  });

export const approveCryptoDevicePairing = createServerFn({ method: "POST" })
  .inputValidator((data: { code: string }) => {
    if (!data || typeof data.code !== "string" || !/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(data.code)) {
      throw new Error("Enter the 8-character pairing code shown on your desktop.");
    }
    return { code: data.code };
  })
  .middleware([cryptoDeviceClientAuth, requireSupabaseAuth])
  .handler(async ({ data, context }) => {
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

    if (lookupError || !challenge) throw new Error("Pairing code is invalid, expired, or already used.");

    const { data: approved, error } = await db
      .from("crypto_device_pairing_challenges")
      .update({ status: "approved", user_id: context.userId, approved_at: now })
      .eq("id", challenge.id)
      .eq("status", "pending")
      .gt("expires_at", now)
      .select("id")
      .maybeSingle();

    if (error || !approved) throw new Error("This pairing code was already approved or expired. Generate a new code.");
    return { approved: true, deviceName: challenge.device_name, operatingSystem: challenge.operating_system };
  });


export const getCryptoDevicePairingStatus = createServerFn({ method: "POST" })
  .inputValidator((data: { code: string; challengeSecret: string }) => {
    if (!data || typeof data.code !== "string" || !/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(data.code)) {
      throw new Error("Invalid pairing code.");
    }
    if (typeof data.challengeSecret !== "string" || data.challengeSecret.length < 40 || data.challengeSecret.length > 100) {
      throw new Error("Invalid device challenge secret.");
    }
    return data;
  })
  .handler(async ({ data }) => {
    const db = adminClient();
    const { data: challenge, error } = await db
      .from("crypto_device_pairing_challenges")
      .select("status,expires_at,challenge_secret_hash")
      .eq("code_hash", sha256(data.code))
      .maybeSingle();
    if (error || !challenge || !safeHashEqual(challenge.challenge_secret_hash, sha256(data.challengeSecret))) {
      throw new Error("Pairing request not found or device proof is invalid.");
    }
    if (challenge.status === "pending" && new Date(challenge.expires_at).getTime() <= Date.now()) {
      return { status: "expired" as const, canExchange: false };
    }
    return {
      status: challenge.status as "pending" | "approved" | "consumed" | "expired" | "revoked",
      canExchange: challenge.status === "approved" && new Date(challenge.expires_at).getTime() > Date.now(),
    };
  });

export const exchangeCryptoDevicePairing = createServerFn({ method: "POST" })
  .inputValidator((data: { code: string; challengeSecret: string; appVersion?: string }) => {
    if (!data || typeof data.code !== "string" || !/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(data.code)) {
      throw new Error("Invalid pairing code.");
    }
    if (typeof data.challengeSecret !== "string" || data.challengeSecret.length < 40 || data.challengeSecret.length > 100) {
      throw new Error("Invalid device challenge secret.");
    }
    const appVersion = typeof data.appVersion === "string" ? data.appVersion.slice(0, 40) : null;
    return { code: data.code, challengeSecret: data.challengeSecret, appVersion };
  })
  .handler(async ({ data }) => {
    const db = adminClient();
    const { data: challenge, error: lookupError } = await db
      .from("crypto_device_pairing_challenges")
      .select("id,user_id,device_name,operating_system,challenge_secret_hash")
      .eq("code_hash", sha256(data.code))
      .eq("status", "approved")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (lookupError || !challenge || !challenge.user_id || !safeHashEqual(challenge.challenge_secret_hash, sha256(data.challengeSecret))) {
      throw new Error("Pairing has not been approved, has expired, or the device proof is invalid.");
    }

    // Conditional update is the single-use gate: only one concurrent exchange can consume this challenge.
    const consumedAt = new Date().toISOString();
    const { data: consumed, error: consumeError } = await db
      .from("crypto_device_pairing_challenges")
      .update({ status: "consumed", consumed_at: consumedAt })
      .eq("id", challenge.id)
      .eq("status", "approved")
      .gt("expires_at", consumedAt)
      .select("id")
      .maybeSingle();

    if (consumeError || !consumed) throw new Error("This pairing challenge has already been exchanged. Create a new one.");

    const credential = randomBytes(32).toString("base64url");
    const { data: device, error: deviceError } = await db
      .from("crypto_devices")
      .insert({
        user_id: challenge.user_id,
        device_name: challenge.device_name,
        operating_system: challenge.operating_system,
        app_version: data.appVersion,
        status: "paired",
        credential_hash: sha256(credential),
        last_seen_at: consumedAt,
      })
      .select("id")
      .single();

    if (deviceError || !device) {
      throw new Error("Pairing was consumed but device registration failed. Start a new pairing request.");
    }

    await db.from("crypto_device_pairing_challenges").update({ device_id: device.id }).eq("id", challenge.id);
    return {
      deviceId: device.id,
      deviceCredential: credential,
      issuedAt: consumedAt,
      message: "Store this credential in the operating system secure credential vault. It is shown only once.",
    };
  });

export const listMyCryptoDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = adminClient();
    const { data, error } = await db
      .from("crypto_devices")
      .select("id,device_name,operating_system,app_version,status,created_at,last_seen_at,revoked_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not load your paired devices.");
    return data ?? [];
  });

export const revokeMyCryptoDevice = createServerFn({ method: "POST" })
  .inputValidator((data: { deviceId: string }) => {
    if (!data || typeof data.deviceId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.deviceId)) {
      throw new Error("Invalid device identifier.");
    }
    return data;
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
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
  .inputValidator((data: { deviceCredential: string; appVersion?: string }) => {
    if (!data || typeof data.deviceCredential !== "string" || data.deviceCredential.length < 40 || data.deviceCredential.length > 100) {
      throw new Error("Invalid device credential.");
    }
    return {
      deviceCredential: data.deviceCredential,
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
