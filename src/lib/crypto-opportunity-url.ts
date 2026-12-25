/**
 * Accept only absolute HTTPS opportunity links before opening an external provider.
 * Returns null for malformed or insecure URLs.
 */
export function getSafeOpportunityUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
