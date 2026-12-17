import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const modules = [
  ["business_hub", "Business Hub"],
  ["ai_world_studio", "AI World Studio"],
  ["jobs_careers", "Jobs & Careers"],
  ["automation_studio", "Automation Studio"],
  ["agency_services", "Agency Services"],
  ["subscriptions", "Subscriptions"],
] as const;

export function AdminVerifiedModuleRevenue() {
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const gross = Number(values.get("gross_amount"));
    const net = Number(values.get("eligible_net_amount"));
    const memberId = String(values.get("member_user_id") ?? "").trim();
    const paymentReference = String(values.get("payment_reference") ?? "").trim();
    const fulfillmentReference = String(values.get("fulfillment_reference") ?? "").trim();
    const evidenceNote = String(values.get("evidence_note") ?? "").trim();

    if (!Number.isFinite(gross) || !Number.isFinite(net) || gross <= 0 || net <= 0 || net > gross) {
      toast.error("Enter valid gross and eligible net amounts.");
      return;
    }
    if (!/^[0-9a-f-]{36}$/i.test(memberId)) {
      toast.error("Enter the member's account UUID.");
      return;
    }
    if (
      paymentReference.length < 6 ||
      fulfillmentReference.length < 6 ||
      evidenceNote.length < 12
    ) {
      toast.error("Add valid payment, fulfillment and verification evidence references.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        p_module_key: String(values.get("module_key")),
        p_member_user_id: memberId,
        p_gross_amount: gross,
        p_eligible_net_amount: net,
        p_currency: String(values.get("currency")).trim().toUpperCase(),
        p_payment_method: String(values.get("payment_method")),
        p_payment_reference: paymentReference,
        p_fulfillment_reference: fulfillmentReference,
        p_evidence: { evidence_note: evidenceNote },
      } as never;
      const { data, error } = await db.rpc("admin_record_module_verified_revenue", payload);
      if (error) throw error;
      if (!data) throw new Error("Revenue event was not recorded.");
      toast.success("Verified revenue recorded. The 20% commission was captured once.");
      form.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record verified revenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <h3 className="text-lg font-semibold">Verified module revenue · 20% owner commission</h3>
      <p className="text-sm text-muted-foreground">
        Use only after confirming payment and service fulfillment. This records an audit event; it
        does not send a payout.
      </p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <select
          name="module_key"
          aria-label="Module"
          className="rounded-md border bg-background p-2"
        >
          {modules.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <Input name="member_user_id" placeholder="Member account UUID" required />
        <Input
          name="gross_amount"
          type="number"
          min="0.00000001"
          step="any"
          placeholder="Gross received"
          required
        />
        <Input
          name="eligible_net_amount"
          type="number"
          min="0.00000001"
          step="any"
          placeholder="Eligible net revenue"
          required
        />
        <Input name="currency" defaultValue="USD" maxLength={12} placeholder="Currency" required />
        <select
          name="payment_method"
          aria-label="Payment method"
          className="rounded-md border bg-background p-2"
        >
          <option value="mtn_momo">MTN Mobile Money</option>
          <option value="usdt_trc20">USDT TRC20</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="other">Other</option>
        </select>
        <Input
          name="payment_reference"
          minLength={6}
          maxLength={160}
          placeholder="Payment transaction reference"
          required
        />
        <Input
          name="fulfillment_reference"
          minLength={6}
          maxLength={2000}
          placeholder="Order / fulfillment reference"
          required
        />
        <Textarea
          name="evidence_note"
          minLength={12}
          maxLength={2000}
          placeholder="Evidence note: how payment and fulfillment were verified"
          required
          className="sm:col-span-2"
        />
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy ? "Recording…" : "Record verified revenue and 20% commission"}
          </Button>
        </div>
      </form>
    </section>
  );
}
