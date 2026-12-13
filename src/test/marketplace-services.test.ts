import { describe, expect, it } from "vitest";
import { getMarketplaceServiceLabel } from "@/lib/marketplace-services";
import { marketplaceOrderSchema } from "@/lib/schemas";

const validOrder = {
  customerName: "Test Customer",
  customerEmail: "customer@example.com",
  customerPhone: "",
  service: "ai-chatbot",
  description: "I need an AI customer support assistant.",
  quantity: 1,
  consent: true,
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
      expect(marketplaceOrderSchema.safeParse({ ...validOrder, service }).success).toBe(
        false,
      );
    },
  );

  it("accepts a stable catalogue ID in an otherwise valid order", () => {
    expect(marketplaceOrderSchema.safeParse(validOrder).success).toBe(true);
  });
});
