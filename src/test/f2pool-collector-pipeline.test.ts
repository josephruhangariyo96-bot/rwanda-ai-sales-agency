import { describe, expect, it, vi } from "vitest";
import { runF2PoolCollectorPipeline } from "../../supabase/functions/_shared/f2pool-collector-pipeline";

const source = {
  watcherId: "123e4567-e89b-42d3-a456-426614174000",
  userId: "123e4567-e89b-42d3-a456-426614174002",
  watcherUrl: "https://www.f2pool.com/mining-user-btc/secretWatcherKey",
};
const metrics = {
  hashrate: 4.2,
  hashrateUnit: "TH/s",
  activeWorkers: 3,
  sourceObservedAt: "2026-12-07T09:30:00.000Z",
};
const validateMetrics = (value: unknown) =>
  value === metrics ? { ok: true as const, data: metrics } : { ok: false as const };

describe("F2Pool collector pipeline", () => {
  it("fails closed before fetching when no reviewed parser is configured", async () => {
    const fetchDocument = vi.fn();
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument,
      parsePermissionOnePage: null,
      validateMetrics,
      ingest: vi.fn(),
    });
    expect(result).toEqual({ ok: false, error: "parser_unavailable" });
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("sends exactly the permission-level-1 fields accepted by the ingestion endpoint", async () => {
    const ingest = vi.fn().mockResolvedValue(true);
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<verified-fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: "fixture-parser-v1" }),
      validateMetrics,
      ingest,
      createEventId: () => "123e4567-e89b-42d3-a456-426614174001",
    });
    expect(result).toEqual({
      ok: true,
      eventId: "123e4567-e89b-42d3-a456-426614174001",
      parserVersion: "fixture-parser-v1",
      dataStatus: "observed",
    });
    expect(ingest).toHaveBeenCalledWith({
      watcher_id: source.watcherId,
      event_id: "123e4567-e89b-42d3-a456-426614174001",
      source_url: source.watcherUrl,
      hashrate: 4.2,
      hashrate_unit: "TH/s",
      active_workers: 3,
      source_observed_at: metrics.sourceObservedAt,
    });
    const payload = ingest.mock.calls[0][0];
    expect(payload).not.toHaveProperty("provider_reported_unpaid_amount");
    expect(payload).not.toHaveProperty("provider_reported_asset");
    expect(payload).not.toHaveProperty("provider_payout_status");
  });

  it("does not ingest invalid parsed metrics", async () => {
    const ingest = vi.fn();
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics: {}, parserVersion: "fixture-parser-v1" }),
      validateMetrics: () => ({ ok: false }),
      ingest,
    });
    expect(result).toEqual({ ok: false, error: "metrics_invalid" });
    expect(ingest).not.toHaveBeenCalled();
  });

  it("does not turn a failed ingest into a successful collection", async () => {
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: "fixture-parser-v1" }),
      validateMetrics,
      ingest: vi.fn().mockResolvedValue(false),
    });
    expect(result).toEqual({ ok: false, error: "ingest_failed" });
  });
  it("fails closed when metric validation throws", async () => {
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: "fixture-parser-v1" }),
      validateMetrics: () => { throw new Error("private validator detail"); },
      ingest: vi.fn(),
    });
    expect(result).toEqual({ ok: false, error: "internal_error" });
  });

  it("rejects malformed event IDs before ingestion", async () => {
    const ingest = vi.fn();
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: "fixture-parser-v1" }),
      validateMetrics,
      ingest,
      createEventId: () => "not-a-uuid",
    });
    expect(result).toEqual({ ok: false, error: "internal_error" });
    expect(ingest).not.toHaveBeenCalled();
  });

  it("rejects missing or malformed parser version metadata", async () => {
    const ingest = vi.fn();
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: " " }),
      validateMetrics,
      ingest,
    });
    expect(result).toEqual({ ok: false, error: "provider_parse_failed" });
    expect(ingest).not.toHaveBeenCalled();
  });

  it("rejects parser version metadata that is not a bounded string", async () => {
    const ingest = vi.fn();
    const result = await runF2PoolCollectorPipeline(source, {
      fetchDocument: vi.fn().mockResolvedValue({ ok: true, html: "<fixture>" }),
      parsePermissionOnePage: () => ({ metrics, parserVersion: null as unknown as string }),
      validateMetrics,
      ingest,
    });
    expect(result).toEqual({ ok: false, error: "provider_parse_failed" });
    expect(ingest).not.toHaveBeenCalled();
  });

});
