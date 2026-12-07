import { describe, expect, it } from "vitest";
import { getF2PoolWorkerReadiness } from "../../supabase/functions/_shared/f2pool-worker-readiness.ts";

const configured = {
  workerEnabled: true,
  parserRegistered: true,
  parserVersion: "permission-1-v1",
  dispatchSecretConfigured: true,
  ingestSecretConfigured: true,
};

describe("F2Pool worker readiness gate", () => {
  it("allows readiness only when every prerequisite is configured", () => {
    expect(getF2PoolWorkerReadiness(configured)).toEqual({
      ready: true,
      parserVersion: "permission-1-v1",
    });
  });

  it("does not become ready when worker execution is disabled", () => {
    const result = getF2PoolWorkerReadiness({ ...configured, workerEnabled: false });
    expect(result.ready).toBe(false);
    if (!result.ready) expect(result.reasons).toContain("worker_disabled");
  });

  it("fails closed until a reviewed parser is registered and versioned", () => {
    const result = getF2PoolWorkerReadiness({
      ...configured,
      parserRegistered: false,
      parserVersion: null,
    });
    expect(result.ready).toBe(false);
    if (!result.ready) {
      expect(result.reasons).toContain("parser_not_registered");
      expect(result.reasons).toContain("parser_version_missing");
    }
  });

  it("requires both server secrets", () => {
    const result = getF2PoolWorkerReadiness({
      ...configured,
      dispatchSecretConfigured: false,
      ingestSecretConfigured: false,
    });
    expect(result.ready).toBe(false);
    if (!result.ready) {
      expect(result.reasons).toContain("dispatch_secret_missing");
      expect(result.reasons).toContain("ingest_secret_missing");
    }
  });

  it("rejects malformed parser versions", () => {
    const result = getF2PoolWorkerReadiness({ ...configured, parserVersion: "../latest" });
    expect(result.ready).toBe(false);
  });
});
