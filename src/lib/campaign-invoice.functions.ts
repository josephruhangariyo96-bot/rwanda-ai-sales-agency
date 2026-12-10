import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Context = { supabase: SupabaseClient<Database>; userId: string };
async function requireAdmin(context: Context) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Administrator access required.");
}

export const listCampaignInvoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    // The table is introduced by the paired Draft migration; keep generated DB types
    // untouched until migrations are reconciled and regenerated.
    const db = context.supabase as unknown as {
      from: (table: string) => {
        select: (columns: string) => {
          order: (column: string, options: { ascending: boolean }) => {
            limit: (count: number) => Promise<{ data: Array<Record<string, unknown>> | null; error: { message: string } | null }>;
          };
        };
      };
    };
    const { data, error } = await db.from("campaign_invoices")
      .select("id, lead_id, reference, customer_name, customer_email, description, service_fee_usd, ad_budget_usd, total_usd, status, payment_method, payer_momo_number, momo_transaction_id, crypto_tx_hash, admin_notes, quote_expires_at, verified_at, created_at")
      .order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const issueCampaignInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({
    leadId: z.string().uuid(),
    serviceFeeUsd: z.number().finite().min(0).max(1000000),
    adBudgetUsd: z.number().finite().min(0).max(1000000),
    description: z.string().trim().min(10).max(2000),
    expiresAt: z.string().datetime().optional(),
  }).refine((v) => v.serviceFeeUsd + v.adBudgetUsd <= 1000000, {
    message: "Combined campaign quote exceeds the allowed limit.",
  }).parse(value))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { data: result, error } = await context.supabase.rpc("admin_issue_campaign_invoice" as never, {
      p_lead_id: data.leadId,
      p_service_fee_usd: data.serviceFeeUsd,
      p_ad_budget_usd: data.adBudgetUsd,
      p_description: data.description,
      p_expires_at: data.expiresAt ?? null,
    } as never);
    if (error) throw new Error(error.message);
    return result;
  });

export const setCampaignInvoiceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({
    invoiceId: z.string().uuid(),
    status: z.enum(["awaiting_payment", "verified", "rejected", "cancelled", "expired"]),
    adminNotes: z.string().max(2000).optional(),
  }).parse(value))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.rpc("admin_set_campaign_invoice_status" as never, {
      p_invoice_id: data.invoiceId,
      p_status: data.status,
      p_admin_notes: data.adminNotes ?? null,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
