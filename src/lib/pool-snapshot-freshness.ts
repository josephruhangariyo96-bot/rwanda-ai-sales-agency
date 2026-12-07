export type PoolSnapshotAge = "recent" | "older" | "invalid";

const MAX_RECENT_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

/**
 * Describes when a snapshot was fetched by Crypto Harvest Hub.
 * This is a display hint only; it does not verify provider data.
 */
export function getPoolSnapshotAge(
  fetchedAt: string | null | undefined,
  now = Date.now(),
): PoolSnapshotAge {
  if (!fetchedAt) return "invalid";
  const timestamp = Date.parse(fetchedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + MAX_FUTURE_SKEW_MS) {
    return "invalid";
  }
  return now - timestamp <= MAX_RECENT_AGE_MS ? "recent" : "older";
}
