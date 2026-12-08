import { isIP } from "node:net";

/**
 * Validate and canonicalize a client IP before it is used as a rate-limit identity.
 * Equivalent IPv6 spellings, including IPv4-mapped IPv6, share one HMAC input.
 */
export function normalizeClientIp(ip: string): string | null {
  const version = isIP(ip);
  if (version === 0) return null;
  if (version === 4) return ip;

  const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  if (!canonical.startsWith("::ffff:")) return canonical;

  // IPv4-mapped IPv6 addresses identify the same endpoint as their IPv4 form.
  const [high, low] = canonical.split(":").slice(-2).map((part) => Number.parseInt(part, 16));
  if (!Number.isInteger(high) || !Number.isInteger(low)) return null;

  return [
    (high >> 8) & 0xff,
    high & 0xff,
    (low >> 8) & 0xff,
    low & 0xff,
  ].join(".");
}
