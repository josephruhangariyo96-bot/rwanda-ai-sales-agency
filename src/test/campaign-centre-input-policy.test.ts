import { describe, expect, it } from "vitest";
import {
  buildCampaignBrief,
  validateCampaignDraftInput,
  type CampaignDraftInput,
} from "@/lib/campaign-centre-input-policy";

const validInput: CampaignDraftInput = {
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
    expect(validateCampaignDraftInput({ ...validInput, offer: "x".repeat(501) })).toContain(
      "offer",
    );
    expect(validateCampaignDraftInput({ ...validInput, audience: "buyers\u202E" })).toContain(
      "audience",
    );
  });

  it("allows only known unique channels and requires at least one", () => {
    expect(validateCampaignDraftInput({ ...validInput, channels: [] })).toContain("channels");
    expect(
      validateCampaignDraftInput({ ...validInput, channels: ["Facebook", "Facebook"] }),
    ).toContain("channels");
    expect(validateCampaignDraftInput({ ...validInput, channels: ["Unknown channel"] })).toContain(
      "channels",
    );
  });

  it("allows only supported campaign languages and tones", () => {
    expect(validateCampaignDraftInput({ ...validInput, language: "Kinyarwanda" })).toEqual([]);
    expect(validateCampaignDraftInput({ ...validInput, language: "Invented" })).toContain(
      "language",
    );
    expect(validateCampaignDraftInput({ ...validInput, tone: "Unbounded hype" })).toContain("tone");
  });

  it("normalizes Unicode and enforces prompt length bounds", () => {
    expect(validateCampaignDraftInput({ ...validInput, business: "  Cafe\u0301  " })).toEqual([]);
    expect(buildCampaignBrief(validInput).length).toBeLessThanOrEqual(3000);
  });

  it("rejects malformed payloads without throwing", () => {
    for (const input of [null, undefined, "brief", 42, []]) {
      expect(() => validateCampaignDraftInput(input as never)).not.toThrow();
      expect(validateCampaignDraftInput(input as never)).toEqual(["input"]);
    }
    expect(() => buildCampaignBrief(null as never)).toThrow("Invalid campaign brief");
  });
});
