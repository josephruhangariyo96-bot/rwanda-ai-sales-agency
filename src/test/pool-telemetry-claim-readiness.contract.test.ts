import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const worker = readFileSync(
  resolve(process.cwd(), "supabase/functions/claim-pool-telemetry-jobs/index.ts"),
  "utf8",
);

describe("F2Pool claim endpoint readiness gate", () => {
  it("fails closed before calling the lease RPC when no reviewed parser is registered", () => {
    expect(worker).toContain('import { getF2PoolWorkerReadiness }');
    expect(worker).toContain("parser: null");
    expect(worker).toContain('error: "collector_not_ready"');
    expect(worker).toContain("POOL_COLLECTOR_WORKER_ENABLED");
    expect(worker.indexOf("if (!readiness.ready)")).toBeLessThan(
      worker.indexOf("claim_crypto_pool_telemetry_jobs"),
    );
  });

  it("requires server-side dispatch and ingestion secrets before collection can become ready", () => {
    expect(worker).toContain("POOL_COLLECTOR_DISPATCH_SECRET");
    expect(worker).toContain("POOL_TELEMETRY_INGEST_SECRET");
    expect(worker).toContain("dispatchSecretConfigured");
    expect(worker).toContain("ingestSecretConfigured");
  });

  it("does not expose a caller-controlled parser version or parser implementation switch", () => {
    expect(worker).toContain("parser: null");
    expect(worker).not.toContain("input.parser");
    expect(worker).not.toContain("input.parser_version");
  });
});
