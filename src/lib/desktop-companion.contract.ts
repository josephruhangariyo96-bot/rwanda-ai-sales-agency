/**
 * Contract for a visible, user-controlled desktop companion.
 * No process-launching or mining implementation is included.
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
  maxCpuPercent: number;
  maxMemoryMiB: number;
};

export type LocalMinerSnapshot = {
  state: MinerLifecycleState;
  localHashrate: number | null;
  localHashrateUnit: string | null;
  startedAt: string | null;
  lastErrorCode: string | null;
};

export type PoolConfirmedSnapshot = {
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
  start(config: {
    pool: string;
    workerName: string;
    limits: ResourceLimits;
  }): Promise<void>;
  stop(): Promise<void>;
}

export interface DesktopCompanionAdapter {
  readonly platform: DesktopPlatform;
  readonly vault: DesktopCredentialVault;
  readonly miner: VisibleMinerAdapter;
}

/**
 * Validates telemetry shape only. Provider authentication, member ownership,
 * freshness and replay protection must be verified separately.
 */
// prettier-ignore
export function validatePoolConfirmedSnapshot(value: unknown): PoolConfirmedSnapshot {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Provider telemetry is missing.");
  }

  const data = value as Record<string, unknown>;
  const validProvider =
    typeof data.provider === "string" && /^[a-z0-9][a-z0-9_-]{1,39}$/.test(data.provider);
  const validAsset = typeof data.asset === "string" && /^[A-Z0-9]{2,12}$/.test(data.asset);
  const validWorker =
    typeof data.workerName === "string" &&
    data.workerName.trim().length > 0 &&
    data.workerName.length <= 120;
  const validHashrate =
    data.acceptedHashrate === null ||
    (typeof data.acceptedHashrate === "number" &&
      Number.isFinite(data.acceptedHashrate) &&
      data.acceptedHashrate >= 0);
  const validHashrateUnit =
    data.hashrateUnit === null ||
    (typeof data.hashrateUnit === "string" &&
      data.hashrateUnit.trim().length > 0 &&
      data.hashrateUnit.length <= 16);
  const validBalance =
    data.unpaidBalance === null ||
    (typeof data.unpaidBalance === "string" &&
      /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(data.unpaidBalance));
  const validCurrency =
    data.currency === null ||
    (typeof data.currency === "string" && /^[A-Z0-9]{2,12}$/.test(data.currency));
  const validTimestamp =
    typeof data.observedAt === "string" &&
    !Number.isNaN(Date.parse(data.observedAt)) &&
    new Date(data.observedAt).toISOString() === data.observedAt;

  if (!validProvider) throw new Error("Invalid provider identifier.");
  if (!validAsset) throw new Error("Invalid provider asset.");
  if (!validWorker) throw new Error("Invalid provider worker name.");
  if (!validHashrate) throw new Error("Invalid accepted hashrate.");
  if (!validHashrateUnit) throw new Error("Invalid hashrate unit.");
  if (!validBalance) throw new Error("Invalid unpaid balance.");
  if (!validCurrency) throw new Error("Invalid balance currency.");
  if (!validTimestamp) throw new Error("Invalid telemetry timestamp.");

  return {
    provider: data.provider as string,
    asset: data.asset as string,
    workerName: (data.workerName as string).trim(),
    acceptedHashrate: data.acceptedHashrate as number | null,
    hashrateUnit: data.hashrateUnit as string | null,
    unpaidBalance: data.unpaidBalance as string | null,
    currency: data.currency as string | null,
    observedAt: data.observedAt as string,
  };
}
