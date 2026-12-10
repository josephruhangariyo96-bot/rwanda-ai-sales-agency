import { describe, expect, it } from "vitest";
import { parseApplicationMessage } from "@/lib/admin-application-details";

describe("parseApplicationMessage", () => {
  it("extracts English candidate fields and preserves the additional message", () => {
    const parsed = parseApplicationMessage(
      "I am interested in this opportunity.\n\nPreferred role: Sales assistant\nKey skills: Customer care and communication\nRelevant experience: Two years\nAvailability: Immediately\nPortfolio or LinkedIn (optional): https://example.com/profile",
    );
    expect(parsed.fields.role).toBe("Sales assistant");
    expect(parsed.fields.skills).toBe("Customer care and communication");
    expect(parsed.fields.experience).toBe("Two years");
    expect(parsed.fields.availability).toBe("Immediately");
    expect(parsed.fields.portfolio).toBe("https://example.com/profile");
    expect(parsed.message).toBe("I am interested in this opportunity.");
  });

  it("extracts French and Kinyarwanda candidate labels", () => {
    const french = parseApplicationMessage(
      "Poste souhaité: Assistant commercial\nCompétences principales: Vente\nDisponibilité: Immédiate",
    );
    const kinyarwanda = parseApplicationMessage(
      "Akazi wifuza: Umucuruzi\nUbumenyi n'ubushobozi ufite: Itumanaho\nIgihe ushobora gutangira: Ako kanya",
    );
    expect(french.fields.role).toBe("Assistant commercial");
    expect(french.fields.skills).toBe("Vente");
    expect(kinyarwanda.fields.role).toBe("Umucuruzi");
    expect(kinyarwanda.fields.skills).toBe("Itumanaho");
  });

  it("extracts seller fields without consuming unknown message lines", () => {
    const parsed = parseApplicationMessage(
      "I run a small shop.\nProduct or service categories: Clothing\nDelivery or fulfilment method: Local delivery\nUnknown label: Keep this",
    );
    expect(parsed.fields.categories).toBe("Clothing");
    expect(parsed.fields.fulfilment).toBe("Local delivery");
    expect(parsed.message).toContain("I run a small shop.");
    expect(parsed.message).toContain("Unknown label: Keep this");
  });

  it("extracts sample listing fields from an AI Market seller application", () => {
    const parsed = parseApplicationMessage(
      "I sell digital services.\nProduct or service categories: Digital services\nDelivery or fulfilment method: Online delivery\nFirst product or service title (optional): Business website package\nProduct category: Digital services\nProduct description: Responsive website for small businesses\nIndicative price (optional): 125.50 USD\nPublic product image URL (optional): https://example.com/site.png\nAvailability (optional): Available on request",
    );
    expect(parsed.fields.listingTitle).toBe("Business website package");
    expect(parsed.fields.listingCategory).toBe("Digital services");
    expect(parsed.fields.listingDescription).toBe("Responsive website for small businesses");
    expect(parsed.fields.listingPrice).toBe("125.50 USD");
    expect(parsed.fields.listingImage).toBe("https://example.com/site.png");
    expect(parsed.fields.listingAvailability).toBe("Available on request");
    expect(parsed.message).toBe("I sell digital services.");
  });

  it("parses French and Kinyarwanda sample listing labels", () => {
    const french = parseApplicationMessage(
      "Nom du premier produit (facultatif): Sac artisanal\nCatégorie du produit: Mode\nDescription du produit: Sac fait main",
    );
    const kinyarwanda = parseApplicationMessage(
      "Izina ry'igicuruzwa cya mbere (si ngombwa): Agaseke\nIcyiciro cy'igicuruzwa: Ubukorikori\nIbisobanuro by'igicuruzwa: Agaseke gakozwe n'intoki",
    );
    expect(french.fields.listingTitle).toBe("Sac artisanal");
    expect(french.fields.listingCategory).toBe("Mode");
    expect(kinyarwanda.fields.listingTitle).toBe("Agaseke");
    expect(kinyarwanda.fields.listingDescription).toBe("Agaseke gakozwe n'intoki");
  });

  it("leaves legacy free-text messages unchanged", () => {
    const message = "I would like to know more about the opportunity.\nPlease contact me.";
    expect(parseApplicationMessage(message)).toEqual({ fields: {}, message });
  });
});
