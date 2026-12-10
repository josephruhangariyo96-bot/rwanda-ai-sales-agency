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
  it("returns only the allowlisted public fields for approved listings", () => {
    const result = projectPublicAiMarketListing(approvedRow);
    expect(result).toEqual({
      id: approvedRow.id,
      title: approvedRow.title,
      description: approvedRow.description,
      category: approvedRow.category,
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
});
