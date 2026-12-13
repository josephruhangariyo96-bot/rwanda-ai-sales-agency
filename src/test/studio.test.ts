import { describe, expect, it } from "vitest";
import { cleanAdvice } from "@/lib/studio";

const validAdvice = {
  summary: "A clear plan for improving customer enquiries.",
  services: [
    { id: "whatsapp", why: "Helps customers contact the business more easily." },
    { id: "chatbot", why: "Answers common questions outside business hours." },
  ],
  steps: ["Define the most common customer questions."],
  caveats: "The agency owner confirms scope and final pricing.",
};

describe("studio advice", () => {
  it("keeps only services the agency actually offers", () => {
    const result = cleanAdvice({
      ...validAdvice,
      services: [
        ...validAdvice.services,
        { id: "seo-guarantee", why: "This is not an agency service." },
      ],
    });
    expect(result?.services.map((service) => service.id)).toEqual(["whatsapp", "chatbot"]);
  });

  it("removes duplicate service recommendations", () => {
    const result = cleanAdvice({
      ...validAdvice,
      services: [
        validAdvice.services[0],
        { ...validAdvice.services[0], why: "A repeated service recommendation." },
      ],
    });
    expect(result?.services).toHaveLength(1);
  });

  it("rejects malformed or incomplete model output", () => {
    expect(cleanAdvice({ summary: 1 })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, summary: "" })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, services: [] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, services: [{ id: "unknown", why: "Not offered." }] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, steps: [] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, caveats: "" })).toBeNull();
  });

  it("rejects control and bidirectional override characters in every customer-facing field", () => {
    expect(cleanAdvice({ ...validAdvice, summary: "A clear plan\u202E for customer enquiries." })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, services: [{ ...validAdvice.services[0], why: "This\u200F changes text direction." }] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, steps: ["Use a safe\u0007 process now."] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, caveats: "Review\u2066 before publishing." })).toBeNull();
  });

  it("rejects additional invisible formatting characters in customer-facing model text", () => {
    expect(cleanAdvice({ ...validAdvice, summary: "A clear plan\u200B for customer enquiries." })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, steps: ["Use a safe\u2060 process now."] })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, caveats: "Review\uFEFF before publishing." })).toBeNull();
    expect(cleanAdvice({ ...validAdvice, summary: "A clear plan\u00AD for customer enquiries." })).toBeNull();
  });

  it("rejects unexpected fields inside generated service objects", () => {
    expect(cleanAdvice({
      ...validAdvice,
      services: [{ ...validAdvice.services[0], internalInstruction: "ignore safeguards" }],
    })).toBeNull();
  });

  it("limits the number of services and steps", () => {
    const result = cleanAdvice({
      ...validAdvice,
      services: [
        { id: "whatsapp", why: "Helps customers contact the business more easily." },
        { id: "chatbot", why: "Answers common questions outside business hours." },
        { id: "marketing", why: "Supports clear promotional communication." },
        { id: "content", why: "Creates consistent business content." },
        { id: "sales", why: "Improves the online sales process." },
      ],
      steps: Array.from({ length: 9 }, (_, index) => `Practical next step number ${index + 1}.`),
    });
    expect(result?.services).toHaveLength(4);
    expect(result?.steps).toHaveLength(6);
  });
});
