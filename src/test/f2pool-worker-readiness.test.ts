import { describe, expect, it } from "vitest";
import { getF2PoolWorkerReadiness } from "../../supabase/functions/_shared/f2pool-worker-readiness.ts";

const registeredParser = {
  version: "permission-1-v1",
  parsePermissionOnePage: (_html: string) => null,
};

const configured = {
  workerEnabled: true,
  parser: registeredParser,
  dispatchSecretConfigured: true,
  ingestSecretConfigured: true,
};

describe("F2Pool worker readiness gate", () => {
  it("allows readiness only when every prerequisite and parser adapter exist", () => {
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

  it("fails closed when no parser implementation is registered", () => {
    const result = getF2PoolWorkerReadiness({ ...configured, parser: null });
    expect(result.ready).toBe(false);
    if (!result.ready) {
      expect(result.reasons).toContain("parser_not_registered");
      expect(result.reasons).toContain("parser_version_missing");
    }
  });

  it("rejects a parser without a callable implementation", () => {
    const result = getF2PoolWorkerReadiness({
      ...configured,
      parser: { version: "permission-1-v1", parsePermissionOnePage: null as never },
    });
    expect(result.ready).toBe(false);
    if (!result.ready) expect(result.reasons).toContain("parser_not_registered");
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
    const result = getF2PoolWorkerReadiness({
      ...configured,
      parser: { ...registeredParser, version: "../latest" },
    });
    expect(result.ready).toBe(false);
  });
});
