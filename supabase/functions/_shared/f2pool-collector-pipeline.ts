import type { NormalizedF2PoolTelemetry } from "../../../src/lib/f2pool-telemetry-normalizer.ts";

export type F2PoolCollectorSource = {
  watcherId: string;
  userId: string;
  watcherUrl: string;
};

export type F2PoolParsedPage = {
  metrics: unknown;
  parserVersion: string;
};

export type F2PoolCollectorFailure =
  | "parser_unavailable"
  | "source_fetch_failed"
  | "provider_parse_failed"
  | "metrics_invalid"
  | "ingest_failed"
  | "internal_error";

export type F2PoolCollectorResult =
  | { ok: true; eventId: string; parserVersion: string; dataStatus: "observed" }
  | { ok: false; error: F2PoolCollectorFailure };

export type F2PoolCollectorDependencies = {
  fetchDocument: (watcherUrl: string) => Promise<{ ok: true; html: string } | { ok: false }>;
  parsePermissionOnePage: ((html: string) => F2PoolParsedPage | null) | null;
  validateMetrics: (value: unknown) => { ok: true; data: NormalizedF2PoolTelemetry } | { ok: false };
  ingest: (payload: {
    watcher_id: string;
    event_id: string;
    source_url: string;
    hashrate: number;
    hashrate_unit: string;
    active_workers: number;
    provider_reported_unpaid_amount: null;
    provider_reported_asset: null;
    provider_payout_status: null;
    source_observed_at: string;
  }) => Promise<boolean>;
  createEventId?: () => string;
};

/**
 * Runs one permission-level-1 collection attempt.
 * A parser must be supplied from a reviewed provider adapter; otherwise it fails closed
 * before fetching the member's bearer watcher URL.
 */
export async function runF2PoolCollectorPipeline(
  source: F2PoolCollectorSource,
  dependencies: F2PoolCollectorDependencies,
): Promise<F2PoolCollectorResult> {
  if (!dependencies.parsePermissionOnePage) return { ok: false, error: "parser_unavailable" };

  let fetched: { ok: true; html: string } | { ok: false };
  try {
    fetched = await dependencies.fetchDocument(source.watcherUrl);
  } catch {
    return { ok: false, error: "source_fetch_failed" };
  }
  if (!fetched.ok) return { ok: false, error: "source_fetch_failed" };

  let parsed: F2PoolParsedPage | null;
  try {
    parsed = dependencies.parsePermissionOnePage(fetched.html);
  } catch {
    return { ok: false, error: "provider_parse_failed" };
  }
  if (
    !parsed ||
    typeof parsed.parserVersion !== "string" ||
    parsed.parserVersion.length > 64 ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(parsed.parserVersion)
  ) {
    return { ok: false, error: "provider_parse_failed" };
  }

  let validated: ReturnType<F2PoolCollectorDependencies["validateMetrics"]>;
  try {
    validated = dependencies.validateMetrics(parsed.metrics);
  } catch {
    return { ok: false, error: "internal_error" };
  }
  if (!validated.ok) return { ok: false, error: "metrics_invalid" };

  let eventId: string;
  try {
    eventId = (dependencies.createEventId ?? (() => crypto.randomUUID()))();
  } catch {
    return { ok: false, error: "internal_error" };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) {
    return { ok: false, error: "internal_error" };
  }
  const metric = validated.data;
  let accepted: boolean;
  try {
    accepted = await dependencies.ingest({
      watcher_id: source.watcherId,
      event_id: eventId,
      source_url: source.watcherUrl,
      hashrate: metric.hashrate,
      hashrate_unit: metric.hashrateUnit,
      active_workers: metric.activeWorkers,
      // Permission level 1 does not authorize revenue or payment information.
      provider_reported_unpaid_amount: null,
      provider_reported_asset: null,
      provider_payout_status: null,
      source_observed_at: metric.sourceObservedAt,
    });
  } catch {
    return { ok: false, error: "ingest_failed" };
  }
  if (!accepted) return { ok: false, error: "ingest_failed" };

  return { ok: true, eventId, parserVersion: parsed.parserVersion, dataStatus: "observed" };
}
