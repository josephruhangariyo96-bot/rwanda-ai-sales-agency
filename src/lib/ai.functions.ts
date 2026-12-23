import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseFunctionAuth } from "@/lib/supabase-function-auth";
import { assertModuleAccess } from "@/lib/module-access";
import { generateWithConfiguredProviders, generateWithGeminiTTS } from "./ai-provider";
import { studioRequestLimiter } from "./studio-rate-limit";

const inputSchema = z.object({
  kind: z.enum([
    "Social media post",
    "Product description",
    "Advertisement",
    "Video script",
    "Video production pack",
    "Customer email",
    "Image generation prompt",
    "Translation",
    "Seven-day content plan",
  ]),
  brief: z.string().trim().min(3).max(3000),
  audience: z.string().trim().max(300).default("general customers"),
  tone: z.string().trim().max(80),
  language: z.enum(["English", "French", "Kinyarwanda"]),
});

export const generateStudioContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) => inputSchema.parse(value))
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "ai_world_studio");
    // Providers run server-side only. Prefer configured Gemini; use OpenRouter only as a fallback.
    // This prevents a rejected OpenRouter key from blocking a valid Gemini configuration.
    const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
    const openRouterKeys = [process.env["OPENROUTER_API_KEY"], process.env["OPENROUTERAPIKEY"]];
    console.info("[AI] Provider configuration", {
      openRouterConfigured: openRouterKeys.some((key) => Boolean(key?.trim())),
      geminiConfigured: Boolean(geminiKey),
    });
    // AI Gateway is intentionally not an active provider: it may incur separate billing.
    // A Gateway key alone must not make this free-first Gemini/OpenRouter flow appear configured.
    if (!geminiKey && !openRouterKeys.some((key) => Boolean(key?.trim())))
      return { ok: false as const, error: "not_configured" as const };

    if (!studioRequestLimiter.allow(context.userId)) {
      return { ok: false as const, error: "rate_limited" as const };
    }

    const languageRules: Record<string, string> = {
      English:
        "Write natural, correct, fluent English. Check spelling, grammar, punctuation and sentence flow.",
      French:
        "Écrivez en français naturel, correct et fluide. Vérifiez l’orthographe, la grammaire, la ponctuation et la formulation.",
      Kinyarwanda:
        "Andika mu Kinyarwanda cy'umwimerere, cyumvikana kandi cyubahiriza ikibonezamvugo. Koresha amagambo asanzwe akoreshwa mu Rwanda; irinde guhinduranya indimi, guhindura amagambo mu buryo bw'ijambo ku rindi, interuro zidasobanutse n'amagambo yahimbwe. Ongera usome igisubizo ukosore imyandikire, utwatuzo n'imiterere y'interuro mbere yo kugitanga.",
    };
    const taskRules: Record<string, string> = {
      "Social media post":
        "Write one polished, ready-to-publish post with a strong opening, clear customer benefit, concise body and one relevant call to action. Add only a few relevant hashtags when suitable.",
      "Product description":
        "Write a clear product title, concise description, practical benefits and a call to action. Do not invent specifications, availability, prices or guarantees.",
      Advertisement:
        "Write a persuasive but honest advertisement. Make the offer, audience benefit and call to action clear. Never create fake urgency, discounts, testimonials or performance claims.",
      "Video script":
        "Write a speakable script with a hook, logically ordered main points, visual/scene cues and a clear closing call to action. Keep spoken language natural.",
      "Video production pack":
        "Create a complete, production-ready short-form video pack. Include: (1) concept and audience promise; (2) 3 title options and opening hook; (3) timed scene-by-scene storyboard with visual direction; (4) exact spoken narration/dialogue; (5) shot list and practical B-roll suggestions; (6) on-screen captions/text; (7) sound/music mood cues without naming copyrighted tracks; (8) editing and pacing notes; (9) thumbnail/image-generation prompt; (10) platform caption, honest CTA and relevant hashtags. Adapt to the supplied duration/platform if provided. Clearly mark assumptions and never invent proof, testimonials, statistics or product claims. This produces a script and production plan, not a rendered video file.",
      "Customer email":
        "Include a useful subject line, polite greeting, clear purpose, concise body, next step and professional sign-off. Do not invent names or facts.",
      Translation:
        "Translate faithfully into the requested language. Preserve meaning, names, dates, numbers, prices and formatting. Do not add new claims. If source text is unclear, mark the ambiguity briefly.",
      "Seven-day content plan":
        "Create a practical seven-day plan in a readable day-by-day structure. Give each day a distinct topic, format, key message and call to action. Avoid repeating the same idea.",
      "Image generation prompt":
        "Write a precise visual prompt describing subject, setting, composition, lighting, style and aspect ratio only when supplied. Do not claim to have generated an image. Avoid invented brand marks or text.",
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

    const generated = await generateWithConfiguredProviders(
      { systemPrompt, userPrompt },
      { geminiApiKey: geminiKey, openRouterApiKeys: openRouterKeys },
    );

    if (!generated.ok) {
      console.error("[AI] All configured AI providers failed", generated.error);
      return { ok: false as const, error: generated.error };
    }

    // Persist each successful result under the authenticated member. RLS ensures
    // members can only read/delete their own history. A save failure must not
    // discard the generated content; return an explicit saved=false state.
    let saved = false;
    try {
      const historyDb = context.supabase as unknown as {
        from: (table: string) => {
          insert: (row: Record<string, unknown>) => PromiseLike<{
            error: { message: string } | null;
          }>;
        };
      };
      const { error } = await historyDb.from("ai_studio_generations").insert({
        user_id: context.userId,
        kind: data.kind,
        brief: data.brief,
        audience: data.audience,
        tone: data.tone,
        language: data.language,
        content: generated.content,
      });
      if (error) {
        console.error("[AI] Generated content persistence failed", { message: error.message });
      } else {
        saved = true;
      }
    } catch (error) {
      console.error("[AI] Generated content persistence threw", {
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
    return { ok: true as const, content: generated.content, saved };
  });

const historyInputSchema = z.object({ limit: z.number().int().min(1).max(50).default(20) });

export const getStudioGenerationHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) => historyInputSchema.parse(value))
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "ai_world_studio");
    type HistoryRow = {
      id: string;
      kind: string;
      brief: string;
      language: string;
      content: string;
      created_at: string;
    };
    const historyDb = context.supabase as unknown as {
      from: (table: string) => {
        select: (columns: string) => {
          order: (
            column: string,
            options: { ascending: boolean },
          ) => {
            limit: (count: number) => PromiseLike<{
              data: HistoryRow[] | null;
              error: { message: string } | null;
            }>;
          };
        };
      };
    };
    const { data: rows, error } = await historyDb
      .from("ai_studio_generations")
      .select("id,kind,brief,language,content,created_at")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) {
      console.error("[AI] Generation history load failed", { message: error.message });
      return { ok: false as const, error: "load_failed" as const, items: [] as HistoryRow[] };
    }
    return { ok: true as const, items: rows ?? [] };
  });

const audioInputSchema = z.object({
  text: z.string().trim().min(3).max(700),
  voice: z.enum(["Kore", "Puck", "Charon", "Aoede", "Leda", "Orus", "Zephyr", "Fenrir"]),
  style: z.string().trim().min(3).max(240).default("Clear, warm, natural narration."),
});

export const generateStudioAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) => audioInputSchema.parse(value))
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "ai_world_studio");
    const apiKey = process.env["GEMINI_API_KEY"]?.trim();
    if (!apiKey) return { ok: false as const, error: "not_configured" as const };

    if (!studioRequestLimiter.allow(context.userId)) {
      return { ok: false as const, error: "rate_limited" as const };
    }

    const generated = await generateWithGeminiTTS({
      apiKey,
      text: data.text,
      voice: data.voice,
      style: data.style,
    });
    if (!generated.ok) return generated;
    return {
      ok: true as const,
      audioBase64: generated.audioBase64,
      mimeType: generated.mimeType,
    };
  });
