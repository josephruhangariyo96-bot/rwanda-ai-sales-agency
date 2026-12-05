import { describe, expect, it, vi } from "vitest";
import { generateWithGateway } from "@/lib/ai-provider";

const INPUT = { apiKey: "server-only-test-key", systemPrompt: "Be accurate.", userPrompt: "Write a short post." };
const successBody = { choices: [{ message: { content: "A polished draft." } }] };

describe("Vercel AI Gateway content generation", () => {
  it("sends the configured server key and returns generated content", async () => {
    const fetcher = vi.fn(async (_url: string, _init: RequestInit) =>
      new Response(JSON.stringify(successBody), { status: 200 }),
    );
    const result = await generateWithGateway(INPUT, fetcher);
    expect(result).toEqual({ ok: true, content: "A polished draft." });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer server-only-test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("openai/gpt-4o-mini");
  });

  it("rejects a missing key without calling the provider", async () => {
    const fetcher = vi.fn(async () => new Response("unexpected", { status: 200 }));
    expect(await generateWithGateway({ ...INPUT, apiKey: " " }, fetcher)).toEqual({ ok: false, error: "not_configured" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([401, 403])("reports HTTP %i as a gateway key or access problem", async (status) => {
    const fetcher = vi.fn(async () => new Response("denied", { status }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "gateway_access_denied" });
  });

  it("reports insufficient provider credits", async () => {
    const fetcher = vi.fn(async () => new Response("payment required", { status: 402 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "credits" });
  });

  it("reports provider rate limits", async () => {
    const fetcher = vi.fn(async () => new Response("rate limited", { status: 429 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "provider_busy" });
  });

  it("reports provider server failures", async () => {
    const fetcher = vi.fn(async () => new Response("unavailable", { status: 503 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "provider_error" });
  });

  it("reports request timeouts distinctly", async () => {
    const fetcher = vi.fn(async () => { throw new DOMException("Aborted", "AbortError"); });
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "provider_timeout" });
  });

  it("rejects an empty provider response", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "  " } }] }), { status: 200 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "empty_response" });
  });

  it("rejects malformed JSON from the provider", async () => {
    const fetcher = vi.fn(async () => new Response("not-json", { status: 200 }));
    expect(await generateWithGateway(INPUT, fetcher)).toEqual({ ok: false, error: "provider_error" });
  });
});
