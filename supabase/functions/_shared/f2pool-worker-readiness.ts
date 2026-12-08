export type F2PoolPermissionOneParser = {
  version: string;
  parsePermissionOnePage: (html: string) => unknown;
};

export type F2PoolWorkerReadinessInput = {
  workerEnabled: boolean;
  parser: F2PoolPermissionOneParser | null;
  dispatchSecretConfigured: boolean;
  ingestSecretConfigured: boolean;
};

export type F2PoolWorkerReadiness =
  | { ready: true; parserVersion: string }
  | { ready: false; reasons: string[] };

/** Fail-closed preflight: a worker cannot claim jobs until every prerequisite is present. */
export function getF2PoolWorkerReadiness(
  input: F2PoolWorkerReadinessInput,
): F2PoolWorkerReadiness {
  const reasons: string[] = [];
  if (!input.workerEnabled) reasons.push("worker_disabled");

  const parserVersion = input.parser?.version;
  const parserIsRegistered =
    typeof input.parser?.parsePermissionOnePage === "function";
  if (!parserIsRegistered) reasons.push("parser_not_registered");
  if (
    typeof parserVersion !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(parserVersion)
  ) {
    reasons.push("parser_version_missing");
  }

  if (!input.dispatchSecretConfigured) reasons.push("dispatch_secret_missing");
  if (!input.ingestSecretConfigured) reasons.push("ingest_secret_missing");
  if (reasons.length > 0) return { ready: false, reasons };
  return { ready: true, parserVersion: parserVersion! };
}
