import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getAdmin } from "@/lib/public.server";

type Ctx = { supabase: SupabaseClient<Database>; userId: string };
async function assertCryptoAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden: administrator access required.");
}

const opportunitySchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(3).max(140),
    category: z.enum([
      "pow_mining",
      "cloud_mining",
      "staking",
      "node",
      "airdrop",
      "testnet",
      "faucet",
      "learn_earn",
      "prelaunch",
      "other",
    ]),
    access_model: z.enum(["free", "paid", "hardware", "varies"]),
    reward_asset: z.string().trim().max(40).optional(),
    asset_kind: z.enum(["native_coin", "token", "points", "prelaunch_unknown", "unknown"]),
    asset_symbol: z.string().trim().max(20).optional(),
    asset_network: z.string().trim().max(60).optional(),
    asset_contract_address: z.string().trim().max(160).optional(),
    asset_explorer_url: z
      .string()
      .trim()
      .max(500)
      .optional()
      .refine((v) => !v || /^https:\/\//i.test(v), "Explorer URL must use HTTPS."),
    asset_official_reference_url: z
      .string()
      .trim()
      .max(500)
      .optional()
      .refine((v) => !v || /^https:\/\//i.test(v), "Official asset source must use HTTPS."),
    market_listing_url: z
      .string()
      .trim()
      .max(500)
      .optional()
      .refine((v) => !v || /^https:\/\//i.test(v), "Market URL must use HTTPS."),
    asset_identity_status: z.enum(["unverified", "verified", "prelaunch", "not_applicable"]),
    reward_details: z.string().trim().max(2000).optional(),
    supported_devices: z.string().trim().max(300).optional(),
    network: z.string().trim().max(60).optional(),
    official_url: z
      .string()
      .url()
      .refine((v) => new URL(v).protocol === "https:", "Use an official HTTPS URL."),
    eligibility: z.string().trim().max(2000).optional(),
    geography: z.string().trim().max(200).optional(),
    deadline: z.string().datetime().nullable().optional(),
    fees_note: z.string().trim().max(1000).optional(),
    payout_conditions: z.string().trim().max(2000).optional(),
    risk_level: z.enum(["low", "medium", "high", "unverified"]),
    verification_status: z.enum(["pending", "verified", "rejected"]),
  })
  .refine((v) => {
    if (v.asset_identity_status !== "verified") return true;
    if (v.asset_kind === "native_coin")
      return (
        !!v.asset_symbol &&
        !!v.asset_network &&
        !!v.asset_explorer_url &&
        !!v.asset_official_reference_url
      );
    if (v.asset_kind === "token")
      return (
        !!v.asset_symbol &&
        !!v.asset_network &&
        !!v.asset_contract_address &&
        !!v.asset_explorer_url &&
        !!v.asset_official_reference_url
      );
    return v.asset_kind === "points" && !!v.asset_symbol;
  }, "A verified coin/token needs its symbol, network, explorer, and token contract address where applicable.")
  .refine(
    (v) =>
      v.verification_status !== "verified" ||
      !["native_coin", "token"].includes(v.asset_kind) ||
      v.asset_identity_status === "verified",
    "You cannot publish a coin/token opportunity until its identity is verified.",
  )
  .refine(
    (v) => v.asset_kind !== "prelaunch_unknown" || v.asset_identity_status === "prelaunch",
    "A not-yet-issued coin must be marked as pre-launch, not verified.",
  )
  .refine(
    (v) =>
      v.verification_status !== "verified" ||
      !(v.reward_asset || v.asset_symbol) ||
      v.asset_kind !== "unknown",
    "Classify the reward as a native coin, token, points, or pre-launch asset before publishing.",
  );

export const listCryptoAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertCryptoAdmin(context);
    // The generated client types may predate the crypto tables; RLS remains enabled as a second boundary.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const [
      opportunities,
      wallets,
      withdrawals,
      commissions,
      referralCodes,
      referralAttributions,
      auditEvents,
      rewardClaims,
      aiRuns,
    ] = await Promise.all([
      db
        .from("crypto_opportunities")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("crypto_wallet_addresses")
        .select("id,user_id,label,asset,network,public_address,is_default,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("crypto_withdrawal_records")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("crypto_referral_commissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("crypto_referral_codes")
        .select("user_id,referral_code,created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("crypto_referral_attributions")
        .select("referred_user_id,referrer_user_id,referral_code,created_at")
        .order("created_at", { ascending: false })
        .limit(2000),
      db
        .from("crypto_audit_events")
        .select("id,actor_user_id,action,target_type,target_id,metadata,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("crypto_opportunity_claims")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("crypto_ai_generation_runs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(100),
    ]);
    for (const result of [
      opportunities,
      wallets,
      withdrawals,
      commissions,
      referralCodes,
      referralAttributions,
      auditEvents,
      rewardClaims,
      aiRuns,
    ]) {
      if (result.error) throw new Error(result.error.message);
    }
    return {
      opportunities: opportunities.data ?? [],
      wallets: wallets.data ?? [],
      withdrawals: withdrawals.data ?? [],
      commissions: commissions.data ?? [],
      referralCodes: referralCodes.data ?? [],
      referralAttributions: referralAttributions.data ?? [],
      auditEvents: auditEvents.data ?? [],
      rewardClaims: rewardClaims.data ?? [],
      aiRuns: aiRuns.data ?? [],
      aiConfiguration: {
        gatewayConfigured: Boolean(process.env.AI_GATEWAY_API_KEY),
        coinGeckoConfigured: Boolean(process.env.COINGECKO_DEMO_API_KEY),
        cronSecretConfigured: Boolean(process.env.CRON_SECRET),
      },
    };
  });

export const saveCryptoOpportunity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => opportunitySchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertCryptoAdmin(context);
    const now = new Date().toISOString();
    const payload = {
      title: data.title,
      category: data.category,
      access_model: data.access_model,
      reward_asset: data.reward_asset || null,
      asset_kind: data.asset_kind,
      asset_symbol: data.asset_symbol || null,
      asset_network: data.asset_network || null,
      asset_contract_address: data.asset_contract_address || null,
      asset_explorer_url: data.asset_explorer_url || null,
      asset_official_reference_url: data.asset_official_reference_url || null,
      market_listing_url: data.market_listing_url || null,
      asset_identity_status: data.asset_identity_status,
      reward_details: data.reward_details || null,
      supported_devices: data.supported_devices || null,
      network: data.network || null,
      official_url: data.official_url,
      eligibility: data.eligibility || null,
      geography: data.geography || null,
      deadline: data.deadline ?? null,
      fees_note: data.fees_note || null,
      payout_conditions: data.payout_conditions || null,
      risk_level: data.risk_level,
      verification_status: data.verification_status,
      verified_at: data.verification_status === "verified" ? now : null,
      last_verified_at: data.verification_status === "verified" ? now : null,
      verified_by: data.verification_status === "verified" ? context.userId : null,
      updated_at: now,
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const result = data.id
      ? await db
          .from("crypto_opportunities")
          .update(payload)
          .eq("id", data.id)
          .select("id")
          .single()
      : await db
          .from("crypto_opportunities")
          .insert({ ...payload, created_by: context.userId })
          .select("id")
          .single();
    if (result.error) throw new Error(result.error.message);
    return { ok: true, id: result.data.id };
  });

export const updateCryptoWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["reviewing", "rejected", "paid"]),
        tx_hash: z.string().trim().max(200).optional(),
        provider_reference: z.string().trim().max(200).optional(),
      })
      .refine(
        (v) => v.status !== "paid" || !!v.tx_hash,
        "A blockchain transaction hash is required to record a payout as paid.",
      )
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCryptoAdmin(context);
    // This records an externally completed transfer; it does not send funds or prove settlement by itself.
    const { error } = await context.supabase.rpc("admin_update_crypto_withdrawal", {
      p_id: data.id,
      p_status: data.status,
      p_tx_hash: data.tx_hash || null,
      p_provider_reference: data.provider_reference || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const verifiedCommissionSchema = z.object({
  referred_user_id: z.string().uuid(),
  source_provider: z.string().trim().min(2).max(100),
  provider_event_id: z.string().trim().min(3).max(200),
  gross_verified_amount: z.coerce.number().finite().positive().max(1_000_000_000),
  commission_rate: z.coerce.number().finite().min(0).max(100),
  asset: z.string().trim().min(2).max(20),
  evidence_url: z
    .string()
    .url()
    .refine((v) => new URL(v).protocol === "https:", "Evidence must use HTTPS."),
});

export const createVerifiedReferralCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => verifiedCommissionSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertCryptoAdmin(context);
    const { data: id, error } = await context.supabase.rpc("create_verified_referral_commission", {
      p_referred_user_id: data.referred_user_id,
      p_source_provider: data.source_provider,
      p_provider_event_id: data.provider_event_id,
      p_gross_verified_amount: data.gross_verified_amount,
      p_commission_rate: data.commission_rate,
      p_asset: data.asset,
      p_evidence_url: data.evidence_url,
    });
    if (error) throw new Error(error.message);
    return { ok: true, id };
  });

export const updateReferralCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["approved", "reversed", "paid"]),
        payout_reference: z.string().trim().max(200).optional(),
      })
      .refine(
        (v) => v.status !== "paid" || (!!v.payout_reference && v.payout_reference.length >= 4),
        "A real payment reference is required before recording a commission payout.",
      )
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertCryptoAdmin(context);
    const { error } = await context.supabase.rpc("admin_update_referral_commission", {
      p_id: data.id,
      p_status: data.status,
      p_payout_reference: data.payout_reference || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const rewardClaimReviewSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(["reviewing", "confirmed", "rejected"]),
    verified_amount: z.coerce.number().positive().max(1_000_000_000).optional(),
    verified_asset_symbol: z.string().trim().max(20).optional(),
    admin_note: z.string().trim().max(1000).optional(),
    transaction_hash: z.string().trim().max(200).optional(),
    usd_price: z.coerce.number().positive().max(1_000_000_000_000).optional(),
    price_source_url: z
      .string()
      .url()
      .refine((v) => v.startsWith("https://"))
      .optional(),
    price_observed_at: z.string().datetime().optional(),
  })
  .refine(
    (v) => v.status !== "confirmed" || (!!v.verified_amount && !!v.verified_asset_symbol),
    "Confirmed claims require the verified amount and asset symbol.",
  )
  .refine((v) => {
    const fields = [v.usd_price, v.price_source_url, v.price_observed_at].filter(
      (x) => x !== undefined,
    ).length;
    return fields === 0 || (fields === 3 && !!v.transaction_hash);
  }, "USD valuation requires a transaction hash, price, HTTPS source URL and observation time.");

export const reviewCryptoRewardClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => rewardClaimReviewSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertCryptoAdmin(context);
    const admin = await getAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated Supabase RPC types predate this admin-only function.
    const { error } = await (admin as any).rpc("admin_review_crypto_reward_claim", {
      p_actor_user_id: context.userId,
      p_claim_id: data.id,
      p_status: data.status,
      p_verified_amount: data.verified_amount ?? null,
      p_verified_asset_symbol: data.verified_asset_symbol ?? null,
      p_admin_note: data.admin_note ?? null,
      p_transaction_hash: data.transaction_hash ?? null,
      p_usd_price: data.usd_price ?? null,
      p_price_source_url: data.price_source_url ?? null,
      p_price_observed_at: data.price_observed_at ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const triggerCryptoAiScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertCryptoAdmin(context);
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) throw new Error("CRON_SECRET is not configured on the server.");
    const host = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.APP_URL || "http://127.0.0.1:3000";
    const response = await fetch(new URL("/api/crypto-ai-scan", host), {
      method: "POST",
      headers: { Authorization: `Bearer ${cronSecret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ requested_by: context.userId }),
      signal: AbortSignal.timeout(60_000),
    });
    const result = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: string;
      skipped?: boolean;
      assets_synced?: number;
      summaries_generated?: number;
      ai_note?: string;
      error?: string;
    };
    if (!response.ok && response.status !== 207) {
      throw new Error(result.error || `AI scan endpoint returned HTTP ${response.status}.`);
    }
    const admin = await getAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- audit table is not yet in generated client types.
    const { error: auditError } = await (admin as any).from("crypto_audit_events").insert({
      actor_user_id: context.userId,
      action: "crypto_ai_manual_scan",
      target_type: "crypto_ai_generation_runs",
      target_id: null,
      metadata: {
        status: result.status ?? "unknown",
        skipped: Boolean(result.skipped),
        assets_synced: result.assets_synced ?? 0,
        summaries_generated: result.summaries_generated ?? 0,
        http_status: response.status,
      },
    });
    if (auditError)
      throw new Error(`AI scan completed but audit logging failed: ${auditError.message}`);
    return { ...result, http_status: response.status };
  });
