import { describe, expect, it } from "vitest";
import { validateF2PoolTelemetryMetrics } from "../lib/f2pool-telemetry-normalizer";

const now = Date.parse("2026-12-07T10:00:00.000Z");
const valid = {
  hashrate: 12.5,
  hashrateUnit: "TH/s",
  activeWorkers: 8,
  sourceObservedAt: "2026-12-07T09:59:00.000Z",
};

describe("F2Pool normalized telemetry validation", () => {
  it("accepts a bounded permission-1 metrics object", () => {
    expect(validateF2PoolTelemetryMetrics(valid, now)).toEqual({
      ok: true,
      data: valid,
    });
  });

  it("rejects non-object payloads, invalid hashrate and units", () => {
    expect(validateF2PoolTelemetryMetrics(null, now)).toEqual({ ok: false, error: "payload_not_object" });
    expect(validateF2PoolTelemetryMetrics({ ...valid, hashrate: Number.NaN }, now)).toEqual({ ok: false, error: "hashrate_invalid" });
    expect(validateF2PoolTelemetryMetrics({ ...valid, hashrateUnit: "USD" }, now)).toEqual({ ok: false, error: "hashrate_unit_invalid" });
  });

  it("rejects negative, fractional and unreasonable worker counts", () => {
    for (const activeWorkers of [-1, 1.5, 1_000_001]) {
      expect(validateF2PoolTelemetryMetrics({ ...valid, activeWorkers }, now)).toEqual({
        ok: false,
        error: "worker_count_invalid",
      });
    }
  });

  it("rejects invalid, future and stale observation times", () => {
    expect(validateF2PoolTelemetryMetrics({ ...valid, sourceObservedAt: "not-a-date" }, now)).toEqual({
      ok: false,
      error: "observation_time_invalid",
    });
    expect(validateF2PoolTelemetryMetrics({ ...valid, sourceObservedAt: "2026-12-07T10:06:00.000Z" }, now)).toEqual({
      ok: false,
      error: "observation_time_out_of_range",
    });
    expect(validateF2PoolTelemetryMetrics({ ...valid, sourceObservedAt: "2026-11-30T09:00:00.000Z" }, now)).toEqual({
      ok: false,
      error: "observation_time_out_of_range",
    });
  });

  it("normalizes valid timestamps to UTC ISO strings", () => {
    const result = validateF2PoolTelemetryMetrics({
      ...valid,
      sourceObservedAt: "2026-12-07T11:00:00+01:00",
    }, now);
    expect(result.ok && result.data.sourceObservedAt).toBe("2026-12-07T10:00:00.000Z");
  });
});
