import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
const inputClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export function AdminVerifiedModuleRevenue() {
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const gross = Number(values.get("gross_amount"));
    const net = Number(values.get("eligible_net_amount"));
    const memberId = String(values.get("member_user_id") ?? "").trim();
    const paymentReference = String(
      values.get("payment_reference") ?? "",
    ).trim();
    const fulfillmentReference = String(
      values.get("fulfillment_reference") ?? "",
    ).trim();
    const note = String(values.get("evidence_note") ?? "").trim();

    if (
      !Number.isFinite(gross) ||
      !Number.isFinite(net) ||
      gross <= 0 ||
      net <= 0 ||
      net > gross
    ) {
      toast.error(
        "Enter valid gross and eligible net amounts. Net cannot exceed gross.",
      );
      return;
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        memberId,
      )
    ) {
      toast.error("Enter the member's valid account UUID.");
      return;
    }

    if (
      paymentReference.length < 6 ||
      fulfillmentReference.length < 6 ||
      note.length < 12
    ) {
      toast.error(
        "Add valid payment, fulfillment and verification evidence references.",
      );
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await db.rpc(
        "admin_record_module_verified_revenue",
        {
          p_module_key: String(values.get("module_key")),
          p_member_user_id: memberId,
          p_gross_amount: gross,
          p_eligible_net_amount: net,
          p_currency: String(values.get("currency")).trim().toUpperCase(),
          p_payment_method: String(values.get("payment_method")),
          p_payment_reference: paymentReference,
          p_fulfillment_reference: fulfillmentReference,
          p_evidence: { evidence_note: note },
        } as never,
      );

      if (error) throw error;
      if (!data) throw new Error("Revenue event was not recorded.");
      toast.success(
        "Verified revenue recorded. The 20% owner commission was captured once.",
      );
      form.reset();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not record verified revenue.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div>
        <h3 className="text-lg font-semibold">
          Verify module revenue · 20% owner commission
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Use only after independently confirming payment in the receiving
          account and confirming that the paid service or order was fulfilled.
          This records an audit event; it does not send a payout.
        </p>
      </div>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-module">Module</Label>
          <select
            id="module-revenue-module"
            name="module_key"
            required
            className={inputClass}
          >
            {modules.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-member">Member account UUID</Label>
          <Input
            id="module-revenue-member"
            name="member_user_id"
            required
            placeholder="Member auth user UUID"
          />
        </label>
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-gross">Gross received</Label>
          <Input
            id="module-revenue-gross"
            name="gross_amount"
            type="number"
            min="0.00000001"
            step="any"
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-net">Eligible net agency revenue</Label>
          <Input
            id="module-revenue-net"
            name="eligible_net_amount"
            type="number"
            min="0.00000001"
            step="any"
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-currency">Currency</Label>
          <Input
            id="module-revenue-currency"
            name="currency"
            defaultValue="USD"
            maxLength={12}
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <Label htmlFor="module-revenue-method">Payment method</Label>
          <select
            id="module-revenue-method"
            name="payment_method"
            required
            className={inputClass}
          >
            <option value="mtn_momo">MTN Mobile Money</option>
            <option value="usdt_trc20">USDT TRC20</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="other">Other verified rail</option>
          </select>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <Label htmlFor="module-revenue-payment-ref">
            Payment transaction reference
          </Label>
          <Input
            id="module-revenue-payment-ref"
            name="payment_reference"
            minLength={6}
            maxLength={160}
            required
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <Label htmlFor="module-revenue-fulfillment-ref">
            Order / fulfillment reference
          </Label>
          <Input
            id="module-revenue-fulfillment-ref"
            name="fulfillment_reference"
            minLength={6}
            maxLength={2000}
            required
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <Label htmlFor="module-revenue-evidence">
            Verification evidence note
          </Label>
          <Textarea
            id="module-revenue-evidence"
            name="evidence_note"
            minLength={12}
            maxLength={2000}
            required
            placeholder="Where payment was confirmed and how service fulfillment was checked…"
          />
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy
              ? "Recording…"
              : "Record verified revenue and 20% commission"}
          </Button>
        </div>
      </form>
    </section>
  );
}
