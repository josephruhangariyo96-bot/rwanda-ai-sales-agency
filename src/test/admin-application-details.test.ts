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
    const french = parseApplicationMessage("Poste souhaité: Assistant commercial\nCompétences principales: Vente\nDisponibilité: Immédiate");
    const kinyarwanda = parseApplicationMessage("Akazi wifuza: Umucuruzi\nUbumenyi n'ubushobozi ufite: Itumanaho\nIgihe ushobora gutangira: Ako kanya");
    expect(french.fields.role).toBe("Assistant commercial");
    expect(french.fields.skills).toBe("Vente");
    expect(kinyarwanda.fields.role).toBe("Umucuruzi");
    expect(kinyarwanda.fields.skills).toBe("Itumanaho");
  });

  it("extracts seller fields without consuming unknown message lines", () => {
    const parsed = parseApplicationMessage("I run a small shop.\nProduct or service categories: Clothing\nDelivery or fulfilment method: Local delivery\nUnknown label: Keep this");
    expect(parsed.fields.categories).toBe("Clothing");
    expect(parsed.fields.fulfilment).toBe("Local delivery");
    expect(parsed.message).toContain("I run a small shop.");
    expect(parsed.message).toContain("Unknown label: Keep this");
  });

  it("leaves legacy free-text messages unchanged", () => {
    const message = "I would like to know more about the opportunity.\nPlease contact me.";
    expect(parseApplicationMessage(message)).toEqual({ fields: {}, message });
  });
});
