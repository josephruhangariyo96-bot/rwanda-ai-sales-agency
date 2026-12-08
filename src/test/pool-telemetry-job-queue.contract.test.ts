import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207190000_add_pool_telemetry_job_queue.sql"),
  "utf8",
);
const config = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");
const dispatcher = readFileSync(
  resolve(process.cwd(), "supabase/functions/queue-pool-telemetry-jobs/index.ts"),
  "utf8",
);

describe("permission-1 telemetry job dispatcher", () => {
  it("keeps the global collector kill switch disabled by default", () => {
    expect(migration).toContain("enabled boolean not null default false");
    expect(migration).toContain("values (true, false)");
    expect(dispatcher).toContain("controlRows[0].enabled !== true");
  });
  it("queues only opted-in permission-1 F2Pool watcher IDs", () => {
    expect(dispatcher).toContain('provider: "eq.f2pool"');
    expect(dispatcher).toContain('auto_sync_enabled: "eq.true"');
    expect(dispatcher).toContain('watcher_permission_level: "eq.1"');
    expect(dispatcher).toContain('select: "id,user_id"');
    expect(dispatcher).not.toContain('select: "id,user_id,read_only_url"');
  });
  it("authenticates the scheduler and bounds each batch", () => {
    expect(config).toContain("[functions.queue-pool-telemetry-jobs]");
    expect(config).toContain("verify_jwt = false");
    expect(dispatcher).toContain("POOL_COLLECTOR_DISPATCH_SECRET");
    expect(dispatcher).toContain('request.headers.get("x-chh-dispatch-secret")');
    expect(dispatcher).toContain("constantTimeEqual");
    expect(dispatcher).toContain('limit: "25"');
    expect(dispatcher).toContain("30 * 60 * 1000");
  });
  it("keeps the queue private and prevents duplicate scheduled jobs", () => {
    expect(migration).toContain("unique (watcher_id, scheduled_slot)");
    expect(migration).toContain("revoke all on public.crypto_pool_telemetry_jobs from public, anon, authenticated");
    expect(migration).toContain("grant all on public.crypto_pool_telemetry_jobs to service_role");
    expect(migration).toContain("Contains watcher/user IDs only");
  });
  it("does not claim a collector is running or write balances", () => {
    expect(dispatcher).toContain("collector_running: false");
    expect(dispatcher).not.toContain("crypto_member_balances");
    expect(dispatcher).not.toContain("crypto_reward_ledger");
    expect(dispatcher).not.toContain("read_only_url");
  });
});
