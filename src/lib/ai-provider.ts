export type GatewayFailure =
  | "not_configured"
  | "gateway_access_denied"
  | "openrouter_access_denied"
  | "gemini_access_denied"
  | "openai_access_denied"
  | "credits"
  | "provider_busy"
  | "provider_timeout"
  | "provider_error"
  | "empty_response";

export type GatewayResult = { ok: true; content: string } | { ok: false; error: GatewayFailure };

const RETRYABLE_FREE_PROVIDER_FAILURES = new Set<GatewayFailure>([
  "empty_response",
  "provider_busy",
  "provider_timeout",
  "provider_error",
]);

function isRetryableFreeProviderFailure(error: GatewayFailure): boolean {
  return RETRYABLE_FREE_PROVIDER_FAILURES.has(error);
}

function enforceContentLength(
  result: GatewayResult,
  minContentLength = 1,
  maxContentLength = Number.POSITIVE_INFINITY,
): GatewayResult {
  if (!result.ok) return result;
  return result.content.length >= minContentLength && result.content.length <= maxContentLength
    ? result
    : { ok: false, error: "empty_response" };
}

/**
 * Try Gemini first, then each distinct configured OpenRouter key.
 * Never invoke Vercel AI Gateway implicitly; it may have separate billing.
 * Supports current and legacy environment-variable names during key rotation.
 * Credentials and prompts are never logged.
 */
export async function generateWithConfiguredProviders(
  input: { systemPrompt: string; userPrompt: string },
  config: {
    geminiApiKey?: string;
    openRouterApiKeys?: Array<string | undefined>;
    aiGatewayApiKey?: string;
    minContentLength?: number;
    maxContentLength?: number;
  },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  let lastResult: GatewayResult = { ok: false, error: "not_configured" };
  const geminiApiKey = config.geminiApiKey?.trim();
  if (geminiApiKey) {
    lastResult = enforceContentLength(
      await generateWithGemini({ ...input, apiKey: geminiApiKey }, fetchImpl),
      config.minContentLength,
      config.maxContentLength,
    );
    if (lastResult.ok) return lastResult;
    console.warn("[AI] Gemini provider fallback", { error: lastResult.error });
  }

  const openRouterKeys = [
    ...new Set(
      (config.openRouterApiKeys ?? [])
        .map((key) => key?.trim())
        .filter((key): key is string => Boolean(key)),
    ),
  ];
  for (const apiKey of openRouterKeys) {
    const result = enforceContentLength(
      await generateWithOpenRouter({ ...input, apiKey }, fetchImpl),
      config.minContentLength,
      config.maxContentLength,
    );
    if (result.ok) return result;
    lastResult = result;
    if (isRetryableFreeProviderFailure(result.error)) {
      // Transient provider failures are retried only on
      // explicitly free models so this fallback cannot introduce paid usage.
      const fallbackModels = [
        "nvidia/nemotron-3-ultra-550b-a55b:free",
        "nvidia/nemotron-3.5-lightning:free",
        "nvidia/nemotron-3.5-super-vl:free",
        "z-ai/glm-5.3:free",
        "liquid/lfm-3-1.7b:free",
      ];
      for (const model of fallbackModels) {
        const fallback = enforceContentLength(
          await generateWithOpenRouter({ ...input, apiKey, model }, fetchImpl),
          config.minContentLength,
          config.maxContentLength,
        );
        if (fallback.ok) return fallback;
        lastResult = fallback;
        if (!isRetryableFreeProviderFailure(fallback.error)) break;
      }
    }
    console.warn("[AI] OpenRouter provider fallback", { error: lastResult.error });
  }

  // Deliberately do not fall back to Vercel AI Gateway. This application is
  // configured to use Gemini and OpenRouter; Gateway may have separate billing
  // and must never be invoked implicitly by a member or admin generation request.
  return lastResult;
}

/**
 * Zero-cost-only generation for scheduled/background work.
 * Never falls back to Gemini, OpenAI, or Vercel AI Gateway because those
 * credentials may incur charges. OpenRouter's free router can still be
 * rate-limited or temporarily unavailable.
 */
export async function generateWithFreeProviders(
  input: { systemPrompt: string; userPrompt: string },
  config: {
    openRouterApiKeys?: Array<string | undefined>;
    minContentLength?: number;
    maxContentLength?: number;
  },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  const keys = [
    ...new Set(
      (config.openRouterApiKeys ?? [])
        .map((key) => key?.trim())
        .filter((key): key is string => Boolean(key)),
    ),
  ];
  if (keys.length === 0) return { ok: false, error: "not_configured" };

  let lastResult: GatewayResult = { ok: false, error: "not_configured" };
  for (const apiKey of keys) {
    lastResult = enforceContentLength(
      await generateWithOpenRouter({ ...input, apiKey }, fetchImpl),
      config.minContentLength,
      config.maxContentLength,
    );
    if (lastResult.ok) return lastResult;
    // Empty or out-of-policy content is treated as a failed attempt so a free
    // model fallback can be tried before the scheduled job records a failure.
    // Retry with documented free-only text models; never route scheduled work to paid models.
    if (isRetryableFreeProviderFailure(lastResult.error)) {
      // Keep every fallback on a verified free text-generation model.
      // The catalog changes; these IDs were checked against OpenRouter's current
      // free-model collection on 2026-12-20.
      const fallbackModels = [
        "nvidia/nemotron-3-ultra-550b-a55b:free",
        "nvidia/nemotron-3.5-lightning:free",
        "nvidia/nemotron-3.5-super-vl:free",
        "z-ai/glm-5.3:free",
        "liquid/lfm-3-1.7b:free",
      ];
      for (const model of fallbackModels) {
        const fallback = enforceContentLength(
          await generateWithOpenRouter({ ...input, apiKey, model }, fetchImpl),
          config.minContentLength,
          config.maxContentLength,
        );
        if (fallback.ok) return fallback;
        lastResult = fallback;
        if (!isRetryableFreeProviderFailure(fallback.error)) break;
      }
    }
    console.warn("[AI] Free OpenRouter provider unavailable", { error: lastResult.error });
  }
  return lastResult;
}

type GatewayFetch = (input: string, init: RequestInit) => Promise<Response>;

function readChatCompletionText(message: { content?: unknown }): string {
  const content = message.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (typeof part === "object" && part !== null && "text" in part) {
          return String((part as { text?: unknown }).text ?? "");
        }
        return "";
      })
      .join(" ")
      .trim();
  }
  return "";
}

export async function generateWithGateway(
  input: { apiKey: string; systemPrompt: string; userPrompt: string },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "not_configured" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetchImpl("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "nvidia/nemotron-3.5-lightning-free",
        temperature: 0.45,
        max_tokens: 1600,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403)
        return { ok: false, error: "gateway_access_denied" };
      if (response.status === 402) return { ok: false, error: "credits" };
      if (response.status === 429) return { ok: false, error: "provider_busy" };
      return { ok: false, error: "provider_error" };
    }

    let payload: { choices?: Array<{ message?: { content?: string | null } }> };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return { ok: false, error: "provider_error" };
    }
    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) return { ok: false, error: "empty_response" };
    return { ok: true, content };
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
    if (errorName === "AbortError") return { ok: false, error: "provider_timeout" };
    return { ok: false, error: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}

/** Direct Gemini text generation provider. */
export async function generateWithGemini(
  input: { apiKey: string; systemPrompt: string; userPrompt: string },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "not_configured" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetchImpl(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: input.userPrompt }] }],
          generationConfig: { temperature: 0.45, maxOutputTokens: 1600 },
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      // Log provider identity and HTTP status only; never log keys, prompts, or response bodies.
      console.warn("[AI][Gemini] provider response rejected", { status: response.status });
      if (response.status === 401 || response.status === 403)
        return { ok: false, error: "gemini_access_denied" };
      if (response.status === 402) return { ok: false, error: "credits" };
      if (response.status === 429) return { ok: false, error: "provider_busy" };
      return { ok: false, error: "provider_error" };
    }

    let payload: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return { ok: false, error: "provider_error" };
    }
    const content = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("\n")
      .trim();
    if (!content) return { ok: false, error: "empty_response" };
    return { ok: true, content };
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
    console.warn("[AI][Gemini] request failed", {
      errorName: typeof errorName === "string" ? errorName : "unknown",
    });
    if (errorName === "AbortError") return { ok: false, error: "provider_timeout" };
    return { ok: false, error: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}

/** OpenRouter's free-model router. Requires a server-side key; free model availability and limits are provider-controlled. */
export async function generateWithOpenRouter(
  input: { apiKey: string; systemPrompt: string; userPrompt: string; model?: string },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "not_configured" };

  const model = input.model ?? "openrouter/free";
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://rwanda-ai-sales-agency.vercel.app",
        "X-Title": "AI World Studio",
      },
      body: JSON.stringify({
        model,
        temperature: 0.45,
        max_tokens: 1600,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Log provider identity and HTTP status only; never log keys, prompts, or response bodies.
      const error =
        response.status === 401 || response.status === 403
          ? "openrouter_access_denied"
          : response.status === 402
            ? "credits"
            : response.status === 429
              ? "provider_busy"
              : "provider_error";
      console.warn("[AI][OpenRouter] generation attempt failed", {
        model,
        status: response.status,
        error,
        elapsedMs: Date.now() - startedAt,
      });
      if (response.status === 401 || response.status === 403)
        return { ok: false, error: "openrouter_access_denied" };
      if (response.status === 402) return { ok: false, error: "credits" };
      if (response.status === 429) return { ok: false, error: "provider_busy" };
      return { ok: false, error: "provider_error" };
    }

    let payload: { choices?: Array<{ finish_reason?: string; message?: { content?: unknown } }> };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      console.warn("[AI][OpenRouter] invalid JSON response", {
        model,
        status: response.status,
        elapsedMs: Date.now() - startedAt,
      });
      return { ok: false, error: "provider_error" };
    }
    const choice = payload.choices?.[0];
    const content = readChatCompletionText(choice?.message ?? {});
    if (!content) {
      console.warn("[AI][OpenRouter] empty generation response", {
        model,
        status: response.status,
        finishReason: choice?.finish_reason ?? "unknown",
        elapsedMs: Date.now() - startedAt,
      });
      return { ok: false, error: "empty_response" };
    }
    console.info("[AI][OpenRouter] generation attempt succeeded", {
      model,
      status: response.status,
      elapsedMs: Date.now() - startedAt,
      outputLength: content.length,
    });
    return { ok: true, content };
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
    console.warn("[AI][OpenRouter] request failed", {
      model,
      errorName: typeof errorName === "string" ? errorName : "unknown",
      error: errorName === "AbortError" ? "provider_timeout" : "provider_error",
      elapsedMs: Date.now() - startedAt,
    });
    if (errorName === "AbortError") return { ok: false, error: "provider_timeout" };
    return { ok: false, error: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}

/** Direct OpenAI API provider. ChatGPT subscriptions and API billing are separate. */
export async function generateWithOpenAI(
  input: { apiKey: string; model: string; systemPrompt: string; userPrompt: string },
  fetchImpl: GatewayFetch = fetch,
): Promise<GatewayResult> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "not_configured" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model.trim() || "gpt-4o-mini",
        temperature: 0.45,
        max_tokens: 1600,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403)
        return { ok: false, error: "openai_access_denied" };
      if (response.status === 402) return { ok: false, error: "credits" };
      if (response.status === 429) return { ok: false, error: "provider_busy" };
      return { ok: false, error: "provider_error" };
    }

    let payload: { choices?: Array<{ message?: { content?: string | null } }> };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return { ok: false, error: "provider_error" };
    }
    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) return { ok: false, error: "empty_response" };
    return { ok: true, content };
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
    if (errorName === "AbortError") return { ok: false, error: "provider_timeout" };
    return { ok: false, error: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}

/** Generate a complete WAV narration using Gemini TTS via the Gemini Developer API. */
export async function generateWithGeminiTTS(
  input: { apiKey: string; text: string; voice: string; style: string },
  fetchImpl: GatewayFetch = fetch,
): Promise<
  { ok: true; audioBase64: string; mimeType: string } | { ok: false; error: GatewayFailure }
> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "not_configured" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetchImpl(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: input.text, speechMetadata: { style: input.style } }],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: input.voice },
              },
            },
          },
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn("[AI][Gemini TTS] provider response rejected", { status: response.status });
      if (response.status === 401 || response.status === 403)
        return { ok: false, error: "gemini_access_denied" };
      if (response.status === 402) return { ok: false, error: "credits" };
      if (response.status === 429) return { ok: false, error: "provider_busy" };
      return { ok: false, error: "provider_error" };
    }

    let payload: {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return { ok: false, error: "provider_error" };
    }

    const audioPart = payload.candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.inlineData?.data === "string" && part.inlineData.data.length > 0,
    );
    if (!audioPart?.inlineData?.data) return { ok: false, error: "empty_response" };
    return {
      ok: true,
      audioBase64: audioPart.inlineData.data,
      mimeType: audioPart.inlineData.mimeType ?? "audio/wav",
    };
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
    if (errorName === "AbortError") return { ok: false, error: "provider_timeout" };
    return { ok: false, error: "provider_error" };
  } finally {
    clearTimeout(timeout);
  }
}

export type ProviderHealth = {
  provider: "Gemini" | "OpenRouter" | "Vercel AI Gateway";
  configured: boolean;
  status: "ready" | "not_configured" | "unauthorized" | "rate_limited" | "unavailable";
};

/**
 * Check configured provider credentials using read-only model-list endpoints.
 * This does not generate content, consume model tokens, or return credentials.
 */
export async function checkConfiguredProviderHealth(
  config: {
    geminiApiKey?: string;
    openRouterApiKeys?: Array<string | undefined>;
    aiGatewayApiKey?: string;
  },
  fetchImpl: GatewayFetch = fetch,
): Promise<ProviderHealth[]> {
  const providers: Array<{
    provider: ProviderHealth["provider"];
    key?: string;
    url: string;
    headers: Record<string, string>;
  }> = [
    {
      provider: "Gemini",
      key: config.geminiApiKey?.trim(),
      url: "https://generativelanguage.googleapis.com/v1beta/models",
      headers: { "x-goog-api-key": config.geminiApiKey?.trim() ?? "" },
    },
    {
      provider: "OpenRouter",
      key: config.openRouterApiKeys?.map((value) => value?.trim()).find(Boolean),
      url: "https://openrouter.ai/api/v1/models",
      headers: {
        Authorization: `Bearer ${config.openRouterApiKeys?.map((value) => value?.trim()).find(Boolean) ?? ""}`,
      },
    },
    {
      provider: "Vercel AI Gateway",
      key: config.aiGatewayApiKey?.trim(),
      url: "https://ai-gateway.vercel.sh/v1/models",
      headers: {
        Authorization: `Bearer ${config.aiGatewayApiKey?.trim() ?? ""}`,
      },
    },
  ];

  return Promise.all(
    providers.map(async ({ provider, key, url, headers }) => {
      if (!key) {
        return { provider, configured: false, status: "not_configured" as const };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8_000);

      try {
        const response = await fetchImpl(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });

        if (response.ok) {
          return { provider, configured: true, status: "ready" as const };
        }
        if (response.status === 401 || response.status === 403) {
          return { provider, configured: true, status: "unauthorized" as const };
        }
        if (response.status === 429) {
          return { provider, configured: true, status: "rate_limited" as const };
        }
        return { provider, configured: true, status: "unavailable" as const };
      } catch {
        return { provider, configured: true, status: "unavailable" as const };
      } finally {
        clearTimeout(timeout);
      }
    }),
  );
}
