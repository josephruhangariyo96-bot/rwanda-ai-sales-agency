import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseFunctionAuth } from "@/lib/supabase-function-auth";
import { assertModuleAccess } from "@/lib/module-access";
import { publicClient } from "@/lib/public.server";

export const MINING_PROVIDER_ALLOWLIST = [
  "BitFuFu",
  "Bitdeer",
  "NiceHash",
  "Mining Rig Rentals",
] as const;

type Ctx = { supabase: SupabaseClient<Database>; userId: string };
async function assertAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden");
}

const httpsUrl = z
  .string()
  .trim()
  .url()
  .refine((value) => value.startsWith("https://"), "Use an HTTPS evidence URL.");
const contractInput = z
  .object({
    provider_name: z.enum(MINING_PROVIDER_ALLOWLIST),
    title: z.string().trim().min(5).max(200),
    description: z.string().trim().min(20).max(5000),
    mining_asset: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,12}$/),
    network: z.string().trim().min(2).max(80),
    facility_country: z.string().trim().min(2).max(100),
    facility_location: z.string().trim().min(2).max(240),
    facility_evidence_url: httpsUrl,
    electricity_source: z.string().trim().min(5).max(1000),
    electricity_evidence_url: httpsUrl,
    hardware_details: z.string().trim().min(5).max(1500),
    hardware_evidence_url: httpsUrl,
    hashrate_unit: z.enum(["TH/s", "GH/s", "MH/s"]),
    min_units: z.number().positive().max(100000000),
    max_units: z.number().positive().max(100000000),
    price_per_unit_usd: z.number().positive().max(100000000),
    contract_months: z.number().int().min(1).max(120),
    maintenance_fee_note: z.string().trim().min(2).max(1000),
    payout_terms: z.string().trim().min(10).max(3000),
    provider_terms_url: httpsUrl,
    provider_identity_evidence_url: httpsUrl,
    risk_disclosure: z.string().trim().min(20).max(3000),
    platform_fee_bps: z.literal(0),
  })
  .refine((value) => value.max_units >= value.min_units, {
    message: "Maximum units must be at least the minimum units.",
    path: ["max_units"],
  });

export const listActiveMiningContracts = createServerFn({ method: "GET" }).handler(async () => {
  const db = publicClient();
  const { data, error } = await db
    .from("crypto_mining_contracts")
    .select(
      "id,provider_name,title,description,mining_asset,network,facility_country,facility_location,facility_evidence_url,electricity_source,electricity_evidence_url,hardware_details,hardware_evidence_url,hashrate_unit,min_units,max_units,price_per_unit_usd,platform_fee_bps,contract_months,maintenance_fee_note,payout_terms,provider_terms_url,provider_identity_evidence_url,risk_disclosure,created_at",
    )
    .eq("status", "verified")
    .eq("is_active", true)
    .in("provider_name", [...MINING_PROVIDER_ALLOWLIST])
    .order("created_at", { ascending: false });
  if (error) throw new Error("Mining offers could not be loaded.");
  return (data ?? []).map((row) => ({
    ...row,
    min_units: Number(row.min_units),
    max_units: Number(row.max_units),
    price_per_unit_usd: Number(row.price_per_unit_usd),
  }));
});

export const getMiningPaymentConfig = createServerFn({ method: "GET" }).handler(async () => {
  const db = publicClient();
  const { data, error } = await db
    .from("site_settings")
    .select(
      "momo_number,momo_account_name,crypto_enabled,crypto_wallet_address,crypto_asset,crypto_network",
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("Payment instructions are temporarily unavailable.");
  return {
    momoNumber: data?.momo_number ?? null,
    momoAccountName: data?.momo_account_name ?? null,
    cryptoEnabled: Boolean(
      data?.crypto_enabled && data?.crypto_wallet_address && data?.crypto_network === "TRC20",
    ),
    cryptoWallet:
      data?.crypto_enabled && data?.crypto_network === "TRC20"
        ? (data?.crypto_wallet_address ?? null)
        : null,
    cryptoAsset: data?.crypto_asset ?? "USDT",
    cryptoNetwork: data?.crypto_network ?? "TRC20",
  };
});

export const listMyMiningRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseFunctionAuth])
  .handler(async ({ context }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const { data, error } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .select(
        "id,reference,contract_id,requested_units,quoted_amount_usd,status,member_note,admin_note,created_at,reviewed_at,contract_title_snapshot,provider_snapshot,hashrate_unit_snapshot,contract_months_snapshot,provider_contract_reference,activation_note,activated_at,completed_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Your mining purchase requests could not be loaded.");
    const ids = (data ?? []).map((row) => row.id);
    const payments = ids.length
      ? await context.supabase
          .from("crypto_mining_contract_payments")
          .select(
            "id,purchase_request_id,amount_usd,method,crypto_network,payer_momo_number,transaction_reference,tx_hash,status,admin_note,submitted_at,reviewed_at",
          )
          .in("purchase_request_id", ids)
      : { data: [], error: null };
    if (payments.error) throw new Error("Your payment records could not be loaded.");
    return (data ?? []).map((row) => ({
      ...row,
      quoted_amount_usd: Number(row.quoted_amount_usd),
      payment:
        (payments.data ?? []).find((payment) => payment.purchase_request_id === row.id) ?? null,
    }));
  });

export const createMiningPurchaseRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        contract_id: z.string().uuid(),
        requested_units: z.number().positive().max(100000000),
        member_note: z.string().trim().max(1000).optional(),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = context.supabase as any;
      const { data: activeMembership, error: membershipError } = await db
        .from("member_memberships")
        .select("id,expires_at")
        .eq("user_id", context.userId)
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false })
        .limit(1);
      if (membershipError || !activeMembership?.length) {
        throw new Error(
          "An active monthly membership is required before purchasing a mining contract. Choose the Monthly plan, submit payment, and wait for administrator verification.",
        );
      }
    }
    const { data: contract, error: contractError } = await context.supabase
      .from("crypto_mining_contracts")
      .select(
        "id,title,provider_name,hashrate_unit,min_units,max_units,price_per_unit_usd,platform_fee_bps,contract_months",
      )
      .eq("id", data.contract_id)
      .eq("status", "verified")
      .eq("is_active", true)
      .maybeSingle();
    if (contractError || !contract) throw new Error("This mining offer is no longer available.");
    if (
      data.requested_units < Number(contract.min_units) ||
      data.requested_units > Number(contract.max_units)
    ) {
      throw new Error("The requested units are outside this contract's allowed range.");
    }
    const quote = Number((Number(contract.price_per_unit_usd) * data.requested_units).toFixed(2));
    const { data: request, error } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .insert({
        contract_id: contract.id,
        user_id: context.userId,
        requested_units: data.requested_units,
        quoted_amount_usd: quote,
        platform_fee_bps_snapshot: contract.platform_fee_bps,
        contract_title_snapshot: contract.title,
        provider_snapshot: contract.provider_name,
        hashrate_unit_snapshot: contract.hashrate_unit,
        contract_months_snapshot: contract.contract_months,
        member_note: data.member_note || null,
      })
      .select("id,reference,quoted_amount_usd,status")
      .single();
    if (error || !request) throw new Error("Your purchase request could not be submitted.");
    return { ...request, quoted_amount_usd: Number(request.quoted_amount_usd) };
  });

export const submitMiningPaymentProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        purchase_request_id: z.string().uuid(),
        method: z.enum(["momo", "crypto"]),
        payer_momo_number: z.string().trim().min(8).max(32).optional(),
        transaction_reference: z.string().trim().min(6).max(200).optional(),
        crypto_network: z.literal("TRC20").optional(),
        tx_hash: z
          .string()
          .trim()
          .regex(/^[A-Fa-f0-9]{64}$/)
          .optional(),
      })
      .superRefine((value, ctx) => {
        if (value.method === "momo" && (!value.payer_momo_number || !value.transaction_reference)) {
          ctx.addIssue({
            code: "custom",
            message: "Enter the payer's MoMo number and transaction ID.",
          });
        }
        if (value.method === "crypto" && (value.crypto_network !== "TRC20" || !value.tx_hash)) {
          ctx.addIssue({ code: "custom", message: "Enter the USDT TRC20 transaction hash." });
        }
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    const { data: request, error: requestError } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .select("id,user_id,status,quoted_amount_usd")
      .eq("id", data.purchase_request_id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (requestError || !request || request.status !== "approved") {
      throw new Error("Payment can only be submitted for an approved purchase request.");
    }
    const row = {
      purchase_request_id: request.id,
      user_id: context.userId,
      amount_usd: Number(request.quoted_amount_usd),
      method: data.method,
      crypto_network: data.method === "crypto" ? "TRC20" : null,
      payer_momo_number: data.method === "momo" ? (data.payer_momo_number ?? null) : null,
      transaction_reference: data.method === "momo" ? (data.transaction_reference ?? null) : null,
      tx_hash: data.method === "crypto" ? (data.tx_hash ?? null) : null,
    };
    const { error } = await context.supabase.from("crypto_mining_contract_payments").insert(row);
    if (error)
      throw new Error(
        error.code === "23505"
          ? "Payment proof has already been submitted for this request."
          : "Payment proof could not be submitted.",
      );
    return { ok: true };
  });

export const listAdminMiningData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseFunctionAuth])
  .handler(async ({ context }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    // Admin receives read-only operational data; mutations use audited workflows.
    const [
      contracts,
      requests,
      payments,
      revenue,
      devices,
      referralAttributions,
      referralCodes,
      claims,
      participations,
    ] = await Promise.all([
      context.supabase
        .from("crypto_mining_contracts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_mining_purchase_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_mining_contract_payments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_mining_platform_revenue")
        .select("*")
        .order("confirmed_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_devices")
        .select(
          "id,user_id,device_name,operating_system,app_version,status,created_at,last_seen_at,revoked_at",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_referral_attributions")
        .select("referred_user_id,referrer_user_id,referral_code,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_referral_codes")
        .select("user_id,referral_code,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_opportunity_claims")
        .select(
          "id,participation_id,user_id,opportunity_id,claimed_amount,asset_symbol,asset_network,provider_event_id,transaction_hash,evidence_url,member_note,status,verified_amount,verified_asset_symbol,admin_note,reviewed_by,reviewed_at,created_at",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("crypto_opportunity_participations")
        .select("id,user_id,opportunity_id,activity_date,activity_type,member_note,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

    const results = [
      ["mining contracts", contracts],
      ["purchase requests", requests],
      ["contract payments", payments],
      ["platform revenue", revenue],
      ["member devices", devices],
      ["referral attributions", referralAttributions],
      ["referral codes", referralCodes],
      ["opportunity claims", claims],
      ["opportunity participations", participations],
    ] as const;
    for (const [source, result] of results) {
      if (result.error) {
        // Show only the affected data source and stable database error code to admins.
        // Do not expose SQL text, credentials, or provider response bodies.
        throw new Error(
          `Mining admin data could not load ${source} (database error ${result.error.code ?? "unknown"}).`,
        );
      }
    }

    return {
      contracts: contracts.data ?? [],
      requests: (requests.data ?? []).map((row) => ({
        ...row,
        quoted_amount_usd: Number(row.quoted_amount_usd),
      })),
      payments: (payments.data ?? []).map((row) => ({
        ...row,
        amount_usd: Number(row.amount_usd),
      })),
      revenue: (revenue.data ?? []).map((row) => ({
        ...row,
        gross_received_usd: Number(row.gross_received_usd),
        platform_revenue_usd: Number(row.platform_revenue_usd),
        provider_settlement_usd: Number(row.provider_settlement_usd),
      })),
      devices: devices.data ?? [],
      referralAttributions: referralAttributions.data ?? [],
      referralCodes: referralCodes.data ?? [],
      claims: (claims.data ?? []).map((row) => ({
        ...row,
        claimed_amount: Number(row.claimed_amount),
        verified_amount: row.verified_amount === null ? null : Number(row.verified_amount),
      })),
      participations: participations.data ?? [],
    };
  });

export const createMiningContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) => contractInput.parse(value))
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    const { error } = await context.supabase.from("crypto_mining_contracts").insert({
      ...data,
      status: "pending_review",
      is_active: false,
      created_by: context.userId,
    });
    if (error) throw new Error("Mining contract could not be saved.");
    return { ok: true };
  });

export const reviewMiningContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["verified", "rejected", "paused"]),
        verification_notes: z.string().trim().min(20).max(2000),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    let update = context.supabase
      .from("crypto_mining_contracts")
      .update({
        status: data.status,
        is_active: data.status === "verified",
        verification_notes: data.verification_notes,
        ...(data.status === "verified"
          ? { verified_at: new Date().toISOString(), verified_by: context.userId }
          : data.status === "rejected"
            ? { verified_at: null, verified_by: null }
            : {}),
      })
      .eq("id", data.id);

    // Pause only a currently verified offer; preserve its verification provenance.
    update =
      data.status === "paused"
        ? update.eq("status", "verified").eq("is_active", true)
        : update.eq("status", "pending_review");

    const { data: updated, error } = await update.select("id").maybeSingle();
    if (error || !updated)
      throw new Error(
        "Contract review could not be saved. Check that all verification evidence is present.",
      );
    return { ok: true };
  });

export const reviewMiningPurchaseRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["approved", "rejected", "cancelled"]),
        admin_note: z.string().trim().max(2000).optional(),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    const { data: existing, error: existingError } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .select("id,user_id,status")
      .eq("id", data.id)
      .maybeSingle();
    if (existingError || !existing || existing.status !== "pending_review")
      throw new Error("Purchase request review failed or it has already been reviewed.");
    if (existing.user_id === context.userId)
      throw new Error("An administrator cannot review their own mining purchase request.");
    const { data: updated, error } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .update({
        status: data.status,
        admin_note: data.admin_note ?? null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .eq("status", "pending_review")
      .select("id")
      .maybeSingle();
    if (error || !updated)
      throw new Error("Purchase request review failed or it has already been reviewed.");
    return { ok: true };
  });

export const reviewMiningPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["verified", "rejected"]),
        admin_note: z.string().trim().max(2000).optional(),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    const { data: existing, error: existingError } = await context.supabase
      .from("crypto_mining_contract_payments")
      .select("id,user_id,purchase_request_id,status")
      .eq("id", data.id)
      .maybeSingle();
    if (existingError || !existing || existing.status !== "submitted")
      throw new Error("Payment proof review failed or it has already been reviewed.");
    if (existing.user_id === context.userId)
      throw new Error("An administrator cannot verify or reject their own mining payment.");

    // Bind the proof to its parent request before an administrator can verify it.
    // This prevents a mismatched payment.user_id from being used to approve another
    // member's purchase request (or a request that is no longer approved).
    const { data: purchaseRequest, error: purchaseRequestError } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .select("id,user_id,status")
      .eq("id", existing.purchase_request_id)
      .maybeSingle();
    if (
      purchaseRequestError ||
      !purchaseRequest ||
      purchaseRequest.user_id !== existing.user_id ||
      purchaseRequest.status !== "approved"
    ) {
      throw new Error("Payment proof does not match an approved purchase request.");
    }

    const { data: updated, error } = await context.supabase
      .from("crypto_mining_contract_payments")
      .update({
        status: data.status,
        admin_note: data.admin_note ?? null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .eq("user_id", existing.user_id)
      .eq("purchase_request_id", purchaseRequest.id)
      .eq("status", "submitted")
      .select("id")
      .maybeSingle();
    if (error || !updated)
      throw new Error("Payment proof review failed or it has already been reviewed.");
    return { ok: true };
  });

export const updateMiningContractLifecycle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["active", "completed"]),
        provider_contract_reference: z.string().trim().min(3).max(200).optional(),
        activation_note: z.string().trim().max(2000).optional(),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertModuleAccess(context.supabase, "crypto_harvest_hub");
    await assertAdmin(context);
    const { data: request, error: requestError } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .select("id,status")
      .eq("id", data.id)
      .maybeSingle();
    if (requestError || !request) throw new Error("Purchase request not found.");

    if (data.status === "active") {
      if (request.status !== "approved" || !data.provider_contract_reference) {
        throw new Error(
          "Only an approved request with a provider contract reference can be activated.",
        );
      }
      const { data: payment, error: paymentError } = await context.supabase
        .from("crypto_mining_contract_payments")
        .select("id")
        .eq("purchase_request_id", data.id)
        .eq("status", "verified")
        .maybeSingle();
      if (paymentError || !payment)
        throw new Error("A verified payment is required before contract activation.");
    } else if (request.status !== "active") {
      throw new Error("Only an active contract can be marked completed.");
    }

    const now = new Date().toISOString();
    const { data: updated, error } = await context.supabase
      .from("crypto_mining_purchase_requests")
      .update({
        status: data.status,
        provider_contract_reference:
          data.status === "active" ? data.provider_contract_reference : undefined,
        activation_note: data.activation_note ?? null,
        activated_at: data.status === "active" ? now : undefined,
        completed_at: data.status === "completed" ? now : null,
        reviewed_by: context.userId,
        reviewed_at: now,
      })
      .eq("id", data.id)
      .eq("status", request.status)
      .select("id")
      .maybeSingle();
    if (error || !updated)
      throw new Error(
        "Contract lifecycle update failed. Refresh and check the current request status.",
      );
    return { ok: true };
  });

const ownerMiningDeviceInput = z.object({
  provider: z.enum(["other"]),
  device_label: z.string().trim().min(2).max(120),
  device_model: z.string().trim().max(160).optional(),
  worker_name: z.string().trim().max(160).optional(),
  hardware_evidence_url: httpsUrl.optional(),
  provider_account_reference: z.string().trim().max(180).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const listOwnerPersonalMining = createServerFn({ method: "GET" })
  .middleware([requireSupabaseFunctionAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    // Use the authenticated client so the database enforces the admin-owner RLS policy.
    // The preceding role check improves the error message; RLS remains the data boundary.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const [devices, payouts] = await Promise.all([
      db
        .from("owner_mining_devices")
        .select("*")
        .eq("owner_user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("owner_mining_payouts")
        .select("*")
        .eq("owner_user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (devices.error || payouts.error) {
      const failedSources = [
        devices.error ? `devices (${devices.error.code ?? "unknown"})` : null,
        payouts.error ? `payouts (${payouts.error.code ?? "unknown"})` : null,
      ].filter(Boolean);
      throw new Error(`Personal mining records could not load: ${failedSources.join(", ")}.`);
    }
    return { devices: devices.data ?? [], payouts: payouts.data ?? [] };
  });

export const createOwnerMiningDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) => ownerMiningDeviceInput.parse(value))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    // Use the authenticated client so the database enforces the admin-owner RLS policy.
    // The preceding role check improves the error message; RLS remains the data boundary.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { data: row, error } = await db
      .from("owner_mining_devices")
      .insert({
        ...data,
        owner_user_id: context.userId,
        created_by: context.userId,
        status: "planned",
        asset: "BTC",
        algorithm: "SHA-256",
      })
      .select("id")
      .single();
    if (error || !row) {
      throw new Error("Admin mining device could not be saved.");
    }
    return { ok: true, id: row.id };
  });

export const recordOwnerMiningPayoutEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        device_id: z.string().uuid().optional(),
        provider: z.enum(["other"]),
        amount: z.number().positive().max(1000000000),
        asset: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{2,12}$/)
          .default("BTC"),
        provider_payout_reference: z.string().trim().min(3).max(180),
        transaction_hash: z.string().trim().min(12).max(180),
        evidence_url: httpsUrl,
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    // Use the authenticated client so the database enforces the admin-owner RLS policy.
    // The preceding role check improves the error message; RLS remains the data boundary.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    if (data.device_id) {
      const { data: device, error: deviceError } = await db
        .from("owner_mining_devices")
        .select("id,provider")
        .eq("id", data.device_id)
        .eq("owner_user_id", context.userId)
        .maybeSingle();
      if (deviceError || !device || device.provider !== data.provider) {
        throw new Error(
          "The selected device must belong to your personal mining account and use the same provider.",
        );
      }
    }
    const { error } = await db.from("owner_mining_payouts").insert({
      ...data,
      owner_user_id: context.userId,
      status: "pending_evidence",
    });
    if (error) {
      throw new Error(
        error.code === "23505"
          ? "That provider payout reference has already been recorded."
          : "Payout evidence could not be saved.",
      );
    }
    return { ok: true };
  });

/**
 * Confirm or reject the administrator's own provider payout evidence.
 * This records a verified external payout; it never transfers funds or edits a member wallet.
 */
export const reviewOwnerMiningPayoutEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseFunctionAuth])
  .validator((value: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["confirmed", "rejected"]),
      })
      .parse(value),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    // Confirmation requires a blockchain transaction hash and HTTPS evidence URL,
    // enforced both here and by the database constraint. The authenticated client
    // is additionally constrained by the admin-owner RLS policy.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { data: existing, error: lookupError } = await db
      .from("owner_mining_payouts")
      .select("id,transaction_hash,evidence_url,status")
      .eq("id", data.id)
      .eq("owner_user_id", context.userId)
      .maybeSingle();
    if (lookupError || !existing || existing.status !== "pending_evidence") {
      throw new Error("This personal payout is missing, or has already been reviewed.");
    }
    if (
      data.status === "confirmed" &&
      (typeof existing.transaction_hash !== "string" ||
        existing.transaction_hash.trim().length < 12 ||
        typeof existing.evidence_url !== "string" ||
        !existing.evidence_url.startsWith("https://"))
    ) {
      throw new Error("A valid transaction hash and HTTPS provider evidence URL are required.");
    }
    const { data: updated, error } = await db
      .from("owner_mining_payouts")
      .update({
        status: data.status,
        confirmed_at: data.status === "confirmed" ? new Date().toISOString() : null,
      })
      .eq("id", data.id)
      .eq("owner_user_id", context.userId)
      .eq("status", "pending_evidence")
      .select("id")
      .maybeSingle();
    if (error || !updated) {
      throw new Error("Personal payout review could not be saved. Refresh and check its status.");
    }
    return { ok: true, status: data.status };
  });

export const getMyMiningMembership = createServerFn({ method: "GET" })
  .middleware([requireSupabaseFunctionAuth])
  .handler(async ({ context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { data, error } = await db
      .from("member_memberships")
      .select("id,plan_slug,status,started_at,expires_at")
      .eq("user_id", context.userId)
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      throw new Error("Membership status could not be loaded.");
    }
    return data ?? null;
  });
