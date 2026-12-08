import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207200000_claim_pool_telemetry_jobs.sql"),
  "utf8",
);
const worker = readFileSync(
  resolve(process.cwd(), "supabase/functions/claim-pool-telemetry-jobs/index.ts"),
  "utf8",
);
const config = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");

describe("permission-1 telemetry job lease worker", () => {
  it("rechecks global kill switch and member consent at claim time", () => {
    expect(migration).toContain("c.singleton = true and c.enabled = true");
    expect(migration).toContain("w.auto_sync_enabled = true");
    expect(migration).toContain("w.watcher_permission_level = 1");
    expect(migration).toContain("member_consent_or_permission_revoked");
  });
  it("uses atomic bounded leases and recovers expired processing jobs", () => {
    expect(migration).toContain("for update of j skip locked");
    expect(migration).toContain("j.status = 'processing' and j.lease_until <= now()");
    expect(migration).toContain("j.attempt_count < 10");
    expect(migration).toContain("p_limit > 25");
    expect(migration).toContain("p_lease_seconds > 600");
  });
  it("exposes the claim RPC to service role only", () => {
    expect(migration).toContain("from public, anon, authenticated");
    expect(migration).toContain("to service_role");
  });
  it("authenticates the worker and bounds caller input", () => {
    expect(worker).toContain("POOL_COLLECTOR_DISPATCH_SECRET");
    expect(worker).toContain("constantTimeEqual");
    expect(worker).toContain("payload_too_large");
    expect(worker).toContain("claim_crypto_pool_telemetry_jobs");
    expect(config).toContain("[functions.claim-pool-telemetry-jobs]");
  });
  it("does not fetch provider pages or touch reward balances", () => {
    expect(worker).toContain("provider_fetch_enabled: false");
    expect(worker).toContain("collector_running: false");
    expect(worker).not.toContain("read_only_url");
    expect(worker).not.toContain("crypto_member_balances");
    expect(worker).not.toContain("crypto_reward_ledger");
  });
});
