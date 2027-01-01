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
    state: "not_connected",
    reason: "Member account is not linked; permission checks are preflight only.",
  },
  "Mining Rig Rentals": {
    state: "unavailable",
    reason: "A member-owned read-only API connector is not implemented.",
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
  const normalized = permissions.map((permission) =>
    permission.trim().toUpperCase(),
  );
  if (
    normalized.length === 0 ||
    !normalized.includes(NICEHASH_ALLOWED_PERMISSION) ||
    normalized.some(
      (permission) =>
        permission !== NICEHASH_ALLOWED_PERMISSION ||
        NICEHASH_FORBIDDEN_PERMISSIONS.has(permission),
    )
  ) {
    throw new Error(
      "NiceHash API key must have only the VMDS read-only mining-data permission.",
    );
  }
}

/**
 * MRR API V2 documents "read", "yes", and "no" permission values.
 * Require read access to rigs for telemetry, and explicitly deny any ability
 * to withdraw or rent. Unknown values fail closed.
 */
export function assertMiningRigRentalsReadOnlyPermissions(
  permissions: {
    withdraw: "yes" | "no";
    rent: "yes" | "no";
    rigs: "yes" | "read" | "no";
  },
): void {
  if (
    permissions.withdraw !== "no" ||
    permissions.rent !== "no" ||
    permissions.rigs !== "read"
  ) {
    throw new Error(
      "Mining Rig Rentals API key must allow read-only rigs access and disable withdraw and rent.",
    );
  }
}
