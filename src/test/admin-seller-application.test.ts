import { describe, expect, it } from "vitest";
import { parseSellerApplicationMessage } from "@/lib/admin-seller-application";

describe("AI Market seller application CRM parser", () => {
  it("extracts English seller fields and preserves the applicant's message", () => {
    const result = parseSellerApplicationMessage([
      "I would like to sell locally.",
      "",
      "Product or service categories: Clothing",
      "Public website or catalogue (optional): https://example.com",
      "Delivery or fulfilment method: Kigali delivery",
    ].join("\n"));

    expect(result.fields).toEqual({
      categories: "Clothing",
      website: "https://example.com",
      fulfilment: "Kigali delivery",
    });
    expect(result.message).toBe("I would like to sell locally.");
  });

  it("recognizes French and Kinyarwanda labels", () => {
    const french = parseSellerApplicationMessage("Catégories de produits ou services: Artisanat\nMode de livraison ou d'exécution: Retrait");
    const kinyarwanda = parseSellerApplicationMessage("Ibyiciro by'ibicuruzwa cyangwa serivisi: Imyenda\nUko uzageza ibicuruzwa kuri ba-kiriya: Delivery");

    expect(french.fields.categories).toBe("Artisanat");
    expect(french.fields.fulfilment).toBe("Retrait");
    expect(kinyarwanda.fields.categories).toBe("Imyenda");
    expect(kinyarwanda.fields.fulfilment).toBe("Delivery");
  });

  it("leaves legacy messages unchanged when no structured labels exist", () => {
    const message = "Hello, I want to join the marketplace.\nPlease contact me.";
    expect(parseSellerApplicationMessage(message).message).toBe(message);
    expect(parseSellerApplicationMessage(message).fields).toEqual({});
  });

  it("does not interpret unknown labels as seller fields", () => {
    const result = parseSellerApplicationMessage("My note: please call after 5pm");
    expect(result.fields).toEqual({});
    expect(result.message).toBe("My note: please call after 5pm");
  });
});
