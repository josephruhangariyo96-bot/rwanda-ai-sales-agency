import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206215401_create_secure_crypto_device_registry.sql"),
  "utf8",
);

describe("crypto desktop device registry security contract", () => {
  it("enables row-level security on device and pairing challenge records", () => {
    expect(migration).toMatch(/alter table public\\.crypto_devices enable row level security/i);
    expect(migration).toMatch(/alter table public\\.crypto_device_pairing_challenges enable row level security/i);
  });

  it("denies direct member and anonymous writes to device registry tables", () => {
    expect(migration).toMatch(/revoke all on public\\.crypto_devices from anon, authenticated/i);
    expect(migration).toMatch(/revoke all on public\\.crypto_device_pairing_challenges from anon, authenticated/i);
    expect(migration).not.toMatch(/grant\\s+(?:insert|update|delete|all)\\s+on\\s+public\\.crypto_devices\\s+to\\s+(?:anon|authenticated)/i);
    expect(migration).not.toMatch(/grant\\s+(?:insert|update|delete|all)\\s+on\\s+public\\.crypto_device_pairing_challenges\\s+to\\s+(?:anon|authenticated)/i);
  });

  it("allows authenticated users to read only their own device records", () => {
    expect(migration).toMatch(/grant select on public\\.crypto_devices to authenticated/i);
    expect(migration).toMatch(/create policy "Users can view their own crypto devices"[\\s\\S]*?on public\\.crypto_devices for select to authenticated[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/i);
  });

  it("keeps pairing challenges inaccessible through member-facing RLS policies", () => {
    expect(migration).not.toMatch(/create policy[\\s\\S]*?on public\\.crypto_device_pairing_challenges/i);
  });

  it("stores hashes for credentials and pairing secrets rather than raw secret columns", () => {
    expect(migration).toMatch(/credential_hash text/i);
    expect(migration).toMatch(/code_hash text not null unique/i);
    expect(migration).toMatch(/challenge_secret_hash text not null/i);
    expect(migration).not.toMatch(/\\b(pairing_code|challenge_secret|device_credential)\\s+text\\b/i);
  });
});
