import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const inputSchema = z.object({
  kind: z.enum(["Social media post", "Product description", "Advertisement", "Video script", "Customer email", "Image generation prompt", "Translation", "Seven-day content plan"]),
  brief: z.string().trim().min(3).max(3000),
  audience: z.string().trim().max(300).default("general customers"),
  tone: z.string().trim().max(80),
  language: z.enum(["English", "French", "Kinyarwanda"]),
});

const recentCalls = new Map<string, number[]>();

export const generateStudioContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => inputSchema.parse(value))
  .handler(async ({ context, data }) => {
    const apiKey = process.env["AI_GATEWAY_API_KEY"] ?? process.env["ai_gateway_api_key"];
    if (!apiKey) return { ok: false as const, error: "not_configured" as const };

    const now = Date.now();
    const calls = (recentCalls.get(context.userId) ?? []).filter((time) => now - time < 60_000);
    if (calls.length >= 5) return { ok: false as const, error: "rate_limited" as const };
    calls.push(now);
    recentCalls.set(context.userId, calls);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          temperature: 0.7,
          max_tokens: 900,
          messages: [
            {
              role: "system",
              content: "You are a careful marketing copywriter. Produce useful, original content. Do not invent customer testimonials, certifications, statistics, guarantees, prices, or product facts. If details are missing, use clearly marked placeholders. Return only the requested draft.",
            },
            {
              role: "user",
              content: `Create a ${data.kind}. Language: ${data.language}. Tone: ${data.tone}. Target audience: ${data.audience}. Business brief: ${data.brief}. Make it ready to edit and publish, with a clear call to action where appropriate.`,
            },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        console.error("AI Gateway content request failed", response.status);
        if (response.status === 401) return { ok: false as const, error: "not_configured" as const };
        if (response.status === 403) return { ok: false as const, error: "gateway_access_denied" as const };
        if (response.status === 402) return { ok: false as const, error: "credits" as const };
        return { ok: false as const, error: response.status === 429 ? "provider_busy" as const : "provider_error" as const };
      }
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content?.trim();
      if (!content) return { ok: false as const, error: "empty_response" as const };
      return { ok: true as const, content };
    } catch (error) {
      console.error("AI Gateway content request error", error);
      return { ok: false as const, error: "provider_error" as const };
    } finally {
      clearTimeout(timeout);
    }
  });
