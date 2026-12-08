import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207140000_add_read_only_pool_telemetry_snapshots.sql"),
  "utf8",
);

describe("pool telemetry snapshot security contract", () => {
  it("binds every snapshot to a watcher owned by the same member", () => {
    expect(migration).toMatch(/create unique index if not exists crypto_member_pool_watchers_id_user_uidx[\s\S]*?\(id, user_id\)/i);
    expect(migration).toMatch(/foreign key \(watcher_id, user_id\)[\s\S]*?references public\.crypto_member_pool_watchers\(id, user_id\)/i);
  });

  it("allows member reads only and reserves all writes for the server role", () => {
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toMatch(/revoke all on public\.crypto_member_pool_snapshots from anon, authenticated/i);
    expect(migration).toMatch(/grant select on public\.crypto_member_pool_snapshots to authenticated/i);
    expect(migration).toMatch(/grant all on public\.crypto_member_pool_snapshots to service_role/i);
    expect(migration).toMatch(/for select to authenticated\s+using \(user_id = \(select auth\.uid\(\)\)\)/i);
    expect(migration).not.toMatch(/grant .*\b(insert|update|delete)\b.* on public\.crypto_member_pool_snapshots to authenticated/i);
  });

  it("keeps provider-reported unpaid amounts informational, not withdrawable balance", () => {
    expect(migration).toMatch(/data_status in \('observed', 'verified', 'stale', 'unavailable'\)/i);
    expect(migration).toMatch(/provider_reported_unpaid_amount[\s\S]*?not a Hub balance/i);
    expect(migration).toMatch(/must never be treated as withdrawable Hub balance/i);
    expect(migration).not.toMatch(/insert into public\.crypto_member_balances/i);
    expect(migration).not.toMatch(/insert into public\.crypto_reward_ledger/i);
  });
});
