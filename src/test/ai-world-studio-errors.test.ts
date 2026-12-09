import { describe, expect, it } from "vitest";

import { getStudioProviderErrorMessage } from "@/lib/ai-world-studio-errors";

describe("AI World Studio provider error messages", () => {
  it.each(["en", "fr", "rw"] as const)("provides a message for every known provider error in %s", (lang) => {
    for (const code of [
      "not_configured",
      "openrouter_access_denied",
      "gemini_access_denied",
      "openai_access_denied",
      "gateway_access_denied",
      "rate_limited",
      "credits",
      "provider_busy",
    ]) {
      expect(getStudioProviderErrorMessage(lang, code).trim().length).toBeGreaterThan(20);
    }
  });

  it("returns genuinely localized messages for a shared provider error", () => {
    const english = getStudioProviderErrorMessage("en", "rate_limited");
    const french = getStudioProviderErrorMessage("fr", "rate_limited");
    const kinyarwanda = getStudioProviderErrorMessage("rw", "rate_limited");

    expect(new Set([english, french, kinyarwanda]).size).toBe(3);
    expect(french).toContain("Limite");
    expect(kinyarwanda).toContain("Tegereza");
  });

  it("uses a localized fallback for unknown provider errors", () => {
    expect(getStudioProviderErrorMessage("rw", "unknown")).toContain("AI");
    expect(getStudioProviderErrorMessage("fr", "unknown")).toContain("génération");
    expect(getStudioProviderErrorMessage("en", "unknown")).toContain("AI generation");
  });
});
