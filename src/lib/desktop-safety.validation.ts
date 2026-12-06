import type { LocalMinerSnapshot, ResourceLimits } from "./desktop-companion.contract";

const minerStates = ["idle", "starting", "running", "stopping", "stopped", "error"] as const;

/** Validate resource caps before any local miner adapter receives them. */
export function validateDesktopResourceLimits(value: unknown): ResourceLimits {
  if (!value || typeof value !== "object") throw new Error("Resource limits are required.");
  const input = value as Record<string, unknown>;
  if (typeof input.maxCpuPercent !== "number" || !Number.isInteger(input.maxCpuPercent) ||
      input.maxCpuPercent < 1 || input.maxCpuPercent > 100) {
    throw new Error("CPU limit must be an integer from 1 to 100.");
  }
  if (typeof input.maxMemoryMiB !== "number" || !Number.isInteger(input.maxMemoryMiB) ||
      input.maxMemoryMiB < 256 || input.maxMemoryMiB > 262144) {
    throw new Error("Memory limit must be an integer from 256 to 262144 MiB.");
  }
  return { maxCpuPercent: input.maxCpuPercent, maxMemoryMiB: input.maxMemoryMiB };
}

/** Local process diagnostics are never evidence of accepted pool work or earnings. */
export function validateLocalMinerDiagnostics(value: unknown): LocalMinerSnapshot {
  if (!value || typeof value !== "object") throw new Error("Local miner snapshot is missing.");
  const input = value as Record<string, unknown>;
  if (typeof input.state !== "string" || !minerStates.includes(input.state as (typeof minerStates)[number])) {
    throw new Error("Invalid local miner state.");
  }
  if (input.localHashrate !== null && (typeof input.localHashrate !== "number" ||
      !Number.isFinite(input.localHashrate) || input.localHashrate < 0)) {
    throw new Error("Invalid local hashrate.");
  }
  if (input.localHashrateUnit !== null && (typeof input.localHashrateUnit !== "string" ||
      input.localHashrateUnit.trim().length === 0 || input.localHashrateUnit.length > 16)) {
    throw new Error("Invalid local hashrate unit.");
  }
  if (input.startedAt !== null && (typeof input.startedAt !== "string" ||
      Number.isNaN(Date.parse(input.startedAt)))) {
    throw new Error("Invalid local miner start time.");
  }
  if (input.lastErrorCode !== null && (typeof input.lastErrorCode !== "string" ||
      input.lastErrorCode.trim().length === 0 || input.lastErrorCode.length > 64)) {
    throw new Error("Invalid local miner error code.");
  }
  return {
    state: input.state as LocalMinerSnapshot["state"],
    localHashrate: input.localHashrate as number | null,
    localHashrateUnit: input.localHashrateUnit as string | null,
    startedAt: input.startedAt as string | null,
    lastErrorCode: input.lastErrorCode as string | null,
  };
}
