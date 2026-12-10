export type PublicAiMarketListing = {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  currency: "USD" | "RWF" | "EUR" | "GBP";
  created_at: string;
};

const currencies = new Set(["USD", "RWF", "EUR", "GBP"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Builds the deliberately small public catalogue shape from an untrusted row.
 * Private seller and moderation fields are never copied to the returned object.
 * Database/RLS policies must still enforce approved-only reads.
 */
export function projectPublicAiMarketListing(value: unknown): PublicAiMarketListing | null {
  if (!isRecord(value) || value.status !== "approved") return null;

  const { id, title, description, category, price, currency, created_at } = value;
  if (
    typeof id !== "string" ||
    id.length === 0 ||
    typeof title !== "string" ||
    title.length < 3 ||
    title.length > 120 ||
    typeof description !== "string" ||
    description.length < 20 ||
    description.length > 5000 ||
    typeof category !== "string" ||
    category.length < 2 ||
    category.length > 60 ||
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 1_000_000_000 ||
    typeof currency !== "string" ||
    !currencies.has(currency) ||
    typeof created_at !== "string" ||
    Number.isNaN(Date.parse(created_at))
  ) {
    return null;
  }

  return { id, title, description, category, price, currency: currency as PublicAiMarketListing["currency"], created_at };
}
