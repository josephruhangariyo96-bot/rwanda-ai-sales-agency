import { describe, expect, it, vi } from "vitest";
import {
  generateWithGateway,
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
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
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
});

describe("Gemini text-to-speech generation", () => {
  it("sends the Gemini 3.8 TTS request and returns WAV audio data", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(
          JSON.stringify({
            steps: [
              {
                type: "model_output",
                content: [{ type: "audio", data: "d2F2LWRhdGE=" }],
              },
            ],
          }),
          { status: 200 },
        ),
    );

    const result = await generateWithGeminiTTS(
      {
        apiKey: "server-only-test-key",
        text: "Hello there.",
        voice: "Kore",
        style: "Warm and clear.",
      },
      fetcher,
    );

    expect(result).toEqual({ ok: true, audioBase64: "d2F2LWRhdGE=" });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("server-only-test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("gemini-3.8-flash-lite-tts");
    expect(body.input[0].content[0]).toEqual({
      type: "text",
      text: "Hello there.",
      annotations: [{ type: "speech_metadata", style: "Warm and clear." }],
    });
    expect(body.response_format).toEqual({ type: "audio" });
    expect(body.generation_config).toEqual({ speech_config: [{ voice: "Kore" }] });
  });

  it("rejects a missing API key without calling the provider", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    const result = await generateWithGeminiTTS(
      { apiKey: " ", text: "Hello there.", voice: "Kore", style: "Warm and clear." },
      fetcher,
    );
    expect(result).toEqual({ ok: false, error: "not_configured" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("maps provider rate limits to a retryable error", async () => {
    const fetcher = vi.fn(async () => new Response("busy", { status: 429 }));
    const result = await generateWithGeminiTTS(
      {
        apiKey: "server-only-test-key",
        text: "Hello there.",
        voice: "Kore",
        style: "Warm and clear.",
      },
      fetcher,
    );
    expect(result).toEqual({ ok: false, error: "provider_busy" });
  });

  it("supports the top-level output_audio response shape", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ output_audio: { data: "UklGRg==", mime_type: "audio/wav" } }),
          { status: 200 },
        ),
    );

    const result = await generateWithGeminiTTS(
      {
        apiKey: "server-only-test-key",
        text: "A short narration.",
        voice: "Kore",
        style: "Clear and warm.",
      },
      fetcher,
    );

    expect(result).toEqual({ ok: true, audioBase64: "UklGRg==" });
  });

  it("rejects a successful TTS response that contains no audio payload", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ steps: [] }), { status: 200 }));
    const result = await generateWithGeminiTTS(
      {
        apiKey: "server-only-test-key",
        text: "A short narration.",
        voice: "Kore",
        style: "Clear and warm.",
      },
      fetcher,
    );

    expect(result).toEqual({ ok: false, error: "empty_response" });
  });

});
