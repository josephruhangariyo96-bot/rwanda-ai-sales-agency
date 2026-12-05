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

    const languageRules: Record<string, string> = {
      English: "Write natural, correct, fluent English. Check spelling, grammar, punctuation and sentence flow.",
      French: "Écrivez en français naturel, correct et fluide. Vérifiez l’orthographe, la grammaire, la ponctuation et la formulation.",
      Kinyarwanda: "Andika mu Kinyarwanda cy'umwimerere, cyumvikana kandi cyubahiriza ikibonezamvugo. Koresha amagambo asanzwe akoreshwa mu Rwanda; irinde guhinduranya indimi, guhindura amagambo mu buryo bw'ijambo ku rindi, interuro zidasobanutse n'amagambo yahimbwe. Ongera usome igisubizo ukosore imyandikire, utwatuzo n'imiterere y'interuro mbere yo kugitanga.",
    };
    const taskRules: Record<string, string> = {
      "Social media post": "Write one polished, ready-to-publish post with a strong opening, clear customer benefit, concise body and one relevant call to action. Add only a few relevant hashtags when suitable.",
      "Product description": "Write a clear product title, concise description, practical benefits and a call to action. Do not invent specifications, availability, prices or guarantees.",
      Advertisement: "Write a persuasive but honest advertisement. Make the offer, audience benefit and call to action clear. Never create fake urgency, discounts, testimonials or performance claims.",
      "Video script": "Write a speakable script with a hook, logically ordered main points, visual/scene cues and a clear closing call to action. Keep spoken language natural.",
      "Customer email": "Include a useful subject line, polite greeting, clear purpose, concise body, next step and professional sign-off. Do not invent names or facts.",
      Translation: "Translate faithfully into the requested language. Preserve meaning, names, dates, numbers, prices and formatting. Do not add new claims. If source text is unclear, mark the ambiguity briefly.",
      "Seven-day content plan": "Create a practical seven-day plan in a readable day-by-day structure. Give each day a distinct topic, format, key message and call to action. Avoid repeating the same idea.",
      "Image generation prompt": "Write a precise visual prompt describing subject, setting, composition, lighting, style and aspect ratio only when supplied. Do not claim to have generated an image. Avoid invented brand marks or text.",
    };
    const systemPrompt = [
      "You are a senior multilingual editor and practical marketing copywriter serving small businesses in Rwanda and internationally.",
      languageRules[data.language],
      "Return the complete answer only in the requested language. Do not mix languages unless the user explicitly requests it.",
      taskRules[data.kind],
      "Use only facts supplied in the brief. Never invent testimonials, customer names, certifications, statistics, product specifications, prices, discounts, guarantees, addresses or results. If an essential fact is missing, use a short clearly marked [placeholder] or omit it.",
      "Be specific, coherent, useful and ready to edit or publish. Avoid filler, repeated ideas, awkward literal translations, excessive emojis and unsupported superlatives.",
      "Before responding, silently review the entire draft for factual consistency, language accuracy, spelling, grammar, punctuation, natural phrasing and compliance with the requested content type. Correct every issue you find.",
      "Return only the final polished draft, without explaining your process or adding claims that it has been independently verified.",
    ].join("\n");
    const userPrompt = `Content type: ${data.kind}
Output language: ${data.language}
Tone: ${data.tone}
Target audience: ${data.audience}
Business brief and source details:
<<<
${data.brief}
>>>

Create the requested content using the instructions. Make the result coherent and complete. If the brief contains conflicting or missing facts, do not guess; use a clearly marked placeholder.`;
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
            generationConfig: { temperature: 0.45, maxOutputTokens: 1600 },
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
            temperature: 0.45,
            max_tokens: 1600,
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
