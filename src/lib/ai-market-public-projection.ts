export type PublicAiMarketListing = {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  currency: "USD" | "RWF" | "EUR" | "GBP";
  created_at: string;
};

const currencies = new Set(["USD", "RWF", "EUR", "GBP"]);\nconst isoTimestamp = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$/;
const unsafeText = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePublicText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFC").trim();
  if (normalized.length < min || normalized.length > max || unsafeText.test(normalized)) {
    return null;
  }
  return normalized;
}

/**
 * Builds the deliberately small public catalogue shape from an untrusted row.
 * Private seller and moderation fields are never copied to the returned object.
 * Database/RLS policies must still enforce approved-only reads.
 */
export function projectPublicAiMarketListing(value: unknown): PublicAiMarketListing | null {
  if (!isRecord(value) || value.status !== "approved") return null;

  const id = typeof value.id === "string" ? value.id.trim() : "";
  const title = normalizePublicText(value.title, 3, 120);
  const description = normalizePublicText(value.description, 20, 5000);
  const category = normalizePublicText(value.category, 2, 60);
  const { price, currency, created_at } = value;

  if (
    id.length === 0 ||
    id.length > 128 ||
    title === null ||
    description === null ||
    category === null ||
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 1_000_000_000 ||
    typeof currency !== "string" ||
    !currencies.has(currency) ||
    typeof created_at !== "string" ||
    !isoTimestamp.test(created_at) ||\n    !Number.isFinite(Date.parse(created_at))
  ) {
    return null;
  }

  return {
    id,
    title,
    description,
    category,
    price,
    currency: currency as PublicAiMarketListing["currency"],
    created_at,
  };
}
