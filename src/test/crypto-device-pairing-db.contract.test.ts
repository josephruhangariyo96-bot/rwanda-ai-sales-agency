import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const registryMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206215401_create_secure_crypto_device_registry.sql"),
  "utf8",
);
const rateLimitMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207001000_secure_crypto_device_pairing_rate_limit.sql"),
  "utf8",
);
const pairingExchangeMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207003000_atomic_crypto_device_pairing_exchange.sql"),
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

  it("validates hashed pairing proofs before consuming an approved, unexpired challenge", () => {
    expect(pairingExchangeMigration).toMatch(/p_challenge_secret_hash !~ '\^\[0-9a-f\]\{64\}\$'/i);
    expect(pairingExchangeMigration).toMatch(/p_credential_hash !~ '\^\[0-9a-f\]\{64\}\$'/i);
    expect(pairingExchangeMigration).toMatch(/status = 'consumed'[\s\S]*?status = 'approved'[\s\S]*?expires_at > v_now[\s\S]*?user_id is not null/i);
    expect(pairingExchangeMigration).toMatch(/if v_user_id is null then[\s\S]*?raise exception/i);
  });

  it("creates the paired device and links it to the consumed challenge in one database function", () => {
    expect(pairingExchangeMigration).toMatch(/insert into public\.crypto_devices[\s\S]*?'paired', p_credential_hash, v_now/i);
    expect(pairingExchangeMigration).toMatch(/returning id into v_device_id/i);
    expect(pairingExchangeMigration).toMatch(/update public\.crypto_device_pairing_challenges[\s\S]*?set device_id = v_device_id/i);
    expect(pairingExchangeMigration).toMatch(/security invoker[\s\S]*?set search_path = pg_catalog, public/i);
    expect(pairingExchangeMigration).toMatch(/revoke all on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) from public, anon, authenticated/i);
    expect(pairingExchangeMigration).toMatch(/grant execute on function public\.complete_crypto_device_pairing\(uuid, text, text, text\) to service_role/i);
  });
});
