import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateWithConfiguredProviders } from "./ai-provider";

const adminAiSchema = z.object({
  activity: z.enum([
    "admin_assistant",
    "automation_plan",
    "marketing_content",
    "customer_reply",
    "operations_report",
    "studio_script",
    "lead_management",
    "order_management",
    "payment_review",
    "membership_access",
    "ai_market",
    "ai_africa",
    "crypto_harvest",
    "jobs_careers",
    "daily_morning",
    "campaign_planning",
    "video_campaign",
    "seo_review",
    "global_growth",
    "security_review",
    "pricing_analysis",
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
      lead_management:
        "Help triage and manage sales leads. Suggest prioritization criteria, follow-up sequences and draft messages. Never invent a lead record or send a message.",
      order_management:
        "Help plan customer order fulfilment, status communication, exception handling and service quality. Never mark an order complete, cancel it or change its status.",
      payment_review:
        "Help prepare a payment-review checklist and customer communication. Never decide that a payment is settled, verify a transaction, reject a payment or change a payment record.",
      membership_access:
        "Help with membership onboarding, support and access-policy workflows. Never approve a member, grant access, change a role or bypass the sole-admin rule.",
      ai_market:
        "Help with marketplace seller onboarding, product listing quality, seller communications, moderation criteria and customer support. Never publish a seller or listing or release money.",
      ai_africa:
        "Help with business-hub merchant onboarding, campaign briefs, promotion calendars, client acquisition and performance reporting. Do not invent campaign results, merchant consent or ad spend.",
      crypto_harvest:
        "Help with safe crypto opportunity research, device support, telemetry interpretation and user education. Clearly distinguish simulated/testnet credits, observed hashrate and independently verified payouts. Never claim unverified mining income, alter balances, approve withdrawals or handle private keys.",
      jobs_careers:
        "Help prepare job listings, application workflows, candidate communication and recruitment content. Do not invent qualifications or make hiring decisions.",
      daily_morning:
        "Help research, outline, edit and translate a daily news edition. Distinguish verified facts from unconfirmed claims and never publish an edition.",
      campaign_planning:
        "Create a measurable marketing campaign plan with audience, channels, content calendar, budget assumptions, success metrics and risks. Clearly label estimates and never claim campaigns have run.",
      video_campaign:
        "Create a complete multilingual video campaign pack: audience, concept, timed scripts, storyboard, shot list, captions, thumbnail prompt, channel-specific descriptions and a publishing checklist. Mark all assumptions and do not invent results or testimonials. Do not claim to render or publish video.",
      seo_review:
        "Create a practical SEO and international discovery audit plan covering crawlability, indexability, canonical URLs, sitemap, robots directives, page titles, descriptions, structured data opportunities, multilingual content, internal links, accessibility and performance. Distinguish checks that require live Search Console or analytics access. Never claim indexing, rankings or traffic without evidence.",
      global_growth:
        "Design a compliant international audience-growth strategy using multilingual useful content, search optimization, partnerships, social distribution and measurable paid campaigns. Include experiments and KPIs. Never recommend fake visits, automated engagement, spam, cloaking or misleading claims; never guarantee rankings or viral reach.",
      security_review:
        "Review a described workflow for authentication, authorization, RLS, data minimization, abuse prevention, audit logging and rollback. Never ask for credentials or recommend weakening access controls.",
      pricing_analysis:
        "Act as a cautious pricing analyst. Review only the supplied cost and percentage assumptions, check the arithmetic conceptually, identify omitted costs and commercial risks, and suggest conservative experiments and customer-validation questions. Never invent current competitor prices, market demand, tax rates, legal conclusions, conversion rates or guaranteed profits. Explain that tax rates and legal treatment require local professional confirmation. Distinguish gross revenue from net profit and keep client advertising spend itemised.",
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
      "For customer, candidate, seller or payment examples, use anonymized summaries only. Do not ask for names, phone numbers, email addresses, full transaction references, account identifiers or private notes.",
      "When designing automation, include a human approval checkpoint before any external communication, publishing, payment, refund, membership change, financial ledger update or account-permission change.",
    ].join("\n");
    const userPrompt = `Activity: ${data.activity}\nTone: ${data.tone}\nRequest:\n${data.brief}`;

    const result = await generateWithConfiguredProviders(
      { systemPrompt, userPrompt },
      {
        geminiApiKey: process.env["GEMINI_API_KEY"],
        openRouterApiKeys: [process.env["OPENROUTER_API_KEY"], process.env["OPENROUTERAPIKEY"]],
        // Use the configured Vercel AI Gateway only after direct providers fail.
        aiGatewayApiKey: process.env["AI_GATEWAY_API_KEY"],
      },
    );
    if (!result.ok) return { ok: false as const, error: result.error };
    return {
      ok: true as const,
      content: result.content,
      provider: "Configured AI provider" as const,
    };
  });


/** Read-only, admin-only AI credential health check; never generates billable content. */
export const checkAdminAiProviderHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Forbidden: admin access required.");

    const { checkConfiguredProviderHealth } = await import("./ai-provider");
    return checkConfiguredProviderHealth({
      geminiApiKey: process.env["GEMINI_API_KEY"],
      openRouterApiKeys: [process.env["OPENROUTER_API_KEY"], process.env["OPENROUTERAPIKEY"]],
      aiGatewayApiKey: process.env["AI_GATEWAY_API_KEY"],
    });
  });
