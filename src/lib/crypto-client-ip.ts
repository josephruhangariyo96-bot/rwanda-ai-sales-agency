import { isIP } from "node:net";

/**
 * Validate and canonicalize a client IP before it is used as a rate-limit identity.
 * Equivalent IPv6 spellings must map to the same HMAC input.
 */
export function normalizeClientIp(ip: string): string | null {
  const version = isIP(ip);
  if (version === 0) return null;
  if (version === 4) return ip;
  return new URL(`http://[${ip}]/`).hostname.slice(1, -1);
}
