import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateWithGemini, generateWithOpenRouter } from "./ai-provider";

const adminAiSchema = z.object({
  activity: z.enum([
    "admin_assistant",
    "automation_plan",
    "marketing_content",
    "customer_reply",
    "operations_report",
    "studio_script",
  ]),
  brief: z.string().trim().min(5).max(4000),
  language: z.enum(["English", "French", "Kinyarwanda"]).default("English"),
  tone: z.string().trim().max(80).default("clear and professional"),
});

const recentAdminCalls = new Map<string, number[]>();

export const generateAdminAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => adminAiSchema.parse(value))
  .handler(async ({ context, data }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Forbidden: admin access required.");

    const now = Date.now();
    const recent = (recentAdminCalls.get(context.userId) ?? []).filter(
      (time) => now - time < 60_000,
    );
    if (recent.length >= 10) return { ok: false as const, error: "rate_limited" as const };
    recent.push(now);
    recentAdminCalls.set(context.userId, recent);

    const languageRules: Record<string, string> = {
      English: "Respond in fluent, natural English.",
      French: "Répondez en français naturel, correct et professionnel.",
      Kinyarwanda:
        "Subiza mu Kinyarwanda cyumvikana, cy'umwimerere kandi cyubahiriza ikibonezamvugo.",
    };
    const taskRules: Record<string, string> = {
      admin_assistant:
        "Act as an operations copilot for the sole agency administrator. Analyze the request, identify priorities, risks, and practical next steps. Never claim to have performed an action.",
      automation_plan:
        "Design a safe, step-by-step workflow automation plan. Separate automatic read-only steps from actions that must wait for explicit admin approval. Include trigger, checks, failure handling, audit trail, and rollback.",
      marketing_content:
        "Create honest, ready-to-edit marketing copy. Do not invent prices, testimonials, statistics, guarantees, or customer results.",
      customer_reply:
        "Draft a polite, useful customer response. Do not invent facts, promise delivery dates, approve payments, or disclose private account data.",
      operations_report:
        "Produce a concise operational report template with status, risks, blockers, owner, and recommended next action. Clearly mark unknown facts.",
      studio_script:
        "Create a practical video or audio script with a hook, clear structure, natural spoken language, and a call to action.",
    };
    const systemPrompt = [
      "You are the private AI operations copilot for Rwanda AI Sales Agency.",
      languageRules[data.language],
      taskRules[data.activity],
      "The platform contains AI Market, AI Africa Business Hub, AI World Studio, Crypto Harvest Hub, Jobs & Careers, and Rwanda Daily Morning.",
      "Use only facts supplied in the brief. Never fabricate customer records, payment settlement, mining revenue, business results, legal compliance, or system status.",
      "Do not request or expose passwords, API keys, seed phrases, private keys, or full payment credentials.",
      "AI output is advisory only. Do not execute database changes, send messages, publish content, approve memberships, verify payments, move funds, or change access.",
      "Any consequential action requires explicit administrator review and approval. Keep the response structured and actionable.",
    ].join("\n");
    const userPrompt = `Activity: ${data.activity}\nTone: ${data.tone}\nRequest:\n${data.brief}`;

    const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
    const openRouterKey = (
      process.env["OPENROUTER_API_KEY"] ?? process.env["OPENROUTERAPIKEY"]
    )?.trim();

    if (geminiKey) {
      const result = await generateWithGemini({ apiKey: geminiKey, systemPrompt, userPrompt });
      if (result.ok)
        return { ok: true as const, content: result.content, provider: "Gemini" as const };
      if (!openRouterKey) return { ok: false as const, error: result.error };
    }
    if (openRouterKey) {
      const result = await generateWithOpenRouter({
        apiKey: openRouterKey,
        systemPrompt,
        userPrompt,
      });
      if (result.ok)
        return { ok: true as const, content: result.content, provider: "OpenRouter" as const };
      return { ok: false as const, error: result.error };
    }
    return { ok: false as const, error: "not_configured" as const };
  });
