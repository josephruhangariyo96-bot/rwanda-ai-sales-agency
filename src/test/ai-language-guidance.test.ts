import { describe, expect, it } from "vitest";
import { getAiLanguageGuidance } from "@/lib/ai-language-guidance";

describe("AI language guidance", () => {
  it("provides natural Kinyarwanda writing requirements", () => {
    const guidance = getAiLanguageGuidance("rw");
    expect(guidance).toContain("Kinyarwanda");
    expect(guidance).toContain("ikibonezamvugo");
    expect(guidance).toContain("Ntuhimbe amakuru");
  });

  it("provides native-language instructions for English and French", () => {
    expect(getAiLanguageGuidance("en")).toContain("natural English");
    expect(getAiLanguageGuidance("fr")).toContain("français naturel");
  });
});
