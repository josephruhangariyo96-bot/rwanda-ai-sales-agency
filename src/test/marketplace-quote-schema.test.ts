import { describe, expect, it } from "vitest";
import {
  marketplaceQuoteLookupSchema,
  marketplaceQuoteResponseSchema,
} from "@/lib/schemas";

const validLookup = {
  orderNumber: " ras-req-123456789abc ",
  customerEmail: " CUSTOMER@EXAMPLE.COM ",
};

describe("AI Market quotation input schemas", () => {
  it("normalizes order references and customer email", () => {
    expect(marketplaceQuoteLookupSchema.parse(validLookup)).toEqual({
      orderNumber: "RAS-REQ-123456789ABC",
      customerEmail: "customer@example.com",
    });
  });

  it("rejects malformed or oversized order references", () => {
    expect(
      marketplaceQuoteLookupSchema.safeParse({
        ...validLookup,
        orderNumber: "RAS-REQ-short",
      }).success,
    ).toBe(false);
    expect(
      marketplaceQuoteLookupSchema.safeParse({
        ...validLookup,
        orderNumber: "R".repeat(41),
      }).success,
    ).toBe(false);
  });

  it("rejects malformed and oversized customer email addresses", () => {
    expect(
      marketplaceQuoteLookupSchema.safeParse({
        ...validLookup,
        customerEmail: "not-an-email",
      }).success,
    ).toBe(false);
    expect(
      marketplaceQuoteLookupSchema.safeParse({
        ...validLookup,
        customerEmail: `${"a".repeat(250)}@example.com`,
      }).success,
    ).toBe(false);
  });

  it("allows only accepted or rejected quotation decisions", () => {
    expect(
      marketplaceQuoteResponseSchema.safeParse({
        ...validLookup,
        decision: "accepted",
      }).success,
    ).toBe(true);
    expect(
      marketplaceQuoteResponseSchema.safeParse({
        ...validLookup,
        decision: "rejected",
      }).success,
    ).toBe(true);
    expect(
      marketplaceQuoteResponseSchema.safeParse({
        ...validLookup,
        decision: "pending",
      }).success,
    ).toBe(false);
  });
});
