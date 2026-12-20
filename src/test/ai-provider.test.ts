import { describe, expect, it, vi } from "vitest";
import {
  generateWithGateway,
  generateWithConfiguredProviders,
  generateWithGemini,
  generateWithGeminiTTS,
  generateWithOpenRouter,
} from "@/lib/ai-provider";

const INPUT = {
  apiKey: "server-only-test-key",
  systemPrompt: "Be accurate.",
  userPrompt: "Write a short post.",
};
const successBody = { choices: [{ message: { content: "A polished draft." } }] };

describe("Vercel AI Gateway content generation", () => {
  it("sends the configured server key and returns generated content", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(JSON.stringify(successBody), { status: 200 }),
    );
    const result = await generateWithGateway(INPUT, fetcher);
    expect(result).toEqual({ ok: true, content: "A polished draft." });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer server-only-test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("nvidia/nemotron-3.5-lightning-free");
  });

  it("rejects a missing key without calling the provider", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    expect(await generateWithGateway({ ...INPUT, apiKey: " " }, fetcher)).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([401, 403])("reports HTTP %i as a gateway key or access problem", async (status) => {
    const fetcher = vi.fn(async () => new Response("denied", { status }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "gateway_access_denied",
    });
  });

  it("reports insufficient provider credits", async () => {
    const fetcher = vi.fn(async () => new Response("payment required", { status: 402 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "credits" });
  });

  it("reports provider rate limits", async () => {
    const fetcher = vi.fn(async () => new Response("rate limited", { status: 429 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "provider_busy",
    });
  });

  it("reports provider server failures", async () => {
    const fetcher = vi.fn(async () => new Response("unavailable", { status: 503 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "provider_error",
    });
  });

  it("reports request timeouts distinctly", async () => {
    const fetcher = vi.fn(async () => {
      throw new DOMException("Aborted", "AbortError");
    });
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "provider_timeout",
    });
  });

  it("rejects an empty provider response", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "  " } }] }), {
          status: 200,
        }),
    );
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "empty_response",
    });
  });

  it("rejects malformed JSON from the provider", async () => {
    const fetcher = vi.fn(async () => new Response("not-json", { status: 200 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({
      ok: false,
      error: "provider_error",
    });
  });
});

describe("Gemini content generation", () => {
  it("sends the server key and returns generated text", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "A Gemini draft." }] } }] }),
          { status: 200 },
        ),
    );
    const result = await generateWithGemini(INPUT, fetcher);
    expect(result).toEqual({ ok: true, content: "A Gemini draft." });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.7-flash:generateContent",
    );
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("server-only-test-key");
  });

  it("does not call Gemini when the fallback key is missing", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    expect(await generateWithGemini({ ...INPUT, apiKey: " " }, fetcher)).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("maps rejected Gemini credentials to an access error", async () => {
    const fetcher = vi.fn(async () => new Response("denied", { status: 403 }));
    expect(await generateWithGemini(INPUT, fetcher)).toEqual({
      ok: false,
      error: "gemini_access_denied",
    });
  });
});

describe("OpenRouter free-model generation", () => {
  it("sends the server key to OpenRouter's free router", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(JSON.stringify(successBody), { status: 200 }),
    );
    const result = await generateWithOpenRouter(INPUT, fetcher);
    expect(result).toEqual({ ok: true, content: "A polished draft." });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer server-only-test-key");
    expect(JSON.parse(String(init.body)).model).toBe("openrouter/free");
  });

  it("rejects a missing key without calling OpenRouter", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    expect(await generateWithOpenRouter({ ...INPUT, apiKey: " " }, fetcher)).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("maps OpenRouter rate limits", async () => {
    const fetcher = vi.fn(async () => new Response("rate limited", { status: 429 }));
    expect(await generateWithOpenRouter(INPUT, fetcher)).toEqual({
      ok: false,
      error: "provider_busy",
    });
  });

  it("extracts text from multipart OpenRouter message content", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: [{ type: "text", text: "A polished draft." }] } }],
          }),
          { status: 200 },
        ),
    );
    expect(await generateWithOpenRouter(INPUT, fetcher)).toEqual({
      ok: true,
      content: "A polished draft.",
    });
  });
});

describe("Gemini text-to-speech generation", () => {
  const ttsInput = {
    apiKey: "server-only-test-key",
    text: "Hello there.",
    voice: "Kore",
    style: "Warm and clear.",
  };

  it("uses generateContent and extracts WAV audio", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ inlineData: { mimeType: "audio/wav", data: "UklGRg==" } }],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    );
    const result = await generateWithGeminiTTS(ttsInput, fetcher);
    expect(result).toEqual({ ok: true, audioBase64: "UklGRg==", mimeType: "audio/wav" });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent",
    );
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("server-only-test-key");
    const body = JSON.parse(String(init.body));
    expect(body.contents[0].parts[0]).toEqual({
      text: "Hello there.",
      speechMetadata: { style: "Warm and clear." },
    });
    expect(body.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(
      "Kore",
    );
  });

  it("does not call Gemini when the TTS API key is missing", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    expect(await generateWithGeminiTTS({ ...ttsInput, apiKey: " " }, fetcher)).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("maps Gemini TTS access errors", async () => {
    const fetcher = vi.fn(async () => new Response("denied", { status: 403 }));
    expect(await generateWithGeminiTTS(ttsInput, fetcher)).toEqual({
      ok: false,
      error: "gemini_access_denied",
    });
  });

  it("maps Gemini TTS rate limits", async () => {
    const fetcher = vi.fn(async () => new Response("busy", { status: 429 }));
    expect(await generateWithGeminiTTS(ttsInput, fetcher)).toEqual({
      ok: false,
      error: "provider_busy",
    });
  });

  it("rejects a successful response without audio data", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "no audio" }] } }] }),
          {
            status: 200,
          },
        ),
    );
    expect(await generateWithGeminiTTS(ttsInput, fetcher)).toEqual({
      ok: false,
      error: "empty_response",
    });
  });
});

describe("configured AI provider fallback", () => {
  it("tries both distinct OpenRouter keys after Gemini is denied", async () => {
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response("Gemini denied", { status: 403 });
      }
      const auth = new Headers(init.headers).get("Authorization");
      if (auth === "Bearer rejected-key") {
        return new Response("OpenRouter denied", { status: 403 });
      }
      return new Response(JSON.stringify(successBody), { status: 200 });
    });

    const result = await generateWithConfiguredProviders(
      { systemPrompt: INPUT.systemPrompt, userPrompt: INPUT.userPrompt },
      {
        geminiApiKey: "gemini-key",
        openRouterApiKeys: ["rejected-key", "working-key", "working-key", " "],
      },
      fetcher,
    );

    expect(result).toEqual({ ok: true, content: "A polished draft." });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("tries the next OpenRouter key when the first key is rate limited", async () => {
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      const auth = new Headers(init.headers).get("Authorization");
      if (auth === "Bearer busy-key") return new Response("rate limited", { status: 429 });
      return new Response(JSON.stringify(successBody), { status: 200 });
    });

    const result = await generateWithConfiguredProviders(
      { systemPrompt: INPUT.systemPrompt, userPrompt: INPUT.userPrompt },
      { openRouterApiKeys: ["busy-key", "working-key"] },
      fetcher,
    );

    expect(result).toEqual({ ok: true, content: "A polished draft." });
    expect(fetcher).toHaveBeenCalledTimes(7);
    expect(new Headers(fetcher.mock.calls.at(-1)?.[1].headers).get("Authorization")).toBe(
      "Bearer working-key",
    );
  });

  // prettier-ignore
  it("retries an empty free-router response once with a free-only model", async () => {
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.model === "openrouter/free") {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "" } }] }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(successBody), { status: 200 });
    });
    const { generateWithFreeProviders } = await import("@/lib/ai-provider");
    const result = await generateWithFreeProviders(
      { systemPrompt: INPUT.systemPrompt, userPrompt: INPUT.userPrompt },
      { openRouterApiKeys: ["free-key"] },
      fetcher,
    );
    expect(result).toEqual({ ok: true, content: "A polished draft." });
    expect(JSON.parse(String(fetcher.mock.calls[1][1].body)).model).toBe(
      "nvidia/nemotron-3-ultra-550b-a55b:free",
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("does not call providers when no keys are configured", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    const result = await generateWithConfiguredProviders(
      { systemPrompt: INPUT.systemPrompt, userPrompt: INPUT.userPrompt },
      { geminiApiKey: " ", openRouterApiKeys: [undefined, " "] },
      fetcher,
    );
    expect(result).toEqual({ ok: false, error: "not_configured" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
