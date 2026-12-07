import {
  runF2PoolCollectorPipeline,
  type F2PoolCollectorDependencies,
  type F2PoolCollectorSource,
  type F2PoolCollectorResult,
} from "./f2pool-collector-pipeline.ts";

export type F2PoolCollectorJob = {
  jobId: string;
  attemptCount: number;
};

export type F2PoolCollectorJobDependencies = {
  getSource: (job: F2PoolCollectorJob) => Promise<F2PoolCollectorSource | null>;
  pipeline: Omit<F2PoolCollectorDependencies, "fetchDocument"> & {
    fetchDocument: F2PoolCollectorDependencies["fetchDocument"];
  };
  settle: (input: {
    jobId: string;
    attemptCount: number;
    outcome: "completed" | "retryable_failure" | "permanent_failure";
    errorCode: "provider_unavailable" | "provider_response_invalid" | "internal_error" | null;
  }) => Promise<boolean>;
};

export type F2PoolCollectorJobResult =
  | { ok: true; pipeline: Extract<F2PoolCollectorResult, { ok: true }>; settled: true }
  | { ok: false; error: "source_unavailable" | "pipeline_failed" | "settlement_failed"; pipelineError?: string };

/** Executes one already-leased job. It never claims jobs or exposes watcher URLs to callers. */
export async function runF2PoolCollectorJob(
  job: F2PoolCollectorJob,
  dependencies: F2PoolCollectorJobDependencies,
): Promise<F2PoolCollectorJobResult> {
  let source: F2PoolCollectorSource | null;
  try {
    source = await dependencies.getSource(job);
  } catch {
    source = null;
  }
  if (!source) {
    // Do not leave a known failed source lookup leased until expiry; settle it
    // through the same bounded retry policy as a transient provider outage.
    try {
      const settled = await dependencies.settle({
        jobId: job.jobId,
        attemptCount: job.attemptCount,
        outcome: "retryable_failure",
        errorCode: "provider_unavailable",
      });
      return settled
        ? { ok: false, error: "source_unavailable" }
        : { ok: false, error: "settlement_failed" };
    } catch {
      return { ok: false, error: "settlement_failed" };
    }
  }

  // Reuse the job UUID as the ingestion event ID across retries. If ingestion
  // succeeded upstream but its response was lost, a retry becomes an atomic duplicate.
  const pipeline = await runF2PoolCollectorPipeline(source, {
    ...dependencies.pipeline,
    createEventId: () => job.jobId,
  });
  const outcome = pipeline.ok
    ? "completed"
    : pipeline.error === "source_fetch_failed" || pipeline.error === "ingest_failed"
      ? "retryable_failure"
      : "permanent_failure";
  const errorCode = pipeline.ok
    ? null
    : pipeline.error === "source_fetch_failed"
      ? "provider_unavailable"
      : pipeline.error === "provider_parse_failed" || pipeline.error === "metrics_invalid"
        ? "provider_response_invalid"
        : "internal_error";

  let settled: boolean;
  try {
    settled = await dependencies.settle({
      jobId: job.jobId,
      attemptCount: job.attemptCount,
      outcome,
      errorCode,
    });
  } catch {
    return { ok: false, error: "settlement_failed" };
  }
  if (!settled) return { ok: false, error: "settlement_failed" };
  if (!pipeline.ok) return { ok: false, error: "pipeline_failed", pipelineError: pipeline.error };
  return { ok: true, pipeline, settled: true };
}
