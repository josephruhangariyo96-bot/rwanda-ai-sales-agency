import { describe, expect, it, vi } from "vitest";
import {
  callMarketplaceOrderRpc,
  getMarketplaceServiceLabel,
  toMarketplaceOrderRpcParams,
} from "@/lib/marketplace-services";
import { marketplaceOrderSchema } from "@/lib/schemas";

const validOrder = {
  customerName: "Test Customer",
  customerEmail: "customer@example.com",
  customerPhone: "",
  service: "ai-chatbot" as const,
  description: "I need an AI customer support assistant.",
  quantity: 1,
  consent: true as const,
  preferredPaymentMethod: "momo" as const,
};

describe("AI Market stable service identifiers and payment choice", () => {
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

  it("accepts stable service IDs with MTN MoMo and USDT payment choices", () => {
    expect(marketplaceOrderSchema.safeParse(validOrder).success).toBe(true);
    expect(
      marketplaceOrderSchema.safeParse({
        ...validOrder,
        preferredPaymentMethod: "crypto",
      }).success,
    ).toBe(true);
  });

  it("sends canonical service label and payment method to the order RPC", () => {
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

  it("calls the public order RPC with the exact integrated payload", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { order_number: "ORD-TEST-001" },
      error: null,
    });
    const result = await callMarketplaceOrderRpc(rpc, validOrder);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("submit_marketplace_order_request", {
      p_customer_name: "Test Customer",
      p_customer_email: "customer@example.com",
      p_customer_phone: null,
      p_service: "AI customer-support assistant",
      p_description: "I need an AI customer support assistant.",
      p_consent: true,
      p_payment_method: "momo",
      p_quantity: 1,
    });
    expect(result).toEqual({
      data: { order_number: "ORD-TEST-001" },
      error: null,
    });
  });
});
