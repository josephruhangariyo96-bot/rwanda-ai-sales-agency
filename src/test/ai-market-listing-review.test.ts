import { describe, expect, it } from "vitest";
import {
  canTransitionListingReview,
  isPubliclyVisibleListing,
  validateListingDraft,
} from "@/lib/ai-market-listing-review";

describe("AI Market listing review policy", () => {
  it("keeps new listings private until Admin approval", () => {
    expect(isPubliclyVisibleListing("draft")).toBe(false);
    expect(isPubliclyVisibleListing("submitted")).toBe(false);
    expect(isPubliclyVisibleListing("needs_changes")).toBe(false);
    expect(isPubliclyVisibleListing("approved")).toBe(true);
    expect(isPubliclyVisibleListing("suspended")).toBe(false);
  });

  it("allows sellers to submit drafts and requested changes for review", () => {
    expect(canTransitionListingReview("seller", "draft", "submitted")).toBe(true);
    expect(canTransitionListingReview("seller", "needs_changes", "submitted")).toBe(true);
    expect(canTransitionListingReview("seller", "approved", "submitted")).toBe(false);
    expect(canTransitionListingReview("seller", "submitted", "approved")).toBe(false);
  });

  it("reserves approval, rejection and suspension decisions for Admin", () => {
    expect(canTransitionListingReview("admin", "submitted", "approved")).toBe(true);
    expect(canTransitionListingReview("admin", "submitted", "rejected")).toBe(true);
    expect(canTransitionListingReview("admin", "approved", "suspended")).toBe(true);
    expect(canTransitionListingReview("seller", "submitted", "approved")).toBe(false);
    expect(canTransitionListingReview("seller", "approved", "suspended")).toBe(false);
  });

  it("validates normalized listing content, price and supported currencies", () => {
    expect(validateListingDraft({
      title: "  Service title  ",
      description: "A sufficiently detailed description for a marketplace listing.",
      price: 125,
      currency: "RWF",
      category: "Digital services",
    })).toEqual([]);
  });

  it("rejects unsafe or out-of-range listing input", () => {
    expect(validateListingDraft({
      title: "x",
      description: "short",
      price: Number.POSITIVE_INFINITY,
      currency: "BTC",
      category: "x",
    })).toEqual(expect.arrayContaining(["title", "description", "price", "currency", "category"]));
    expect(validateListingDraft({
      title: "Safe title",
      description: "A description with hidden direction control \u202E that is not accepted.",
      price: 50,
      currency: "USD",
      category: "Services",
    })).toContain("control_characters");
  });
  it("rejects C1 controls and invisible directional marks in listing text", () => {
    const base = {
      title: "Safe title",
      description: "A sufficiently detailed description for a marketplace listing.",
      price: 25,
      currency: "USD",
      category: "Services",
    };
    expect(validateListingDraft({ ...base, title: "Safe\u0085title" })).toContain("control_characters");
    expect(validateListingDraft({ ...base, description: "Text\u061C with an invisible directional mark in the description." })).toContain("control_characters");
    expect(validateListingDraft({ ...base, category: "Service\u200F" })).toContain("control_characters");
  });
});


describe("AI Market runtime input guards", () => {
  it("returns a validation error instead of throwing for null input", () => {
    expect(() => validateListingDraft(null as never)).not.toThrow();
    expect(validateListingDraft(null as never)).toEqual(["input"]);
  });

  it("rejects missing or non-string text fields safely", () => {
    expect(validateListingDraft({
      title: null as never,
      description: 42 as never,
      price: 25,
      currency: "USD",
      category: undefined as never,
    })).toEqual(expect.arrayContaining(["title", "description", "category"]));
  });

  it("rejects non-string currencies and non-number prices", () => {
    const base = {
      title: "Valid listing title",
      description: "A sufficiently detailed description for a marketplace listing.",
      price: "25" as never,
      currency: 123 as never,
      category: "Services",
    };
    expect(validateListingDraft(base)).toEqual(expect.arrayContaining(["price", "currency"]));
  });
});

describe("AI Market review actor runtime guards", () => {
  it("rejects unknown actors without throwing", () => {
    expect(() =>
      canTransitionListingReview("unknown" as never, "submitted", "approved"),
    ).not.toThrow();
    expect(
      canTransitionListingReview("unknown" as never, "submitted", "approved"),
    ).toBe(false);
  });

  it("keeps seller approval and moderation transitions denied", () => {
    expect(canTransitionListingReview("seller", "submitted", "approved")).toBe(false);
    expect(canTransitionListingReview("seller", "approved", "suspended")).toBe(false);
  });
  it("rejects unknown current and next statuses without throwing", () => {
    expect(() =>
      canTransitionListingReview("admin", "unknown" as never, "approved"),
    ).not.toThrow();
    expect(canTransitionListingReview("admin", "unknown" as never, "approved")).toBe(false);
    expect(canTransitionListingReview("admin", "submitted", "unknown" as never)).toBe(false);
  });
});


describe("AI Market listing invisible format controls", () => {
  it.each(["\u200B", "\u2060", "\uFEFF"])("rejects invisible formatting character %s in draft text", (control) => {
    const valid = {
      title: "Valid listing title",
      description: "A sufficiently detailed description for a marketplace listing.",
      price: 25,
      currency: "USD",
      category: "Services",
    };
    expect(validateListingDraft({ ...valid, description: \`A sufficiently detailed\${control} description for a marketplace listing.\` })).toContain("control_characters");
  });
});
