import { describe, expect, it } from "vitest";
import { getStudioProviderErrorMessage } from "@/lib/ai-world-studio-errors";

describe("AI World Studio provider error messages", () => {
  it.each(["en", "fr", "rw"] as const)("localizes known provider errors for %s", (lang) => {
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
      expect(getStudioProviderErrorMessage(lang, code).length).toBeGreaterThan(20);
    }
  });

  it("uses a localized fallback for unknown provider errors", () => {
    expect(getStudioProviderErrorMessage("rw", "unknown")).toContain("AI");
    expect(getStudioProviderErrorMessage("fr", "unknown")).toContain("génération");
    expect(getStudioProviderErrorMessage("en", "unknown")).toContain("AI generation");
  });
});
