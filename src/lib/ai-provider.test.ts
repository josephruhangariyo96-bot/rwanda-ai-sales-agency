import { afterEach, describe, expect, it, vi } from "vitest";
import { generateWithConfiguredProviders, generateWithFreeProviders } from "./ai-provider";

const input = {
  systemPrompt: "Write clear and factual copy.",
  userPrompt: "Describe a small business service.",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("generateWithConfiguredProviders", () => {
  it("returns not_configured without calling a provider when no keys are supplied", async () => {
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => new Response());

    const result = await generateWithConfiguredProviders(input, {}, fetchImpl);

    expect(result).toEqual({ ok: false, error: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("uses Gemini first and returns its content without calling OpenRouter", async () => {
    const fetchImpl = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "  Gemini result  " }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );

    const result = await generateWithConfiguredProviders(
      input,
      { geminiApiKey: " gemini-key ", openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Gemini result" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain("generativelanguage.googleapis.com");
    expect(new Headers(fetchImpl.mock.calls[0]?.[1].headers).get("x-goog-api-key")).toBe(
      "gemini-key",
    );
  });

  it("rejects too-short Gemini content and falls back to OpenRouter", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "Too short" }] } }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "A complete OpenRouter fallback result." } }],
          }),
          { status: 200 },
        ),
      );

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await generateWithConfiguredProviders(
      input,
      {
        geminiApiKey: "gemini-key",
        openRouterApiKeys: ["router-key"],
        minContentLength: 30,
        maxContentLength: 1200,
      },
      fetchImpl,
    );

    expect(result).toEqual({
      ok: true,
      content: "A complete OpenRouter fallback result.",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain("generativelanguage.googleapis.com");
    expect(fetchImpl.mock.calls[1]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(warn).toHaveBeenCalledWith("[AI] Gemini provider fallback", {
      error: "empty_response",
    });
  });

  it("rejects oversized Gemini content and falls back to OpenRouter", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "x".repeat(80) }] } }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "OpenRouter bounded fallback" } }] }),
          { status: 200 },
        ),
      );

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await generateWithConfiguredProviders(
      input,
      {
        geminiApiKey: "gemini-key",
        openRouterApiKeys: ["router-key"],
        minContentLength: 10,
        maxContentLength: 40,
      },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "OpenRouter bounded fallback" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain("generativelanguage.googleapis.com");
    expect(fetchImpl.mock.calls[1]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(warn).toHaveBeenCalledWith("[AI] Gemini provider fallback", {
      error: "empty_response",
    });
  });

  it("falls back from Gemini to each distinct OpenRouter key until one succeeds", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("denied", { status: 403 }))
      .mockResolvedValueOnce(new Response("invalid key", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "  OpenRouter result  " } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await generateWithConfiguredProviders(
      input,
      {
        geminiApiKey: "gemini-key",
        openRouterApiKeys: [" first-router-key ", "first-router-key", "second-router-key"],
      },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "OpenRouter result" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain("generativelanguage.googleapis.com");
    expect(fetchImpl.mock.calls[1]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(fetchImpl.mock.calls[2]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(new Headers(fetchImpl.mock.calls[1]?.[1].headers).get("authorization")).toBe(
      "Bearer first-router-key",
    );
    expect(new Headers(fetchImpl.mock.calls[2]?.[1].headers).get("authorization")).toBe(
      "Bearer second-router-key",
    );
    expect(warn).toHaveBeenCalled();
  });

  it("falls back to OpenRouter when the Gemini network request throws", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockRejectedValueOnce(new TypeError("network unavailable"))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "OpenRouter recovery" } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await generateWithConfiguredProviders(
      input,
      { geminiApiKey: "gemini-key", openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "OpenRouter recovery" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain("generativelanguage.googleapis.com");
    expect(fetchImpl.mock.calls[1]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(warn).toHaveBeenCalledWith("[AI] Gemini provider fallback", {
      error: "provider_error",
    });
  });

  it("falls back to free models after configured empty response", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Free fallback result" } }] }),
          { status: 200 },
        ),
      );

    const result = await generateWithConfiguredProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Free fallback result" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const models = fetchImpl.mock.calls
      .map((call) => JSON.parse(String(call[1].body)).model)
      .filter((model): model is string => typeof model === "string");
    expect(models).toEqual([
      "openrouter/free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-lightning:free",
    ]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });

  it("retries a free model when a scheduled summary is shorter than its minimum", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "Too short" } }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: "A sufficiently detailed and useful summary for this asset.",
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"], minContentLength: 30, maxContentLength: 1200 },
      fetchImpl,
    );

    expect(result).toEqual({
      ok: true,
      content: "A sufficiently detailed and useful summary for this asset.",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const models = fetchImpl.mock.calls
      .map((call) => JSON.parse(String(call[1].body)).model)
      .filter((model): model is string => typeof model === "string");
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
  });

  it("does not treat an AI Gateway-only key as an active generation provider", async () => {
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => new Response());

    const result = await generateWithConfiguredProviders(
      input,
      { aiGatewayApiKey: "gateway-key" },
      fetchImpl,
    );

    expect(result).toEqual({ ok: false, error: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does not invoke Vercel AI Gateway as an implicit fallback", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("Gemini denied", { status: 403 }))
      .mockResolvedValueOnce(new Response("OpenRouter denied", { status: 403 }));

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await generateWithConfiguredProviders(
      input,
      {
        geminiApiKey: "gemini-key",
        openRouterApiKeys: ["router-key"],
        aiGatewayApiKey: "gateway-key",
      },
      fetchImpl,
    );

    expect(result).toEqual({ ok: false, error: "openrouter_access_denied" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls.map((call) => call[0])).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      "https://openrouter.ai/api/v1/chat/completions",
    ]);
    expect(warn).toHaveBeenCalled();
  });

  it("rejects short configured OpenRouter content and tries a free fallback", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "Too short" } }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "A complete configured-provider fallback result." } }],
          }),
          { status: 200 },
        ),
      );

    const result = await generateWithConfiguredProviders(
      input,
      { openRouterApiKeys: ["router-key"], minContentLength: 30, maxContentLength: 1200 },
      fetchImpl,
    );

    expect(result).toEqual({
      ok: true,
      content: "A complete configured-provider fallback result.",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
  });

  it("returns the last provider failure when every configured provider fails", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(new Response("credits required", { status: 402 }));

    const result = await generateWithConfiguredProviders(
      input,
      { geminiApiKey: "gemini-key", openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: false, error: "credits" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("tries free model fallbacks when the OpenRouter free router is busy", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered while router busy" } }] }),
          { status: 200 },
        ),
      );

    const result = await generateWithConfiguredProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered while router busy" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });

  it("never logs provider credentials or customer prompt content on failures", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("private Gemini response body", { status: 403 }))
      .mockResolvedValueOnce(new Response("private OpenRouter response body", { status: 401 }));

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const secrets = ["gemini-secret-value", "openrouter-secret-value"];
    const privatePrompt = "customer-private-enquiry-9f3a";

    const result = await generateWithConfiguredProviders(
      { systemPrompt: "private-system-instruction", userPrompt: privatePrompt },
      { geminiApiKey: secrets[0], openRouterApiKeys: [secrets[1]] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: false, error: "openrouter_access_denied" });
    const logged = JSON.stringify(warn.mock.calls);
    for (const secret of secrets) expect(logged).not.toContain(secret);
    expect(logged).not.toContain(privatePrompt);
    expect(logged).not.toContain("private-system-instruction");
    expect(logged).not.toContain("private Gemini response body");
    expect(logged).not.toContain("private OpenRouter response body");
  });

  it("returns timeout when Gemini fails and no fallback is configured", async () => {
    const timeout = Object.assign(new Error("private timeout details"), { name: "AbortError" });
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => {
      throw timeout;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await generateWithConfiguredProviders(
      input,
      { geminiApiKey: "gemini-key" },
      fetchImpl,
    );

    expect(result).toEqual({ ok: false, error: "provider_timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private timeout details");
  });

  it("falls back to a free model when the final OpenRouter key times out", async () => {
    const timeout = Object.assign(new Error("private timeout details"), { name: "AbortError" });
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("denied", { status: 403 }))
      .mockRejectedValueOnce(timeout)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered after timeout" } }] }),
          { status: 200 },
        ),
      );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await generateWithConfiguredProviders(
      input,
      { geminiApiKey: "gemini-key", openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered after timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const models = fetchImpl.mock.calls
      .map((call) => JSON.parse(String(call[1].body)).model)
      .filter((model): model is string => typeof model === "string");
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain("private timeout details");
    expect(logged).not.toContain("router-key");
  });
});

describe("generateWithFreeProviders", () => {
  it("tries verified free text models when the free router returns empty content", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered free response" } }] }),
          { status: 200 },
        ),
      );

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered free response" });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual([
      "openrouter/free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-lightning:free",
      "nvidia/nemotron-3.5-super-vl:free",
    ]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });

  it("rejects too-short free fallback content and continues to the next free model", async () => {
    const jsonResponse = (content: string) =>
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(jsonResponse(""))
      .mockResolvedValueOnce(jsonResponse("tiny"))
      .mockResolvedValueOnce(jsonResponse("A sufficiently complete response."));

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"], minContentLength: 12, maxContentLength: 100 },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "A sufficiently complete response." });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual([
      "openrouter/free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-lightning:free",
    ]);
  });

  it("tries the next free model after a transient provider HTTP error", async () => {
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("upstream unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered after provider error" } }] }),
          { status: 200 },
        ),
      );

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered after provider error" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });

  it("tries the next free model after a provider timeout", async () => {
    const timeout = Object.assign(new Error("provider timed out"), { name: "AbortError" });
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockRejectedValueOnce(timeout)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered after timeout" } }] }),
          { status: 200 },
        ),
      );

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered after timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual(["openrouter/free", "nvidia/nemotron-3-ultra-550b-a55b:free"]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });

  it("continues through the expanded free catalog after earlier models return empty content", async () => {
    const empty = () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 });
    const fetchImpl = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(empty())
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "Recovered from expanded free catalog" } }],
          }),
          { status: 200 },
        ),
      );

    const result = await generateWithFreeProviders(
      input,
      { openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, content: "Recovered from expanded free catalog" });
    const models = fetchImpl.mock.calls.map((call) => JSON.parse(String(call[1].body)).model);
    expect(models).toEqual([
      "openrouter/free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-lightning:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "z-ai/glm-5.3:free",
      "liquid/lfm-3-1.7b:free",
    ]);
    expect(models.every((model) => model === "openrouter/free" || model.endsWith(":free"))).toBe(
      true,
    );
  });
});
