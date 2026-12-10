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
