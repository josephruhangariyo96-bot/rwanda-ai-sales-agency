/**
 * Providers retained for the member-owned Crypto Harvest Hub model.
 *
 * Keep this list narrow: a provider is not an active integration merely because it is
 * listed here. Account authentication, read-only permissions, reward verification,
 * Rwanda eligibility and legal clearance are separate release gates.
 */
export const MINING_PROVIDER_ALLOWLIST = Object.freeze([
  "BitFuFu",
  "Bitdeer",
  "NiceHash",
  "Mining Rig Rentals",
] as const);
