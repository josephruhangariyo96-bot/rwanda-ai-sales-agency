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
