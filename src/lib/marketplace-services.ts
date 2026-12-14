const marketplaceServiceLabels = {
  "ai-chatbot": "AI customer-support assistant",
  "sales-automation": "Lead capture and sales automation",
  "content-package": "AI-assisted content package",
  "business-website": "Business website or landing page",
  "whatsapp-workflow": "WhatsApp Business workflow planning",
} as const;

export type MarketplaceServiceId = keyof typeof marketplaceServiceLabels;

type MarketplaceOrderRpcInput = {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  service: MarketplaceServiceId;
  description: string;
  consent: true;
  quantity: number;
  preferredPaymentMethod: "momo" | "crypto";
};

export function getMarketplaceServiceLabel(service: MarketplaceServiceId): string {
  return marketplaceServiceLabels[service];
}

export function toMarketplaceOrderRpcParams(data: MarketplaceOrderRpcInput) {
  const customerPhone = data.customerPhone?.trim();
  return {
    p_customer_name: data.customerName,
    p_customer_email: data.customerEmail.toLowerCase(),
    p_customer_phone: customerPhone || null,
    p_service: getMarketplaceServiceLabel(data.service),
    p_description: data.description,
    p_consent: data.consent,
    p_payment_method: data.preferredPaymentMethod,
    p_quantity: data.quantity,
  };
}

export type MarketplaceOrderRpcResult = {
  data: unknown;
  error: { message: string } | null;
};

type MarketplaceOrderRpc = (
  functionName: "submit_marketplace_order_request",
  params: ReturnType<typeof toMarketplaceOrderRpcParams>,
) => Promise<MarketplaceOrderRpcResult>;

export function callMarketplaceOrderRpc(
  rpc: MarketplaceOrderRpc,
  data: MarketplaceOrderRpcInput,
): Promise<MarketplaceOrderRpcResult> {
  return rpc("submit_marketplace_order_request", toMarketplaceOrderRpcParams(data));
}
