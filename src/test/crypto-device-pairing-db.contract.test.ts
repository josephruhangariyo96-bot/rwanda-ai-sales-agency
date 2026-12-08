import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizeClientIp } from "@/lib/crypto-client-ip";

const registryMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206215401_create_secure_crypto_device_registry.sql"),
  "utf8",
);
const rateLimitMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207001000_secure_crypto_device_pairing_rate_limit.sql"),
  "utf8",
);
const boundedRateLimitMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207190001_bound_crypto_pairing_rate_limit_counter.sql"),
  "utf8",
);
const deviceRevocationMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207200001_secure_crypto_device_revocation.sql"),
  "utf8",
);
const pairingExchangeMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207003000_atomic_crypto_device_pairing_exchange.sql"),
  "utf8",
);

const cryptoDeviceFunctions = readFileSync(
  resolve(process.cwd(), "src/lib/crypto-device.functions.ts"),
  "utf8",
);

describe("crypto device pairing database security contract", () => {
  it("keeps device and challenge tables protected by RLS", () => {
    expect(registryMigration).toMatch(/alter table public\.crypto_devices enable row level security/i);
    expect(registryMigration).toMatch(/alter table public\.crypto_device_pairing_challenges enable row level security/i);
    expect(registryMigration).toMatch(/revoke all on public\.crypto_devices from anon, authenticated/i);
    expect(registryMigration).toMatch(/revoke all on public\.crypto_device_pairing_challenges from anon, authenticated/i);
    expect(registryMigration).not.toMatch(/grant (?:select|insert|update|delete|all) on public\.crypto_device_pairing_challenges to (?:anon|authenticated)/i);
  });

  it("limits authenticated device reads to the owning user and does not grant client writes", () => {
    expect(registryMigration).toMatch(/create policy "Users can view their own crypto devices"[\s\S]*?for select to authenticated[\s\S]*?using \(\(select auth\.uid\(\)\) = user_id\)/i);
    expect(registryMigration).not.toMatch(/grant (?:insert|update|delete|all) on public\.crypto_devices to authenticated/i);
  });

  it("uses a service-role-only atomic upsert for pairing rate limits", () => {
    expect(rateLimitMigration).toMatch(/alter table public\.crypto_device_pairing_rate_limits enable row level security/i);
    expect(rateLimitMigration).toMatch(/revoke all on table public\.crypto_device_pairing_rate_limits from anon, authenticated, public/i);
    expect(rateLimitMigration).toMatch(/grant all on table public\.crypto_device_pairing_rate_limits to service_role/i);
    expect(rateLimitMigration).toMatch(/security invoker[\s\S]*?set search_path = pg_catalog, public/i);
    expect(rateLimitMigration).toMatch(/on conflict \(ip_hash\) do update/i);
    expect(rateLimitMigration).toMatch(/request_count = case[\s\S]*?request_count \+ 1/i);
    expect(rateLimitMigration).toMatch(/return v_count <= 5/i);
    expect(rateLimitMigration).toMatch(/revoke all on function public\.consume_crypto_pairing_rate_limit\(text\) from public, anon, authenticated/i);
    expect(rateLimitMigration).toMatch(/grant execute on function public\.consume_crypto_pairing_rate_limit\(text\) to service_role/i);
  });

  it("saturates the rate-limit counter at its database constraint", () => {
    expect(boundedRateLimitMigration).toMatch(/least\(public\.crypto_device_pairing_rate_limits\.request_count \+ 1, 100000\)/i);
    expect(boundedRateLimitMigration).toMatch(/return v_count <= 5/i);
    expect(boundedRateLimitMigration).toMatch(/revoke all on function public\.consume_crypto_pairing_rate_limit\(text\) from public, anon, authenticated/i);
    expect(boundedRateLimitMigration).toMatch(/grant execute on function public\.consume_crypto_pairing_rate_limit\(text\) to service_role/i);
  });

  it("revokes only the owner's active paired device and records a revocation timestamp", () => {
    expect(deviceRevocationMigration).toMatch(/set status = 'revoked',[\s\S]*?revoked_at = now\(\),[\s\S]*?credential_hash = null/i);
    expect(deviceRevocationMigration).toMatch(/where id = p_device_id[\s\S]*?and user_id = p_user_id[\s\S]*?and status = 'paired'[\s\S]*?and revoked_at is null/i);
    expect(deviceRevocationMigration).toMatch(/get diagnostics v_rows = row_count/i);
    expect(deviceRevocationMigration).toMatch(/return v_rows = 1/i);
    expect(deviceRevocationMigration).toMatch(/revoke all on function public\.revoke_crypto_device\(uuid, uuid\) from public, anon, authenticated/i);
    expect(deviceRevocationMigration).toMatch(/grant execute on function public\.revoke_crypto_device\(uuid, uuid\) to service_role/i);
    expect(deviceRevocationMigration).toMatch(/caller must authenticate and derive owner ID server-side/i);
  });

  it("validates hashed pairing proofs before consuming an approved, unexpired challenge", () => {
    expect(pairingExchangeMigration).toMatch(/p_challenge_secret_hash !~ '\^\[0-9a-f\]\{64\}\$'/i);
    expect(pairingExchangeMigration).toMatch(/p_credential_hash !~ '\^\[0-9a-f\]\{64\}\$'/i);
    expect(pairingExchangeMigration).toMatch(/status = 'consumed'[\s\S]*?status = 'approved'[\s\S]*?expires_at > v_now[\s\S]*?user_id is not null/i);
    expect(pairingExchangeMigration).toMatch(/if v_user_id is null then[\s\S]*?raise exception/i);
  });

  it("stores only hashed pairing material and enforces unique device credentials", () => {
    expect(registryMigration).toMatch(/code_hash text not null unique/i);
    expect(registryMigration).toMatch(/challenge_secret_hash text not null/i);
    expect(registryMigration).toMatch(/constraint crypto_devices_credential_hash_unique unique \(credential_hash\)/i);
    expect(registryMigration).toMatch(/constraint crypto_devices_paired_has_credential check \(status <> 'paired' or credential_hash is not null\)/i);
    expect(registryMigration).toMatch(/constraint crypto_device_pairing_expiry check \(expires_at > created_at\)/i);
  });

  it("consumes a challenge with a single guarded state transition", () => {
    expect(pairingExchangeMigration).toMatch(/update public\.crypto_device_pairing_challenges[\s\S]*?set status = 'consumed', consumed_at = v_now[\s\S]*?where id = p_challenge_id[\s\S]*?and challenge_secret_hash = p_challenge_secret_hash[\s\S]*?and status = 'approved'[\s\S]*?and expires_at > v_now[\s\S]*?and user_id is not null[\s\S]*?returning user_id/i);
    expect(pairingExchangeMigration).toMatch(/if v_user_id is null then[\s\S]*?raise exception 'Pairing challenge is invalid, expired, or already consumed'/i);
  });

  it("creates the paired device and links it to the consumed challenge in one database function", () => {
    expect(pairingExchangeMigration).toMatch(/insert into public\.crypto_devices[\s\S]*?'paired', p_credential_hash, v_now/i);
    expect(pairingExchangeMigration).toMatch(/returning id into v_device_id/i);
    expect(pairingExchangeMigration).toMatch(/update public\.crypto_device_pairing_challenges[\s\S]*?set device_id = v_device_id/i);
    expect(pairingExchangeMigration).toMatch(/security invoker[\s\S]*?set search_path = pg_catalog, public/i);
    expect(pairingExchangeMigration).toMatch(/revoke all on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) from public, anon, authenticated/i);
    expect(pairingExchangeMigration).toMatch(/grant execute on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) to service_role/i);
  });
  it("rejects revoked device credentials during heartbeat and hashes the presented credential", () => {
    const handler = cryptoDeviceFunctions.match(/export const heartbeatCryptoDevice = createServerFn[\s\S]*$/)?.[0] ?? "";
    expect(handler).toMatch(/credential_hash.*sha256\(data\.deviceCredential\)/);
    expect(handler).toMatch(/\.eq\("status", "paired"\)/);
    expect(handler).toMatch(/\.is\("revoked_at", null\)/);
    expect(handler).toMatch(/\.select\("id,status"\)/);
    expect(handler).toMatch(/if \(error \|\| !device\)/);
    expect(handler).not.toMatch(/deviceCredential:\s*data\.deviceCredential/);
  });

  it("returns a device credential only after the atomic exchange stores its hash", () => {
    const handler = cryptoDeviceFunctions.match(
      /export const exchangeCryptoDevicePairing = createServerFn[\s\S]*?(?=\nexport const listMyCryptoDevices)/,
    )?.[0] ?? "";
    expect(handler).toMatch(/\.eq\("status", "approved"\)/);
    expect(handler).toMatch(/\.gt\("expires_at", new Date\(\)\.toISOString\(\)\)/);
    expect(handler).toMatch(/safeHashEqual\(challenge\.challenge_secret_hash, sha256\(data\.challengeSecret\)\)/);
    expect(handler).toMatch(/p_credential_hash: sha256\(credential\)/);
    expect(handler).not.toMatch(/p_credential_hash:\s*credential/);
    expect(handler).toMatch(/return \{[\s\S]*?deviceCredential: credential/);
    expect(handler).toMatch(
      /if \(pairingError \|\| typeof deviceId !== "string"\)[\s\S]*?return \{\s*deviceId,/,
    );
  });

  it("verifies the device-held challenge proof with a constant-time hash comparison", () => {
    const handler = cryptoDeviceFunctions.match(
      /export const getCryptoDevicePairingStatus = createServerFn[\s\S]*?(?=\nexport const exchangeCryptoDevicePairing)/,
    )?.[0] ?? "";
    expect(handler).toMatch(/validateChallengeSecret\(data\?\.challengeSecret\)/);
    expect(handler).toMatch(/safeHashEqual\(challenge\.challenge_secret_hash, sha256\(data\.challengeSecret\)\)/);
    expect(handler).toMatch(/if \([\s\S]*?error \|\|[\s\S]*?!challenge \|\|[\s\S]*?!safeHashEqual/);
    expect(handler).not.toMatch(/challenge_secret_hash:\s*challenge\.challenge_secret_hash/);
  });

  it("rejects missing or malformed client IPs before calling the pairing rate-limit RPC", () => {
    const limiter = cryptoDeviceFunctions.match(/async function enforcePairingRateLimit[\s\S]*?(?=\nfunction sha256)/)?.[0] ?? "";
    expect(cryptoDeviceFunctions).toMatch(/normalizeClientIp/);
    expect(limiter).toMatch(/getRequestHeader\("x-real-ip"\)/);
    expect(limiter).toMatch(/normalizeClientIp\(requestIp\)/);
    expect(limiter).toMatch(/if \(!normalizedIp \|\| !serviceKey\)/);
    expect(limiter).toMatch(/update\(normalizedIp\)/);
    expect(limiter).toMatch(/if \(error\) throw new Error/);
    expect(limiter).toMatch(/if \(data !== true\)[\s\S]*?throw new Error/);
  });


  it("canonicalizes equivalent IPv6 spellings to one rate-limit identity", () => {
    expect(normalizeClientIp("2001:0db8:0:0:0:0:0:1")).toBe(normalizeClientIp("2001:db8::1"));
    expect(normalizeClientIp("2001:db8::1")).toBe("2001:db8::1");
    expect(normalizeClientIp("192.0.2.10")).toBe("192.0.2.10");
  });

  it("normalizes IPv4-mapped IPv6 addresses to the equivalent IPv4 identity", () => {
    expect(normalizeClientIp("::ffff:192.0.2.10")).toBe("192.0.2.10");
    expect(normalizeClientIp("::ffff:c000:20a")).toBe("192.0.2.10");
    expect(normalizeClientIp("::ffff:192.0.2.10")).toBe(normalizeClientIp("192.0.2.10"));
  });

  it("rejects malformed client IP values", () => {
    expect(normalizeClientIp("not-an-ip")).toBeNull();
    expect(normalizeClientIp("192.0.2.10, 198.51.100.2")).toBeNull();
    expect(normalizeClientIp(" 192.0.2.10 ")).toBeNull();
  });
});
