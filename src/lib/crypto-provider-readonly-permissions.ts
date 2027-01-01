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
    reason: "No member-owned provider account is connected; read-only permission checks are preflight only.",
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
 * Mining Rig Rentals exposes permission flags as "yes"/"no" strings on its
 * identity endpoint. Reject any spend/control capability; missing or unknown
 * values are not proof that a key is safe.
 */
export function assertMiningRigRentalsReadOnlyPermissions(permissions: {
  withdraw: "yes" | "no";
  rent: "yes" | "no";
  rigs: "yes" | "no";
}): void {
  if (
    permissions.withdraw !== "no" ||
    permissions.rent !== "no" ||
    permissions.rigs !== "no"
  ) {
    throw new Error(
      "Mining Rig Rentals API key must explicitly disable withdraw, rent, and rigs permissions.",
    );
  }
}
