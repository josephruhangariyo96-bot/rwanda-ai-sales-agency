export function normalizeF2PoolReadOnlyWatcherUrl(value: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }

  const hostAllowed =
    parsed.protocol === "https:" &&
    (parsed.hostname === "f2pool.com" || parsed.hostname.endsWith(".f2pool.com"));
  const pathAllowed = /^\/mining-user-[a-z0-9-]+\/[A-Za-z0-9_-]+$/.test(parsed.pathname);

  if (
    !hostAllowed ||
    !pathAllowed ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }

  return parsed.toString();
}
