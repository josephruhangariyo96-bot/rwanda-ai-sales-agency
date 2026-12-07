import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261207230000_get_leased_pool_watcher_source.sql",
  "utf8",
);

describe("leased F2Pool source access boundary", () => {
  it("returns the watcher URL only through a service-role-only function", () => {
    expect(migration).toContain("get_leased_pool_watcher_source");
    expect(migration).toMatch(/revoke all on function public\.get_leased_pool_watcher_source\(uuid, integer\)\s+from public, anon, authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.get_leased_pool_watcher_source\(uuid, integer\)\s+to service_role/i);
  });

  it("requires the exact currently owned, unexpired processing lease", () => {
    expect(migration).toContain("j.status = 'processing'");
    expect(migration).toContain("j.attempt_count = p_attempt_count");
    expect(migration).toContain("j.lease_until > now()");
    expect(migration).toContain("w.id = j.watcher_id");
    expect(migration).toContain("w.user_id = j.user_id");
  });

  it("rechecks provider and member permission-1 consent before returning a URL", () => {
    expect(migration).toContain("w.provider = 'f2pool'");
    expect(migration).toContain("w.auto_sync_enabled = true");
    expect(migration).toContain("w.watcher_permission_level = 1");
    expect(migration).toContain("w.read_only_url");
  });

  it("requires the global kill switch to be enabled before revealing a watcher URL", () => {
    const guard = readFileSync(
      "supabase/migrations/20261207240000_guard_pool_watcher_source_with_kill_switch.sql",
      "utf8",
    );
    expect(guard).toContain("crypto_pool_collector_control");
    expect(guard).toContain("c.singleton = true and c.enabled = true");
    expect(guard).toContain("if not exists");
    expect(guard).toContain("return;");
    expect(guard).toContain("w.auto_sync_enabled = true");
    expect(guard).toContain("w.watcher_permission_level = 1");
  });

  it("does not grant client access or return reward/balance fields", () => {
    expect(migration).not.toMatch(/grant execute[^;]+authenticated/i);
    expect(migration).not.toContain("crypto_member_balances");
    expect(migration).not.toContain("crypto_reward_ledger");
  });
});
