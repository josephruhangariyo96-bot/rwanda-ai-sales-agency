const marketplaceServiceLabels = {
  "ai-chatbot": "AI customer-support assistant",
  "sales-automation": "Lead capture and sales automation",
  "content-package": "AI-assisted content package",
  "business-website": "Business website or landing page",
  "whatsapp-workflow": "WhatsApp Business workflow planning",
} as const;

export type MarketplaceServiceId = keyof typeof marketplaceServiceLabels;

/** Convert stable, language-independent catalogue IDs into readable order labels. */
export function getMarketplaceServiceLabel(service: MarketplaceServiceId): string {
  return marketplaceServiceLabels[service];
}
