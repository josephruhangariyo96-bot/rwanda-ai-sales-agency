import { describe, expect, it } from "vitest";
import { projectPublicAiMarketListing } from "@/lib/ai-market-public-projection";

const approvedRow = {
  id: "listing-1",
  title: "Website design service",
  description: "Professional website design for small businesses and organisations.",
  category: "Digital services",
  price: 125,
  currency: "USD",
  status: "approved",
  created_at: "2026-12-10T00:00:00.000Z",
  seller_user_id: "private-seller-id",
  admin_review_note: "Internal moderation note",
  reviewed_by: "private-reviewer-id",
  reviewed_at: "2026-12-10T00:00:00.000Z",
};

describe("AI Market public listing projection", () => {
  it("returns normalized allowlisted public fields only", () => {
    const result = projectPublicAiMarketListing({
      ...approvedRow,
      title: "  Website design service  ",
      category: "  Digital services  ",
    });
    expect(result).toEqual({
      id: approvedRow.id,
      title: "Website design service",
      description: approvedRow.description,
      category: "Digital services",
      price: approvedRow.price,
      currency: approvedRow.currency,
      created_at: approvedRow.created_at,
    });
    expect(result).not.toHaveProperty("seller_user_id");
    expect(result).not.toHaveProperty("admin_review_note");
    expect(result).not.toHaveProperty("reviewed_by");
    expect(result).not.toHaveProperty("reviewed_at");
  });

  it.each(["draft", "submitted", "needs_changes", "rejected", "suspended", "unknown"])(
    "does not project a %s listing",
    (status) => {
      expect(projectPublicAiMarketListing({ ...approvedRow, status })).toBeNull();
    },
  );

  it("safely rejects malformed rows without throwing", () => {
    for (const value of [null, undefined, "row", 42, [], { ...approvedRow, price: Infinity }]) {
      expect(() => projectPublicAiMarketListing(value)).not.toThrow();
      expect(projectPublicAiMarketListing(value)).toBeNull();
    }
  });

  it("rejects unsupported currencies and invalid timestamps", () => {
    expect(projectPublicAiMarketListing({ ...approvedRow, currency: "BTC" })).toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, created_at: "not-a-date" })).toBeNull();
  });

  it("rejects loose and date-only timestamps but accepts timezone offsets", () => {
    for (const created_at of ["0", "December 10, 2026", "2026-12-10"]) {
      expect(projectPublicAiMarketListing({ ...approvedRow, created_at })).toBeNull();
    }
    expect(projectPublicAiMarketListing({ ...approvedRow, created_at: "2026-12-10T00:00:00+02:00" })).not.toBeNull();
  });

  it("rejects impossible calendar dates and accepts leap days", () => {
    expect(projectPublicAiMarketListing({ ...approvedRow, created_at: "2026-02-29T00:00:00Z" })).toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, created_at: "2024-02-29T00:00:00Z" })).not.toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, created_at: "2026-04-31T00:00:00Z" })).toBeNull();
  });

  it("rejects control and bidirectional override characters in public text", () => {
    expect(projectPublicAiMarketListing({ ...approvedRow, title: "Safe\u202Etitle" })).toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, description: "Text\u0085 with hidden control characters that must be rejected." })).toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, category: "Service\u200F" })).toBeNull();
  });

  it("rejects whitespace-only and out-of-range identifiers", () => {
    expect(projectPublicAiMarketListing({ ...approvedRow, id: "   " })).toBeNull();
    expect(projectPublicAiMarketListing({ ...approvedRow, id: "x".repeat(129) })).toBeNull();
  });
});


describe("AI Market public projection invisible format controls", () => {
  it.each(["\u200B", "\u2060", "\uFEFF"])("rejects invisible formatting character %s in public text", (control) => {
    expect(projectPublicAiMarketListing({ ...approvedRow, title: \`Safe\${control} title\` })).toBeNull();
  });
});
