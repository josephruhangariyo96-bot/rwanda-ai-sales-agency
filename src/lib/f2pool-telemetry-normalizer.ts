export type NormalizedF2PoolTelemetry = {
  hashrate: number;
  hashrateUnit: string;
  activeWorkers: number;
  sourceObservedAt: string;
};

export type TelemetryValidationFailure =
  | "payload_not_object"
  | "hashrate_invalid"
  | "hashrate_unit_invalid"
  | "worker_count_invalid"
  | "observation_time_invalid"
  | "observation_time_out_of_range";

const ALLOWED_HASHRATE_UNITS = new Set(["H/s", "KH/s", "MH/s", "GH/s", "TH/s", "PH/s", "EH/s"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates already-extracted F2Pool metrics. It is deliberately not an HTML parser:
 * a provider adapter must be backed by a verified permission-level-1 fixture first.
 */
export function validateF2PoolTelemetryMetrics(
  value: unknown,
  nowMs = Date.now(),
): { ok: true; data: NormalizedF2PoolTelemetry } | { ok: false; error: TelemetryValidationFailure } {
  if (!isRecord(value)) return { ok: false, error: "payload_not_object" };

  const hashrate = value.hashrate;
  if (typeof hashrate !== "number" || !Number.isFinite(hashrate) || hashrate < 0 || hashrate > 1e30) {
    return { ok: false, error: "hashrate_invalid" };
  }

  const hashrateUnit = value.hashrateUnit;
  if (typeof hashrateUnit !== "string" || !ALLOWED_HASHRATE_UNITS.has(hashrateUnit)) {
    return { ok: false, error: "hashrate_unit_invalid" };
  }

  const activeWorkers = value.activeWorkers;
  if (typeof activeWorkers !== "number" || !Number.isSafeInteger(activeWorkers) || activeWorkers < 0 || activeWorkers > 1_000_000) {
    return { ok: false, error: "worker_count_invalid" };
  }

  const sourceObservedAt = value.sourceObservedAt;
  if (typeof sourceObservedAt !== "string" || !Number.isFinite(Date.parse(sourceObservedAt))) {
    return { ok: false, error: "observation_time_invalid" };
  }
  const observedMs = Date.parse(sourceObservedAt);
  if (observedMs > nowMs + 5 * 60_000 || observedMs < nowMs - 7 * 24 * 60 * 60_000) {
    return { ok: false, error: "observation_time_out_of_range" };
  }

  return {
    ok: true,
    data: { hashrate, hashrateUnit, activeWorkers, sourceObservedAt: new Date(observedMs).toISOString() },
  };
}
