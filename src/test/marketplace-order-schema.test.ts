import { describe, expect, it } from "vitest";
import { marketplaceOrderSchema } from "@/lib/schemas";

const validOrder = {
  customerName: "Aline Customer",
  customerEmail: "aline@example.com",
  customerPhone: "+250788123456",
  service: "business-website",
  description: "I need a responsive business website with five pages.",
  quantity: 1,
  preferredPaymentMethod: "momo" as const,
  consent: true as const,
};

describe("marketplaceOrderSchema", () => {
  it("accepts an MTN MoMo order request", () => {
    expect(marketplaceOrderSchema.safeParse(validOrder).success).toBe(true);
  });

  it("accepts a USDT TRC20 order request", () => {
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        preferredPaymentMethod: "crypto",
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported payment methods", () => {
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        preferredPaymentMethod: "card",
      }).success,
    ).toBe(false);
  });

  it("rejects missing consent and invalid quantities", () => {
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        consent: false,
      }).success,
    ).toBe(false);
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        quantity: 0,
      }).success,
    ).toBe(false);
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        quantity: 21,
      }).success,
    ).toBe(false);
  });
});
