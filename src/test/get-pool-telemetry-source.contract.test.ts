import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  "supabase/functions/get-pool-telemetry-source/index.ts",
  "utf8",
);

describe("server-only leased watcher source endpoint", () => {
  it("requires the dispatch secret and validates the claimed lease input", () => {
    expect(source).toContain("POOL_COLLECTOR_DISPATCH_SECRET");
    expect(source).toContain("x-chh-dispatch-secret");
    expect(source).toContain("constantTimeEqual");
    expect(source).toContain("input.attempt_count");
    expect(source).toContain("input.job_id");
  });

  it("uses service-role RPC and never accepts a watcher URL from the caller", () => {
    expect(source).toContain("/rest/v1/rpc/get_leased_pool_watcher_source");
    expect(source).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(source).not.toContain("input.read_only_url");
  });

  it("does not cache, log, or return source HTML", () => {
    expect(source).toContain('"cache-control": "no-store"');
    expect(source).not.toContain("console.log");
    expect(source).not.toContain("html:");
  });

  it("fails closed when lease or consent is no longer valid", () => {
    expect(source).toContain("lease_not_active_or_consent_revoked");
    expect(source).toContain("lease_source_lookup_failed");
  });
});
