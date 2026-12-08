import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TRON_ADDRESS } from "./payments";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Ctx = { supabase: SupabaseClient<Database>; userId: string };
async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: !!data, email: (context.claims as { email?: string }).email ?? "" };
  });

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("leads")
      .select(
        "id, kind, name, email, phone, company, country, service, budget, timeline, message, language, status, admin_notes, created_at, updated_at",
      )
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return data;
  });

export const updateLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["new", "contacted", "qualified", "closed"]).optional(),
        admin_notes: z.string().max(5000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { id, status, admin_notes } = data;
    const { error } = await context.supabase
      .from("leads")
      .update({
        ...(status ? { status } : {}),
        ...(admin_notes !== undefined ? { admin_notes } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from("leads").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listPayments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("payment_requests")
      .select(
        "id, reference, name, email, phone, plan, amount_usd, payer_momo_number, momo_transaction_id, method, crypto_network, crypto_tx_hash, status, admin_notes, verified_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return data.map((p) => ({ ...p, amount_usd: Number(p.amount_usd) }));
  });

export const setPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["verified", "rejected"]),
        admin_notes: z.string().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    // The database RPC performs the transition under a row lock and writes
    // verification metadata atomically; clients cannot update these columns directly.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { error } = await db.rpc("admin_update_payment_request", {
      p_id: data.id,
      p_status: data.status,
      p_admin_notes: data.admin_notes ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getAdminSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const [plans, settings] = await Promise.all([
      context.supabase
        .from("pricing_plans")
        .select("slug, price_usd, billing, active, sort_order")
        .order("sort_order"),
      context.supabase
        .from("site_settings")
        .select(
          "momo_number, momo_account_name, usd_to_rwf_rate, crypto_enabled, crypto_wallet_address, crypto_asset, crypto_network",
        )
        .eq("id", 1)
        .maybeSingle(),
    ]);
    return {
      plans: (plans.data ?? []).map((p) => ({ ...p, price_usd: Number(p.price_usd) })),
      settings: {
        momo_number: settings.data?.momo_number ?? "",
        momo_account_name: settings.data?.momo_account_name ?? "",
        usd_to_rwf_rate:
          settings.data?.usd_to_rwf_rate != null ? String(settings.data.usd_to_rwf_rate) : "",
      },
      crypto: {
        enabled: !!settings.data?.crypto_enabled,
        wallet: settings.data?.crypto_wallet_address ?? "",
        asset: settings.data?.crypto_asset ?? "USDT",
        network: settings.data?.crypto_network ?? "TRC20",
      },
    };
  });

export const updatePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        slug: z.string().max(40),
        price_usd: z.number().min(0).max(100000),
        active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("pricing_plans")
      .update({
        price_usd: data.price_usd,
        active: data.active,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", data.slug);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        momo_number: z
          .string()
          .trim()
          .max(20)
          .regex(/^(\+?[0-9 ]{9,16})?$/),
        momo_account_name: z.string().trim().max(100),
        usd_to_rwf_rate: z
          .string()
          .trim()
          .regex(/^(\d{1,6}(\.\d{1,2})?)?$/),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("site_settings")
      .update({
        momo_number: data.momo_number || null,
        momo_account_name: data.momo_account_name || null,
        usd_to_rwf_rate: data.usd_to_rwf_rate ? Number(data.usd_to_rwf_rate) : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateCryptoSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        enabled: z.boolean(),
        wallet: z
          .string()
          .trim()
          .max(64)
          .refine(
            (v) => v === "" || TRON_ADDRESS.test(v),
            "Enter a valid TRON (TRC20) address starting with T",
          ),
      })
      .refine(
        (v) => !v.enabled || v.wallet !== "",
        "Add a verified receiving wallet before enabling crypto",
      )
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("site_settings")
      .update({
        crypto_enabled: data.enabled,
        crypto_wallet_address: data.wallet || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
