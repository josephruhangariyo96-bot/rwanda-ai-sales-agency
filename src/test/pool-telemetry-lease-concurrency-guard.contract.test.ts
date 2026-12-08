import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207220000_guard_pool_telemetry_lease_concurrency.sql"),
  "utf8",
);

describe("pool telemetry lease concurrency guard", () => {
  it("prevents two active leases for one watcher", () => {
    expect(migration).toContain("pg_try_advisory_xact_lock(hashtextextended(j.watcher_id::text, 0))");
    expect(migration).toContain("active.watcher_id = j.watcher_id");
    expect(migration).toContain("active.status = 'processing'");
    expect(migration).toContain("active.lease_until > now()");
    expect(migration).toContain("for update of j skip locked");
  });
  it("marks expired and pending exhausted jobs as failed", () => {
    expect(migration).toContain("j.attempt_count >= 10");
    expect(migration).toContain("j.status = 'pending'");
    expect(migration).toContain("j.status = 'processing' and j.lease_until <= now()");
    expect(migration).toContain("attempt_limit_exhausted");
  });
  it("retains the kill switch and latest permission-1 consent checks", () => {
    expect(migration).toContain("c.singleton = true and c.enabled = true");
    expect(migration).toContain("w.auto_sync_enabled = true");
    expect(migration).toContain("w.watcher_permission_level = 1");
    expect(migration).toContain("member_consent_or_permission_revoked");
  });
  it("keeps RPC service-role only and bounded", () => {
    expect(migration).toContain("p_limit > 25");
    expect(migration).toContain("p_lease_seconds > 600");
    expect(migration).toContain("from public, anon, authenticated");
    expect(migration).toContain("to service_role");
  });
  it("does not introduce source URLs or financial writes", () => {
    expect(migration).not.toContain("read_only_url");
    expect(migration).not.toContain("crypto_member_balances");
    expect(migration).not.toContain("crypto_reward_ledger");
  });
});
