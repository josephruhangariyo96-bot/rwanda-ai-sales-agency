import { describe, expect, it } from "vitest";
import { getMarketplaceServiceLabel } from "@/lib/marketplace-services";

describe("AI Market stable service identifiers", () => {
  it("maps every public catalogue ID to a readable canonical order label", () => {
    expect(getMarketplaceServiceLabel("ai-chatbot")).toBe(
      "AI customer-support assistant",
    );
    expect(getMarketplaceServiceLabel("sales-automation")).toBe(
      "Lead capture and sales automation",
    );
    expect(getMarketplaceServiceLabel("content-package")).toBe(
      "AI-assisted content package",
    );
    expect(getMarketplaceServiceLabel("business-website")).toBe(
      "Business website or landing page",
    );
    expect(getMarketplaceServiceLabel("whatsapp-workflow")).toBe(
      "WhatsApp Business workflow planning",
    );
  });
});
