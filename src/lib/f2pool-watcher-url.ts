export function normalizeF2PoolReadOnlyWatcherUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.includes("?") || trimmed.includes("#")) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const hostAllowed =
    parsed.protocol === "https:" &&
    parsed.port === "" &&
    (parsed.hostname === "f2pool.com" || parsed.hostname.endsWith(".f2pool.com"));
  const pathAllowed = /^\/mining-user-[a-z0-9-]+\/[A-Za-z0-9_-]+$/.test(parsed.pathname);

  if (!hostAllowed || !pathAllowed || parsed.username || parsed.password) {
    return null;
  }

  return parsed.toString();
}
