import { describe, expect, it } from "vitest";
import { generateWithGemini } from "./ai-provider";

describe("Gemini model configuration", () => {
  it("calls the currently documented Gemini 3.7 Flash GenerateContent model", async () => {
    const fetchImpl = async (url: string, init: RequestInit) => {
      expect(url).toBe(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.7-flash:generateContent",
      );
      expect(init.method).toBe("POST");
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "AI generation works" }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    await expect(
      generateWithGemini(
        { apiKey: "test-key", systemPrompt: "Be helpful.", userPrompt: "Write a sentence." },
        fetchImpl,
      ),
    ).resolves.toEqual({ ok: true, content: "AI generation works" });
  });
});
