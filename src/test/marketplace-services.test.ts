import { describe, expect, it } from "vitest";
import { getMarketplaceServiceLabel } from "@/lib/marketplace-services";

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
});
