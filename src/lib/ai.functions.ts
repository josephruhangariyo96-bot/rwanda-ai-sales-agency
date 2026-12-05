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
    const geminiKey = process.env["GEMINI_API_KEY"];
    const gatewayKey = process.env["AI_GATEWAY_API_KEY"] ?? process.env["ai_gateway_api_key"];
    if (!geminiKey && !gatewayKey) return { ok: false as const, error: "not_configured" as const };

    const now = Date.now();
    const calls = (recentCalls.get(context.userId) ?? []).filter((time) => now - time < 60_000);
    if (calls.length >= 5) return { ok: false as const, error: "rate_limited" as const };
    calls.push(now);
    recentCalls.set(context.userId, calls);

    const systemPrompt = "You are a careful marketing copywriter. Produce useful, original content. Do not invent customer testimonials, certifications, statistics, guarantees, prices, or product facts. If details are missing, use clearly marked placeholders. Return only the requested draft.";
    const userPrompt = `Create a ${data.kind}. Language: ${data.language}. Tone: ${data.tone}. Target audience: ${data.audience}. Business brief: ${data.brief}. Make it ready to edit and publish, with a clear call to action where appropriate.`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      let response: Response;
      let content: string | undefined;

      if (geminiKey) {
        response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 900 },
          }),
          signal: controller.signal,
        });
        if (response.ok) {
          const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
          content = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
        }
      } else {
        response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${gatewayKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-4o-mini",
            temperature: 0.7,
            max_tokens: 900,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
          signal: controller.signal,
        });
        if (response.ok) {
          const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
          content = payload.choices?.[0]?.message?.content?.trim();
        }
      }

      if (!response.ok) {
        console.error("AI provider content request failed", response.status);
        if (response.status === 401 || response.status === 403) return { ok: false as const, error: "not_configured" as const };
        if (response.status === 402) return { ok: false as const, error: "credits" as const };
        if (response.status === 429) return { ok: false as const, error: "provider_busy" as const };
        return { ok: false as const, error: "provider_error" as const };
      }
      if (!content) return { ok: false as const, error: "empty_response" as const };
      return { ok: true as const, content };
    } catch (error) {
      console.error("AI provider content request error", error);
      return { ok: false as const, error: "provider_error" as const };
    } finally {
      clearTimeout(timeout);
    }
  });
