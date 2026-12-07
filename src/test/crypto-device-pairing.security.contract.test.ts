import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207001000_secure_crypto_device_pairing_rate_limit.sql"),
  "utf8",
);
const exchangeMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207003000_atomic_crypto_device_pairing_exchange.sql"),
  "utf8",
);
const functions = readFileSync(
  resolve(process.cwd(), "src/lib/crypto-device.functions.ts"),
  "utf8",
);

describe("crypto desktop pairing abuse and atomicity contract", () => {
  it("keeps rate-limit records inaccessible to client roles", () => {
    expect(migration).toMatch(/alter table public\.crypto_device_pairing_rate_limits enable row level security/i);
    expect(migration).toMatch(/revoke all on table public\.crypto_device_pairing_rate_limits from anon, authenticated, public/i);
    expect(migration).toMatch(/grant all on table public\.crypto_device_pairing_rate_limits to service_role/i);
  });

  it("uses a bounded per-IP window and service-role-only rate-limit RPC", () => {
    expect(migration).toMatch(/window_started_at <= v_now - interval '10 minutes'/i);
    expect(migration).toMatch(/return v_count <= 5/i);
    expect(migration).toMatch(/revoke all on function public\.consume_crypto_pairing_rate_limit\(text\) from public, anon, authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.consume_crypto_pairing_rate_limit\(text\) to service_role/i);
    expect(functions).toMatch(/createHmac\("sha256", serviceKey\)/);
    expect(functions).toMatch(/consume_crypto_pairing_rate_limit/);
  });

  it("consumes only approved, unexpired challenges with a matching device proof", () => {
    expect(exchangeMigration).toMatch(/set status = 'consumed', consumed_at = v_now/i);
    expect(exchangeMigration).toMatch(/challenge_secret_hash = p_challenge_secret_hash/i);
    expect(exchangeMigration).toMatch(/status = 'approved'/i);
    expect(exchangeMigration).toMatch(/expires_at > v_now/i);
    expect(exchangeMigration).toMatch(/user_id is not null/i);
  });

  it("creates the paired device in the same database transaction as challenge consumption", () => {
    expect(exchangeMigration).toMatch(/language plpgsql\s+security invoker/i);
    expect(exchangeMigration).toMatch(/insert into public\.crypto_devices/i);
    expect(exchangeMigration).toMatch(/update public\.crypto_device_pairing_challenges\s+set device_id = v_device_id/i);
    expect(exchangeMigration).toMatch(/revoke all on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) from public, anon, authenticated/i);
    expect(exchangeMigration).toMatch(/grant execute on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) to service_role/i);
  });


  it("protects pairing status polling with the device-held challenge proof", () => {
    const statusHandler = functions.split("export const getCryptoDevicePairingStatus")[1]?.split(
      "export const exchangeCryptoDevicePairing",
    )[0] ?? "";
    expect(statusHandler).toMatch(/select\(["']status,expires_at,challenge_secret_hash["']\)/);
    expect(statusHandler).toMatch(/safeHashEqual\(challenge\.challenge_secret_hash,\s*sha256\(data\.challengeSecret\)\)/);
    expect(statusHandler).toMatch(/status:\s*challenge\.status/);
    expect(statusHandler).toMatch(/canExchange:\s*challenge\.status === ["']approved["'] &&[\s\S]*?expires_at/);
    expect(statusHandler).not.toMatch(/deviceCredential|credential_hash|user_id/);
  });

  it("fails closed when the rate-limit service is unavailable", () => {
    expect(functions).toMatch(/if \(error\) throw new Error\("Pairing security check failed/i);
    expect(functions).toMatch(/if \(data !== true\)\s*throw new Error\("Too many pairing attempts/i);
  });
  
  it("binds device heartbeats to an active credential without exposing the credential", () => {
    const heartbeatHandler = functions.split("export const heartbeatCryptoDevice")[1] ?? "";
    expect(heartbeatHandler).toMatch(/validateDeviceCredential\(data\?\.deviceCredential\)/);
    expect(heartbeatHandler).toMatch(/credential_hash",\s*sha256\(data\.deviceCredential\)/);
    expect(heartbeatHandler).toMatch(/\.eq\("status",\s*"paired"\)/);
    expect(heartbeatHandler).toMatch(/\.is\("revoked_at",\s*null\)/);
    expect(heartbeatHandler).toMatch(/select\("id,status"\)/);
    expect(heartbeatHandler).not.toMatch(/deviceCredential:\s*data\.deviceCredential/);
    expect(heartbeatHandler).not.toMatch(/credential_hash:\s*data\.deviceCredential/);
  });

});
