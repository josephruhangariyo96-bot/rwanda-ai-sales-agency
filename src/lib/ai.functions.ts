import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  generateWithGemini,
  generateWithGeminiTTS,
  generateWithOpenRouter,
} from "./ai-provider";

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

const recentCalls = new Map<string, number[]>();

export const generateStudioContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) => inputSchema.parse(value))
  .handler(async ({ context, data }) => {
    // Providers run server-side only. Prefer configured Gemini; use OpenRouter only as a fallback.
    // This prevents a rejected OpenRouter key from blocking a valid Gemini configuration.
    const openRouterKey = (
      process.env["OPENROUTER_API_KEY"] ?? process.env["OPENROUTERAPIKEY"]
    )?.trim();
    const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
    console.info("[AI] Provider configuration", {
      openRouterConfigured: Boolean(openRouterKey),
      geminiConfigured: Boolean(geminiKey),
    });
    if (!openRouterKey && !geminiKey)
      return { ok: false as const, error: "not_configured" as const };

    const now = Date.now();
    const calls = (recentCalls.get(context.userId) ?? []).filter(
      (time) => now - time < 60_000,
    );
    if (calls.length >= 5)
      return { ok: false as const, error: "rate_limited" as const };
    calls.push(now);
    recentCalls.set(context.userId, calls);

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

    let generated = geminiKey
      ? await generateWithGemini({
          apiKey: geminiKey,
          systemPrompt,
          userPrompt,
        })
      : { ok: false as const, error: "not_configured" as const };

    if (!generated.ok && openRouterKey) {
      generated = await generateWithOpenRouter({
        apiKey: openRouterKey,
        systemPrompt,
        userPrompt,
      });
    }

    if (!generated.ok) {
      console.error("[AI] All configured AI providers failed", generated.error);
      return { ok: false as const, error: generated.error };
    }

    // Give Kinyarwanda a dedicated editorial review before it reaches the user.
    if (data.language === "Kinyarwanda") {
      const reviewSystem = [
        "Uri umwanditsi mukuru w'Ikinyarwanda gikoreshwa mu Rwanda.",
        "Kosora inyandiko uyigire Ikinyarwanda gisanzwe, cyumvikana, cy'umwimerere kandi cyubahiriza ikibonezamvugo.",
        "Kosora imyandikire, utwatuzo, imiterere y'interuro n'imvugo idasanzwe. Irinde guhinduranya indimi keretse amazina yihariye n'amagambo ya tekiniki adafite ubusobanuro busanzwe.",
        "Ntuhindure igitekerezo, amazina, imibare, ibiciro, amatariki, URL cyangwa amakuru yatanzwe. Ntuhimbe amakuru mashya.",
        "Subiza inyandiko yakosowe gusa, nta bisobanuro by'ibyo wahinduye.",
      ].join("\n");
      const reviewPrompt = `Ubwoko: ${data.kind}\nAbayigenewe: ${data.audience}\nINYANDIKO YO GUKOSORA:\n<<<\n${generated.content}\n>>>`;
      let reviewed = geminiKey
        ? await generateWithGemini({
            apiKey: geminiKey,
            systemPrompt: reviewSystem,
            userPrompt: reviewPrompt,
          })
        : { ok: false as const, error: "not_configured" as const };
      if (!reviewed.ok && openRouterKey) {
        reviewed = await generateWithOpenRouter({
          apiKey: openRouterKey,
          systemPrompt: reviewSystem,
          userPrompt: reviewPrompt,
        });
      }
      if (!reviewed.ok) {
        console.error("[AI] Kinyarwanda editorial review failed", reviewed.error);
        return { ok: false as const, error: reviewed.error };
      }
      return {
        ok: true as const,
        content: reviewed.content,
        languageReviewed: true as const,
      };
    }

    return { ok: true as const, content: generated.content };
  });

const audioInputSchema = z.object({
  text: z.string().trim().min(3).max(700),
  voice: z.enum([
    "Kore",
    "Puck",
    "Charon",
    "Aoede",
    "Leda",
    "Orus",
    "Zephyr",
    "Fenrir",
  ]),
  style: z
    .string()
    .trim()
    .min(3)
    .max(240)
    .default("Clear, warm, natural narration."),
});

export const generateStudioAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) => audioInputSchema.parse(value))
  .handler(async ({ context, data }) => {
    const apiKey = process.env["GEMINI_API_KEY"]?.trim();
    if (!apiKey)
      return { ok: false as const, error: "not_configured" as const };

    const now = Date.now();
    const calls = (recentCalls.get(context.userId) ?? []).filter(
      (time) => now - time < 60_000,
    );
    if (calls.length >= 5)
      return { ok: false as const, error: "rate_limited" as const };
    calls.push(now);
    recentCalls.set(context.userId, calls);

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
