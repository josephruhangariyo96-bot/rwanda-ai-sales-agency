/**
 * Platform-neutral contract for the future desktop companion.
 * Implementations must use the OS credential vault and a visible, user-controlled miner adapter.
 * This file intentionally contains no process-launching or mining implementation.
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
  /** Local hashrate is diagnostic only; it is not proof of accepted pool work or earnings. */
  localHashrate: number | null;
  localHashrateUnit: string | null;
  startedAt: string | null;
  lastErrorCode: string | null;
};

export type MiningProviderId = "bitfufu" | "bitdeer" | "nicehash" | "miningrigrentals";

export type PoolConfirmedSnapshot = {
  provider: MiningProviderId;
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
  /** Must require an explicit user action and use only a configured, authorized miner. */
  start(config: { pool: string; workerName: string; limits: ResourceLimits }): Promise<void>;
  /** Must stop only the process owned by this companion instance. */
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
export function validatePoolConfirmedSnapshot(value: unknown): PoolConfirmedSnapshot {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Provider telemetry is missing.");
  }

  const data = value as Record<string, unknown>;
  const provider = data.provider;
  const supportedProviders: readonly MiningProviderId[] = [
    "bitfufu",
    "bitdeer",
    "nicehash",
    "miningrigrentals",
  ];
  if (
    typeof provider !== "string" ||
    !supportedProviders.includes(provider as MiningProviderId)
  ) {
    throw new Error("Unsupported mining provider.");
  }

  const asset = data.asset;
  if (typeof asset !== "string" || !/^[A-Z0-9]{2,12}$/.test(asset)) {
    throw new Error("Invalid provider asset.");
  }

  const workerName = data.workerName;
  if (typeof workerName !== "string") {
    throw new Error("Invalid provider worker name.");
  }
  const normalizedWorkerName = workerName.trim();
  if (normalizedWorkerName.length === 0 || workerName.length > 120) {
    throw new Error("Invalid provider worker name.");
  }

  const acceptedHashrate = data.acceptedHashrate;
  if (acceptedHashrate !== null && typeof acceptedHashrate !== "number") {
    throw new Error("Invalid accepted hashrate.");
  }
  if (
    typeof acceptedHashrate === "number" &&
    (!Number.isFinite(acceptedHashrate) || acceptedHashrate < 0)
  ) {
    throw new Error("Invalid accepted hashrate.");
  }

  const hashrateUnit = data.hashrateUnit;
  if (hashrateUnit !== null && typeof hashrateUnit !== "string") {
    throw new Error("Invalid hashrate unit.");
  }
  if (
    typeof hashrateUnit === "string" &&
    (hashrateUnit.trim().length === 0 || hashrateUnit.length > 16)
  ) {
    throw new Error("Invalid hashrate unit.");
  }

  const unpaidBalance = data.unpaidBalance;
  if (unpaidBalance !== null && typeof unpaidBalance !== "string") {
    throw new Error("Invalid unpaid balance.");
  }
  if (typeof unpaidBalance === "string" && !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(unpaidBalance)) {
    throw new Error("Invalid unpaid balance.");
  }

  const currency = data.currency;
  if (currency !== null && typeof currency !== "string") {
    throw new Error("Invalid balance currency.");
  }
  if (typeof currency === "string" && !/^[A-Z0-9]{2,12}$/.test(currency)) {
    throw new Error("Invalid balance currency.");
  }

  const observedAt = data.observedAt;
  if (typeof observedAt !== "string" || Number.isNaN(Date.parse(observedAt))) {
    throw new Error("Invalid telemetry timestamp.");
  }
  if (new Date(observedAt).toISOString() !== observedAt) {
    throw new Error("Invalid telemetry timestamp.");
  }

  return {
    provider,
    asset,
    workerName: normalizedWorkerName,
    acceptedHashrate: acceptedHashrate as number | null,
    hashrateUnit: hashrateUnit as string | null,
    unpaidBalance: unpaidBalance as string | null,
    currency: currency as string | null,
    observedAt,
  };
}
