import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207210000_settle_pool_telemetry_jobs.sql"),
  "utf8",
);
const worker = readFileSync(
  resolve(process.cwd(), "supabase/functions/settle-pool-telemetry-job/index.ts"),
  "utf8",
);
const config = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");

describe("telemetry job settlement and retry boundary", () => {
  it("requires the current unexpired lease and matching attempt number", () => {
    expect(migration).toContain("v_job.status <> 'processing'");
    expect(migration).toContain("v_job.attempt_count <> p_attempt_count");
    expect(migration).toContain("v_job.lease_until < now()");
    expect(migration).toContain("job_lease_not_owned");
  });
  it("rechecks permission-1 consent before settling", () => {
    expect(migration).toContain("w.auto_sync_enabled = true");
    expect(migration).toContain("w.watcher_permission_level = 1");
    expect(migration).toContain("member_consent_or_permission_revoked");
  });
  it("uses bounded retry backoff and terminal failures", () => {
    expect(migration).toContain("interval '1 minute'");
    expect(migration).toContain("interval '5 minutes'");
    expect(migration).toContain("interval '15 minutes'");
    expect(migration).toContain("v_job.attempt_count >= 10");
    expect(migration).toContain("p_outcome is null or p_outcome not in ('completed', 'retryable_failure', 'permanent_failure')");
  });
  it("is callable only by service role", () => {
    expect(migration).toContain("from public, anon, authenticated");
    expect(migration).toContain("to service_role");
  });
  it("validates scheduler requests and does not fetch provider data", () => {
    expect(worker).toContain("POOL_COLLECTOR_DISPATCH_SECRET");
    expect(worker).toContain("constantTimeEqual");
    expect(worker).toContain("settle_crypto_pool_telemetry_job");
    expect(worker).toContain("provider_fetch_enabled: false");
    expect(worker).toContain("collector_running: false");
    expect(worker).not.toContain("read_only_url");
    expect(worker).not.toContain("crypto_member_balances");
    expect(config).toContain("[functions.settle-pool-telemetry-job]");
  });
});
