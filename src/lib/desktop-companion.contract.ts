/**
 * Platform-neutral contract for the future desktop companion.
 * Implementations must use the OS credential vault and a visible,
 * user-controlled miner adapter.
 * This file intentionally contains no process-launching or mining
 * implementation.
 */
export type DesktopPlatform = "windows" | "macos" | "linux";

export type MinerLifecycleState =
  | "idle"
  | "starting"
  | "running"
  | "stopping"
  | "stopped"
  | "error";

export type ResourceLimits = {
  /** Maximum CPU percentage the adapter is allowed to request (1–100). */
  maxCpuPercent: number;
  /** Maximum memory in MiB the adapter is allowed to request. */
  maxMemoryMiB: number;
};

export type LocalMinerSnapshot = {
  state: MinerLifecycleState;
  /**
   * Local hashrate is diagnostic only; it is not proof of accepted pool work
   * or earnings.
   */
  localHashrate: number | null;
  localHashrateUnit: string | null;
  startedAt: string | null;
  lastErrorCode: string | null;
};

export type PoolConfirmedSnapshot = {
  /** Provider slug returned by the authenticated provider adapter. */
  provider: string;
  asset: string;
  workerName: string;
  acceptedHashrate: number | null;
  hashrateUnit: string | null;
  unpaidBalance: string | null;
  currency: string | null;
  observedAt: string;
};

export interface DesktopCredentialVault {
  get(key: "crypto-harvest-device-credential"): Promise<string | null>;
  set(key: "crypto-harvest-device-credential", value: string): Promise<void>;
  delete(key: "crypto-harvest-device-credential"): Promise<void>;
}

export interface VisibleMinerAdapter {
  getSnapshot(): Promise<LocalMinerSnapshot>;
  /**
   * Must require an explicit user action and use only a configured,
   * authorized miner.
   */
  start(config: {
    pool: string;
    workerName: string;
    limits: ResourceLimits;
  }): Promise<void>;
  /** Must stop only the process owned by this companion instance. */
  stop(): Promise<void>;
}

export interface DesktopCompanionAdapter {
  readonly platform: DesktopPlatform;
  readonly vault: DesktopCredentialVault;
  readonly miner: VisibleMinerAdapter;
}

/**
 * Validate the shape of a snapshot from an authenticated provider adapter.
 * This is deliberately not an authenticity check: callers must verify provider
 * signatures/credentials, member ownership, freshness and replay protection first.
 */
export function validatePoolConfirmedSnapshot(
  value: unknown,
): PoolConfirmedSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Provider telemetry is missing.");
  }
  const data = value as Record<string, unknown>;
  if (
    typeof data.provider !== "string" ||
    !/^[a-z0-9][a-z0-9_-]{1,39}$/.test(data.provider)
  ) {
    throw new Error("Invalid provider identifier.");
  }
  if (typeof data.asset !== "string" || !/^[A-Z0-9]{2,12}$/.test(data.asset)) {
    throw new Error("Invalid provider asset.");
  }
  if (
    typeof data.workerName !== "string" ||
    data.workerName.trim().length < 1 ||
    data.workerName.length > 120
  ) {
    throw new Error("Invalid provider worker name.");
  }
  if (
    data.acceptedHashrate !== null &&
    (typeof data.acceptedHashrate !== "number" ||
      !Number.isFinite(data.acceptedHashrate) ||
      data.acceptedHashrate < 0)
  ) {
    throw new Error("Invalid accepted hashrate.");
  }
  if (
    data.hashrateUnit !== null &&
    (typeof data.hashrateUnit !== "string" ||
      data.hashrateUnit.trim().length < 1 ||
      data.hashrateUnit.length > 16)
  ) {
    throw new Error("Invalid hashrate unit.");
  }
  if (
    data.unpaidBalance !== null &&
    (typeof data.unpaidBalance !== "string" ||
      !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(data.unpaidBalance))
  ) {
    throw new Error("Invalid unpaid balance.");
  }
  if (
    data.currency !== null &&
    (typeof data.currency !== "string" ||
      !/^[A-Z0-9]{2,12}$/.test(data.currency))
  ) {
    throw new Error("Invalid balance currency.");
  }
  if (
    typeof data.observedAt !== "string" ||
    Number.isNaN(Date.parse(data.observedAt)) ||
    new Date(data.observedAt).toISOString() !== data.observedAt
  ) {
    throw new Error("Invalid telemetry timestamp.");
  }
  return {
    provider: data.provider,
    asset: data.asset,
    workerName: data.workerName.trim(),
    acceptedHashrate: data.acceptedHashrate as number | null,
    hashrateUnit: data.hashrateUnit as string | null,
    unpaidBalance: data.unpaidBalance as string | null,
    currency: data.currency as string | null,
    observedAt: data.observedAt,
  };
}
