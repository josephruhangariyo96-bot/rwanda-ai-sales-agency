import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { listLeads } from "@/lib/admin.functions";
import {
  issueCampaignInvoice,
  listCampaignInvoices,
  setCampaignInvoiceStatus,
} from "@/lib/campaign-invoice.functions";

type Invoice = Awaited<ReturnType<typeof listCampaignInvoices>>[number];
const money = (value: unknown) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 2,
}).format(Number(value ?? 0));

export function AdminCampaignInvoices() {
  const queryClient = useQueryClient();
  const fetchLeads = useServerFn(listLeads);
  const fetchInvoices = useServerFn(listCampaignInvoices);
  const createInvoice = useServerFn(issueCampaignInvoice);
  const updateInvoice = useServerFn(setCampaignInvoiceStatus);
  const [leadId, setLeadId] = useState("");
  const [serviceFee, setServiceFee] = useState("0");
  const [adBudget, setAdBudget] = useState("0");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const leadsQuery = useQuery({ queryKey: ["admin-leads"], queryFn: () => fetchLeads() });
  const invoicesQuery = useQuery({ queryKey: ["admin-campaign-invoices"], queryFn: () => fetchInvoices() });
  const advertisingLeads = (leadsQuery.data ?? []).filter(
    (lead) => lead.service === "marketing" || lead.service === "campaign-advertising",
  );

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-campaign-invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-leads"] }),
    ]);
  }

  async function onIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fee = Number(serviceFee);
    const budget = Number(adBudget);
    if (!leadId || !Number.isFinite(fee) || !Number.isFinite(budget) || fee < 0 || budget < 0) {
      toast.error("Select an advertising enquiry and enter valid amounts.");
      return;
    }
    setBusy(true);
    try {
      const result = await createInvoice({
        data: {
          leadId,
          serviceFeeUsd: fee,
          adBudgetUsd: budget,
          description: description.trim(),
        },
      });
      toast.success("Admin quote created. Set it to awaiting payment when ready.");
      setDescription("");
      await refresh();
      const created = result as { reference?: string };
      if (created.reference) await navigator.clipboard?.writeText(created.reference).catch(() => undefined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the campaign quote.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(invoice: Invoice, status: "awaiting_payment" | "verified" | "rejected" | "cancelled") {
    const promptText = status === "verified"
      ? "Confirm you checked the actual MTN or TRON transaction in the receiving account/explorer."
      : status === "awaiting_payment"
        ? "Issue this quote to the customer and allow payment proof submission?"
        : status === "rejected"
          ? "Confirm rejection after reviewing the submitted transaction?"
          : "Cancel this invoice?";
    if (!window.confirm(promptText)) return;
    try {
      await updateInvoice({ data: { invoiceId: String(invoice.id), status } });
      toast.success("Campaign invoice updated.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update invoice.");
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Advertising quotes and invoices</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Admin sets the exact service fee and external ad budget. AI estimates never become invoices.
          A campaign must not start until its payment is verified.
        </p>
      </div>
      <form onSubmit={(event) => void onIssue(event)} className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="campaign-invoice-lead">Advertising enquiry</Label>
          <select id="campaign-invoice-lead" required value={leadId} onChange={(event) => setLeadId(event.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Select a marketing enquiry</option>
            {advertisingLeads.map((lead) => <option key={lead.id} value={lead.id}>
              {lead.name} — {lead.company || lead.email} ({lead.status})
            </option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="campaign-service-fee">Service fee (USD)</Label>
          <Input id="campaign-service-fee" type="number" min="0" max="1000000" step="0.01" required value={serviceFee} onChange={(event) => setServiceFee(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="campaign-ad-budget">External advertising budget (USD)</Label>
          <Input id="campaign-ad-budget" type="number" min="0" max="1000000" step="0.01" required value={adBudget} onChange={(event) => setAdBudget(event.target.value)} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="campaign-invoice-description">What the quote covers</Label>
          <Textarea id="campaign-invoice-description" minLength={10} maxLength={2000} required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Channels, campaign duration, deliverables, exclusions and any conditions." />
        </div>
        <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">Quote total: {money((Number(serviceFee) || 0) + (Number(adBudget) || 0))}</p>
          <Button type="submit" disabled={busy || !leadId}>{busy ? "Creating…" : "Create Admin quote"}</Button>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="font-semibold">Campaign invoices</h3>
        {invoicesQuery.isPending && <p className="text-sm text-muted-foreground">Loading invoices…</p>}
        {invoicesQuery.isError && <p role="alert" className="text-sm text-destructive">Could not load campaign invoices. Check the migration is installed in the target database.</p>}
        {(invoicesQuery.data ?? []).map((invoice) => (
          <article key={String(invoice.id)} className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{String(invoice.reference)} · {String(invoice.customer_name)}</p>
                <p className="text-sm text-muted-foreground">{String(invoice.customer_email)}</p>
              </div>
              <span className="rounded-full border px-3 py-1 text-xs">{String(invoice.status)}</span>
            </div>
            <p className="text-sm">{String(invoice.description)}</p>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <p>Service: <strong>{money(invoice.service_fee_usd)}</strong></p>
              <p>Ad budget: <strong>{money(invoice.ad_budget_usd)}</strong></p>
              <p>Total: <strong>{money(invoice.total_usd)}</strong></p>
            </div>
            <p className="break-all text-xs text-muted-foreground">
              Method: {String(invoice.payment_method ?? "not selected")} · MoMo ID: {String(invoice.momo_transaction_id ?? "—")} · TRON hash: {String(invoice.crypto_tx_hash ?? "—")}
            </p>
            {invoice.admin_notes && <p className="text-xs text-muted-foreground">Admin notes: {String(invoice.admin_notes)}</p>}
            <div className="flex flex-wrap gap-2">
              {invoice.status === "quoted" && <Button size="sm" onClick={() => void changeStatus(invoice, "awaiting_payment")}>Issue to customer</Button>}
              {invoice.status === "proof_submitted" && <>
                <Button size="sm" onClick={() => void changeStatus(invoice, "verified")}>Verify payment</Button>
                <Button size="sm" variant="destructive" onClick={() => void changeStatus(invoice, "rejected")}>Reject proof</Button>
              </>}
              {["quoted", "awaiting_payment"].includes(String(invoice.status)) && <Button size="sm" variant="outline" onClick={() => void changeStatus(invoice, "cancelled")}>Cancel quote</Button>}
            </div>
          </article>
        ))}
        {!invoicesQuery.isPending && (invoicesQuery.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No campaign invoices have been created.</p>}
      </div>
    </section>
  );
}
