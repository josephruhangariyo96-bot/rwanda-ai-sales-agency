import { describe, expect, it, vi } from "vitest";
import { runF2PoolCollectorJob } from "../../supabase/functions/_shared/f2pool-collector-job";

const job = { jobId: "123e4567-e89b-42d3-a456-426614174010", attemptCount: 2 };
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
const makePipeline = () => ({
  fetchDocument: vi.fn().mockResolvedValue({ ok: true as const, html: "<fixture>" }),
  parsePermissionOnePage: () => ({ metrics, parserVersion: "fixture-parser-v1" }),
  validateMetrics: (value: unknown) =>
    value === metrics ? { ok: true as const, data: metrics } : { ok: false as const },
  ingest: vi.fn().mockResolvedValue(true),
  createEventId: () => "123e4567-e89b-42d3-a456-426614174001",
});

describe("F2Pool collector job orchestration", () => {
  it("settles a successful observed collection as completed", async () => {
    const settle = vi.fn().mockResolvedValue(true);
    const pipeline = makePipeline();
    const result = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline,
      settle,
    });
    expect(result).toMatchObject({ ok: true, settled: true });
    expect(settle).toHaveBeenCalledWith({
      jobId: job.jobId,
      attemptCount: 2,
      outcome: "completed",
      errorCode: null,
    });
  });

  it("does not fetch a watcher when parser is unavailable and permanently settles the job", async () => {
    const settle = vi.fn().mockResolvedValue(true);
    const pipeline = makePipeline();
    const result = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline: { ...pipeline, parsePermissionOnePage: null },
      settle,
    });
    expect(result).toEqual({ ok: false, error: "pipeline_failed", pipelineError: "parser_unavailable" });
    expect(pipeline.fetchDocument).not.toHaveBeenCalled();
    expect(settle).toHaveBeenCalledWith(expect.objectContaining({
      outcome: "permanent_failure",
      errorCode: "internal_error",
    }));
  });

  it("reuses the stable job ID as the event ID for retry-safe ingestion", async () => {
    const settle = vi.fn().mockResolvedValue(true);
    const pipeline = makePipeline();
    await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline,
      settle,
    });
    expect(pipeline.ingest).toHaveBeenCalledWith(expect.objectContaining({
      event_id: job.jobId,
    }));
  });

  it("retries transient source failures", async () => {
    const settle = vi.fn().mockResolvedValue(true);
    const pipeline = makePipeline();
    const result = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline: { ...pipeline, fetchDocument: vi.fn().mockRejectedValue(new Error("private details")) },
      settle,
    });
    expect(result).toMatchObject({ ok: false, error: "pipeline_failed", pipelineError: "source_fetch_failed" });
    expect(settle).toHaveBeenCalledWith(expect.objectContaining({
      outcome: "retryable_failure",
      errorCode: "provider_unavailable",
    }));
  });

  it("fails safely when source lookup or settlement throws", async () => {
    const pipeline = makePipeline();
    const sourceSettle = vi.fn().mockResolvedValue(true);
    const sourceFailure = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockRejectedValue(new Error("private details")),
      pipeline,
      settle: sourceSettle,
    });
    expect(sourceFailure).toEqual({ ok: false, error: "source_unavailable" });
    expect(sourceSettle).toHaveBeenCalledWith({
      jobId: job.jobId,
      attemptCount: job.attemptCount,
      outcome: "retryable_failure",
      errorCode: "provider_unavailable",
    });

    const settlementFailure = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline,
      settle: vi.fn().mockRejectedValue(new Error("private details")),
    });
    expect(settlementFailure).toEqual({ ok: false, error: "settlement_failed" });
  });

  it("permanently settles unexpected validation failures without exposing exception details", async () => {
    const settle = vi.fn().mockResolvedValue(true);
    const pipeline = makePipeline();
    pipeline.validateMetrics = () => { throw new Error("private validator detail"); };
    const result = await runF2PoolCollectorJob(job, {
      getSource: vi.fn().mockResolvedValue(source),
      pipeline,
      settle,
    });
    expect(result).toEqual({ ok: false, error: "pipeline_failed", pipelineError: "internal_error" });
    expect(JSON.stringify(result)).not.toContain("private validator detail");
    expect(settle).toHaveBeenCalledWith(expect.objectContaining({
      outcome: "permanent_failure",
      errorCode: "internal_error",
    }));
  });
});
