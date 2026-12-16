import { describe, expect, it } from "vitest";
import {
  getMarketplaceServiceLabel,
  toMarketplaceOrderRpcParams,
} from "@/lib/marketplace-services";
import { marketplaceOrderSchema } from "@/lib/schemas";

const validOrder = {
  customerName: "Test Customer",
  customerEmail: "customer@example.com",
  customerPhone: "",
  service: "ai-chatbot",
  description: "I need an AI customer support assistant.",
  quantity: 1,
  consent: true,
  preferredPaymentMethod: "momo" as const,
};

describe("AI Market stable service identifiers", () => {
  it.each([
    ["ai-chatbot", "AI customer-support assistant"],
    ["sales-automation", "Lead capture and sales automation"],
    ["content-package", "AI-assisted content package"],
    ["business-website", "Business website or landing page"],
    ["whatsapp-workflow", "WhatsApp Business workflow planning"],
  ] as const)("maps %s to its canonical order label", (id, label) => {
    expect(getMarketplaceServiceLabel(id)).toBe(label);
  });

  it.each(["AI customer-support assistant", "unknown-service", ""])(
    "rejects non-catalogue service values: %s",
    (service) => {
      expect(marketplaceOrderSchema.safeParse({ ...validOrder, service }).success).toBe(false);
    },
  );

  it("accepts a stable catalogue ID in an otherwise valid order", () => {
    expect(marketplaceOrderSchema.safeParse(validOrder).success).toBe(true);
  });

  it("sends the canonical service label in the order RPC payload", () => {
    expect(toMarketplaceOrderRpcParams(validOrder)).toEqual({
      p_customer_name: "Test Customer",
      p_customer_email: "customer@example.com",
      p_customer_phone: null,
      p_service: "AI customer-support assistant",
      p_description: "I need an AI customer support assistant.",
      p_consent: true,
      p_payment_method: "momo",
      p_quantity: 1,
    });
  });
});
