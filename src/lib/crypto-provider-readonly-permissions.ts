/**
 * Read-only permission guards for member-owned mining provider integrations.
 *
 * These checks do not authenticate a provider account or verify rewards. They
 * are a preflight boundary only; callers must still authenticate with the
 * provider, verify member ownership, and reconcile independently settled rewards.
 */

export type MiningProviderName =
  | "BitFuFu"
  | "Bitdeer"
  | "NiceHash"
  | "Mining Rig Rentals";

export type ProviderConnectionState =
  | "not_connected"
  | "connected_unverified"
  | "verified_telemetry"
  | "verified_realized_reward"
  | "unavailable";

export const MINING_PROVIDER_READINESS: Record<
  MiningProviderName,
  { state: ProviderConnectionState; reason: string }
> = {
  BitFuFu: {
    state: "unavailable",
    reason: "A supported member-authenticated API contract is not confirmed.",
  },
  Bitdeer: {
    state: "unavailable",
    reason: "A supported member-authenticated mining API contract is not confirmed.",
  },
  NiceHash: {
    state: "connected_unverified",
    reason: "A read-only mining-data permission may be tested; no connector is enabled.",
  },
  "Mining Rig Rentals": {
    state: "unavailable",
    reason: "Read-only-only API key permissions require provider confirmation.",
  },
};

const NICEHASH_ALLOWED_PERMISSION = "VMDS";
const NICEHASH_FORBIDDEN_PERMISSIONS = new Set(["WIFU", "VHOR", "MARI"]);

/**
 * Accept only the documented NiceHash mining-data permission. Unknown or
 * write/control permissions fail closed rather than being silently accepted.
 */
export function assertNiceHashReadOnlyPermissions(
  permissions: readonly string[],
): void {
  const normalized = permissions.map((permission) => permission.trim().toUpperCase());
  if (
    normalized.length === 0 ||
    !normalized.includes(NICEHASH_ALLOWED_PERMISSION) ||
    normalized.some(
      (permission) =>
        permission !== NICEHASH_ALLOWED_PERMISSION ||
        NICEHASH_FORBIDDEN_PERMISSIONS.has(permission),
    )
  ) {
    throw new Error("NiceHash API key must have only the VMDS read-only mining-data permission.");
  }
}

/**
 * Mining Rig Rentals exposes permission flags on its identity endpoint. Reject
 * keys with any known spend/control capability; an absent flag is not proof
 * that a key is safe, so callers must require all flags to be explicit booleans.
 */
export function assertMiningRigRentalsReadOnlyPermissions(permissions: {
  withdraw: boolean;
  rent: boolean;
  rigs: boolean;
}): void {
  if (
    typeof permissions.withdraw !== "boolean" ||
    typeof permissions.rent !== "boolean" ||
    typeof permissions.rigs !== "boolean" ||
    permissions.withdraw ||
    permissions.rent ||
    permissions.rigs
  ) {
    throw new Error(
      "Mining Rig Rentals API key must explicitly disable withdraw, rent, and rigs permissions.",
    );
  }
}
