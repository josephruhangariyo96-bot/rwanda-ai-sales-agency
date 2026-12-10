import { describe, expect, it } from "vitest";
import { buildCampaignBrief, validateCampaignDraftInput } from "@/lib/campaign-centre-input-policy";

const validInput = {
  business: "Rwanda AI Agency",
  offer: "AI-assisted customer support setup",
  audience: "Small and growing businesses",
  market: "Rwanda and international",
  language: "English",
  tone: "Friendly and persuasive",
  channels: ["Facebook", "WhatsApp Business"],
  details: "Only use the verified service details supplied here.",
};

describe("campaign centre input policy", () => {
  it("accepts a bounded campaign brief and builds a factual prompt", () => {
    expect(validateCampaignDraftInput(validInput)).toEqual([]);
    expect(buildCampaignBrief(validInput)).toContain("Never invent prices");
    expect(buildCampaignBrief(validInput)).toContain("WhatsApp Business");
    expect(buildCampaignBrief(validInput)).toContain("Campaign language: English");
    expect(buildCampaignBrief(validInput)).toContain("Campaign tone: Friendly and persuasive");
  });

  it("rejects missing, oversized and hidden-control input", () => {
    expect(validateCampaignDraftInput({ ...validInput, business: " " })).toContain("business");
    expect(validateCampaignDraftInput({ ...validInput, offer: "x".repeat(501) })).toContain("offer");
    expect(validateCampaignDraftInput({ ...validInput, audience: "buyers\u202E" })).toContain("audience");
  });

  it("allows only known unique channels and requires at least one", () => {
    expect(validateCampaignDraftInput({ ...validInput, channels: [] })).toContain("channels");
    expect(validateCampaignDraftInput({ ...validInput, channels: ["Facebook", "Facebook"] })).toContain("channels");
    expect(validateCampaignDraftInput({ ...validInput, channels: ["Unknown channel"] })).toContain("channels");
  });

  it("normalizes Unicode and enforces prompt length bounds", () => {
    expect(validateCampaignDraftInput({ ...validInput, business: "  Cafe\u0301  " })).toEqual([]);
    expect(buildCampaignBrief(validInput).length).toBeLessThanOrEqual(3000);
  });
});


describe("campaign centre runtime input guards", () => {
  it("rejects null, primitive and array payloads without throwing", () => {
    for (const input of [null, undefined, "brief", 42, []]) {
      expect(() => validateCampaignDraftInput(input as never)).not.toThrow();
      expect(validateCampaignDraftInput(input as never)).toEqual(["input"]);
    }
  });

  it("rejects non-string fields and malformed channel collections", () => {
    expect(validateCampaignDraftInput({ ...validInput, business: 42 as never })).toContain("business");
    expect(validateCampaignDraftInput({ ...validInput, channels: "Facebook" as never })).toContain("channels");
    expect(validateCampaignDraftInput({ ...validInput, channels: [null] as never })).toContain("channels");
  });

  it.each(["\u0085", "\u061C", "\u200B", "\u2060", "\uFEFF"])(
    "rejects invisible or control character %s",
    (control) => {
      expect(validateCampaignDraftInput({ ...validInput, details: `Verified${control} detail` })).toContain("details");
    },
  );

  it("throws a controlled validation error instead of crashing on malformed brief data", () => {
    expect(() => buildCampaignBrief(null as never)).toThrow("Invalid campaign brief");
    expect(() => buildCampaignBrief({ ...validInput, channels: null as never })).toThrow("Invalid campaign brief");
  });
});
