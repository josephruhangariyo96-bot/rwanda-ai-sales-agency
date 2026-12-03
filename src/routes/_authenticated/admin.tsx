import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Download, ExternalLink, KeyRound, LogOut, Search, Settings2, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { deleteLead, getAdminSettings, getMyAccess, listLeads, listPayments, setPaymentStatus, updateLead, updatePlan, updateSettings, updateCryptoSettings } from "@/lib/admin.functions";
import { canAdminSet, type PaymentStatus } from "@/lib/payments";
import { downloadCsv } from "@/lib/csv";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => pageHead("Agency admin", "Private lead, payment and settings administration.", { noindex: true }),
  component: AdminPage,
});

type Access = "loading" | "denied" | "admin";
type Lead = Awaited<ReturnType<typeof listLeads>>[number];
type Payment = Awaited<ReturnType<typeof listPayments>>[number];
const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const selectCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function SetupChecklist() {
  return (
    <section className="mb-8 rounded-2xl border border-warning/50 bg-warning/10 p-5 sm:p-6">
      <div className="flex items-start gap-3"><KeyRound className="mt-1 size-6 shrink-0 text-warning" /><div><h2 className="text-xl font-bold">MTN MoMo Collections API — setup checklist</h2><p className="mt-2 text-sm text-muted-foreground"><strong className="text-warning">Not connected.</strong> The website currently uses manual MTN MoMo payments only. Never mark a payment verified from a browser notification or a screenshot alone.</p></div></div>
      <ol className="mt-5 grid gap-3 text-sm md:grid-cols-2">
        <li className="rounded-xl bg-background/60 p-4"><strong>1. Complete merchant onboarding.</strong><p className="mt-1 text-muted-foreground">Apply through MTN and confirm your business Collections account, settlement number, currency and production approval.</p></li>
        <li className="rounded-xl bg-background/60 p-4"><strong>2. Create API credentials.</strong><p className="mt-1 text-muted-foreground">After approval, use the <a href="https://momodeveloper.mtn.com/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline">MTN MoMo Developer Portal <ExternalLink className="size-3" /></a> to provision the Collections subscription key, API user and API key. Start in sandbox.</p></li>
        <li className="rounded-xl bg-background/60 p-4"><strong>3. Store credentials privately.</strong><p className="mt-1 text-muted-foreground">In Lovable, open Project Settings → Secrets. Add MTN_MOMO_SUBSCRIPTION_KEY, MTN_MOMO_API_USER, MTN_MOMO_API_KEY, MTN_MOMO_ENVIRONMENT and a random MTN_MOMO_CALLBACK_SECRET. Never paste them into website text, forms or browser code.</p></li>
        <li className="rounded-xl bg-background/60 p-4"><strong>4. Ask for the server integration.</strong><p className="mt-1 text-muted-foreground">Once credentials exist, request Collections integration. It must create request-to-pay calls server-side, use an idempotency/reference ID, verify callbacks, and query final transaction status before updating a payment.</p></li>
        <li className="rounded-xl bg-background/60 p-4"><strong>5. Protect the callback.</strong><p className="mt-1 text-muted-foreground">Use the public callback route only for MTN. Require the callback secret, validate the reference and amount, and reject unsigned or duplicate callbacks. Do not expose customer or admin data there.</p></li>
        <li className="rounded-xl bg-background/60 p-4"><strong>6. Test before switching.</strong><p className="mt-1 text-muted-foreground">Test successful, failed, rejected and timed-out sandbox transactions. Keep admin verification until production callbacks and reconciliation are proven; never trust a customer-facing “success” screen.</p></li>
      </ol>
    </section>
  );
}

function AdminPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const myAccess = useServerFn(getMyAccess);
  const fetchLeads = useServerFn(listLeads);
  const fetchPayments = useServerFn(listPayments);
  const fetchSettings = useServerFn(getAdminSettings);
  const saveLead = useServerFn(updateLead);
  const removeLead = useServerFn(deleteLead);
  const savePayment = useServerFn(setPaymentStatus);
  const savePlan = useServerFn(updatePlan);
  const saveSettings = useServerFn(updateSettings);
  const saveCrypto = useServerFn(updateCryptoSettings);
  const [query, setQuery] = useState("");
  const [leadStatus, setLeadStatus] = useState("all");
  const [saving, setSaving] = useState<string | null>(null);

  const accessQuery = useQuery({ queryKey: ["my-access"], queryFn: () => myAccess() });
  const access: Access = accessQuery.isPending ? "loading" : accessQuery.data?.isAdmin ? "admin" : "denied";
  const email = accessQuery.data?.email ?? "";
  const enabled = access === "admin";
  const leadsQuery = useQuery({ queryKey: ["admin-leads"], queryFn: () => fetchLeads(), enabled });
  const paymentsQuery = useQuery({ queryKey: ["admin-payments"], queryFn: () => fetchPayments(), enabled });
  const settingsQuery = useQuery({ queryKey: ["admin-settings"], queryFn: () => fetchSettings(), enabled });

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (leadsQuery.data ?? []).filter((lead) => {
      if (leadStatus !== "all" && lead.status !== leadStatus) return false;
      return !q || [lead.name, lead.email, lead.phone, lead.company, lead.country, lead.service, lead.message].some((v) => v?.toLowerCase().includes(q));
    });
  }, [leadsQuery.data, query, leadStatus]);

  const refresh = async (key: string) => { await queryClient.invalidateQueries({ queryKey: [key] }); };
  const run = async (id: string, work: () => Promise<unknown>, key: string, success: string) => {
    setSaving(id);
    try { await work(); await refresh(key); toast.success(success); }
    catch (err) { toast.error(err instanceof Error ? err.message : "The change could not be saved."); }
    finally { setSaving(null); }
  };

  const onLeadSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const id = String(fd.get("id"));
    void run(id, () => saveLead({ data: { id, status: fd.get("status") as Lead["status"], admin_notes: String(fd.get("admin_notes") ?? "") } }), "admin-leads", "Lead updated.");
  };
  const onPayment = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = submitter?.value as "verified" | "rejected" | "awaiting_payment";
    const id = String(fd.get("id"));
    void run(id, () => savePayment({ data: { id, status, admin_notes: String(fd.get("admin_notes") ?? "") } }), "admin-payments", status === "verified" ? "Payment verified." : "Payment updated.");
  };

  const exportLeads = () => downloadCsv(`agency-leads-${new Date().toISOString().slice(0, 10)}.csv`, ["Created", "Type", "Name", "Email", "Phone", "Company", "Country", "Service", "Budget", "Timeline", "Message", "Language", "Status", "Admin notes"], filteredLeads.map((l) => [l.created_at, l.kind, l.name, l.email, l.phone, l.company, l.country, l.service, l.budget, l.timeline, l.message, l.language, l.status, l.admin_notes]));
  const exportPayments = () => downloadCsv(`agency-payments-${new Date().toISOString().slice(0, 10)}.csv`, ["Created", "Reference", "Name", "Email", "Phone", "Plan", "Amount USD", "Payer MoMo", "Transaction ID", "Status", "Verified at", "Admin notes"], (paymentsQuery.data ?? []).map((p) => [p.created_at, p.reference, p.name, p.email, p.phone, p.plan, p.amount_usd, p.payer_momo_number, p.momo_transaction_id, p.status, p.verified_at, p.admin_notes]));

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };

  if (access === "loading") return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">Checking secure access…</div>;
  if (access === "denied") return <div className="mx-auto max-w-md px-4 py-20 text-center"><h1 className="text-2xl font-bold">Admin access required</h1><p className="mt-2 text-muted-foreground">{accessQuery.isError ? "Secure access could not be checked. No customer data has been loaded." : "This account is signed in but is not the agency admin. No customer data has been loaded."}</p><Button variant="outline" className="mt-6" onClick={() => void signOut()}>Sign out</Button></div>;

  const leads = leadsQuery.data ?? [];
  const payments = paymentsQuery.data ?? [];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between"><div className="min-w-0"><h1 className="truncate text-3xl font-bold">Agency admin</h1><p className="mt-1 truncate text-sm text-muted-foreground">Signed in as {email}</p></div><Button variant="outline" className="shrink-0" onClick={() => void signOut()}><LogOut />Sign out</Button></div>
      <SetupChecklist />
      <div className="mb-6 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Leads</p><p className="mt-1 text-2xl font-bold">{leads.length}</p></div><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Awaiting verification</p><p className="mt-1 text-2xl font-bold">{payments.filter((p) => p.status === "submitted").length}</p></div><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Verified payments</p><p className="mt-1 text-2xl font-bold">{payments.filter((p) => p.status === "verified").length}</p></div></div>
      <Tabs defaultValue="leads">
        <TabsList className="grid h-auto w-full grid-cols-3"><TabsTrigger value="leads">Leads</TabsTrigger><TabsTrigger value="payments">Payments</TabsTrigger><TabsTrigger value="settings">Settings</TabsTrigger></TabsList>
        <TabsContent value="leads" className="mt-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, contact, service or message" className="pl-9" /></div><select aria-label="Filter lead status" value={leadStatus} onChange={(e) => setLeadStatus(e.target.value)} className={`${selectCls} md:w-44`}><option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="closed">Closed</option></select><Button variant="outline" onClick={exportLeads} disabled={!filteredLeads.length}><Download />Export CSV</Button></div>
          {leadsQuery.isPending ? <p>Loading leads…</p> : leadsQuery.isError ? <p role="alert" className="text-destructive">Leads could not be loaded.</p> : <div className="space-y-4">{filteredLeads.map((lead) => <LeadCard key={lead.id} lead={lead} saving={saving} onSave={onLeadSave} onDelete={(id) => { if (window.confirm("Permanently delete this lead?")) void run(id, () => removeLead({ data: { id } }), "admin-leads", "Lead deleted."); }} />)}{!filteredLeads.length && <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">No matching leads.</p>}</div>}
        </TabsContent>
        <TabsContent value="payments" className="mt-6">
          <div className="mb-5 flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Check the MoMo transaction in your own MTN account before verifying. Submitting proof never verifies a payment automatically.</p><Button variant="outline" onClick={exportPayments} disabled={!payments.length}><Download />Export CSV</Button></div>
          {paymentsQuery.isPending ? <p>Loading payments…</p> : paymentsQuery.isError ? <p role="alert" className="text-destructive">Payments could not be loaded.</p> : <div className="space-y-4">{payments.map((payment) => <PaymentCard key={payment.id} payment={payment} saving={saving} onSubmit={onPayment} />)}{!payments.length && <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">No payment requests yet.</p>}</div>}
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          {settingsQuery.isPending ? <p>Loading settings…</p> : settingsQuery.isError ? <p role="alert" className="text-destructive">Settings could not be loaded.</p> : settingsQuery.data && <SettingsPanel settings={settingsQuery.data} saving={saving} onPlan={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const slug = String(fd.get("slug")); void run(slug, () => savePlan({ data: { slug, price_usd: Number(fd.get("price_usd")), active: fd.get("active") === "on" } }), "admin-settings", "Package updated."); }} onSettings={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); void run("momo-settings", () => saveSettings({ data: { momo_number: String(fd.get("momo_number") ?? ""), momo_account_name: String(fd.get("momo_account_name") ?? ""), usd_to_rwf_rate: String(fd.get("usd_to_rwf_rate") ?? "") } }), "admin-settings", "MoMo settings updated."); }} onCrypto={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); void run("crypto-settings", () => saveCrypto({ data: { enabled: fd.get("crypto_enabled") === "on", wallet: String(fd.get("crypto_wallet") ?? "") } }), "admin-settings", "Crypto payment settings updated."); }} />}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function LeadCard({ lead, saving, onSave, onDelete }: { lead: Lead; saving: string | null; onSave: (e: FormEvent<HTMLFormElement>) => void; onDelete: (id: string) => void }) {
  return <form onSubmit={onSave} className="rounded-2xl border bg-card p-5"><input type="hidden" name="id" value={lead.id} /><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{lead.name}</h2><Badge variant="outline">{lead.kind}</Badge><Badge variant="secondary">{lead.status}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{dateFmt.format(new Date(lead.created_at))} · {lead.language.toUpperCase()}</p></div><Button type="button" variant="ghost" size="icon" aria-label={`Delete lead from ${lead.name}`} disabled={saving === lead.id} onClick={() => onDelete(lead.id)}><Trash2 /></Button></div><div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><p><a className="text-primary" href={`mailto:${lead.email}`}>{lead.email}</a></p><p>{lead.phone || "No phone"}</p><p>{lead.company || "No business name"}</p><p>{lead.country || "No country"}</p><p>{lead.service || "No service"}</p><p>{lead.budget || "No budget"} · {lead.timeline || "No timeline"}</p></div><p className="mt-4 whitespace-pre-wrap rounded-xl bg-background p-4 text-sm">{lead.message}</p><div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto]"><select name="status" defaultValue={lead.status} className={selectCls} aria-label={`Status for ${lead.name}`}><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="closed">Closed</option></select><Textarea name="admin_notes" defaultValue={lead.admin_notes ?? ""} placeholder="Private admin notes" rows={2} maxLength={5000} /><Button type="submit" disabled={saving === lead.id}>{saving === lead.id ? "Saving…" : "Save"}</Button></div></form>;
}

function PaymentCard({ payment, saving, onSubmit }: { payment: Payment; saving: string | null; onSubmit: (e: FormEvent<HTMLFormElement>) => void }) {
  const status = payment.status as PaymentStatus;
  const canVerify = canAdminSet(status, "verified", !!(payment.momo_transaction_id || payment.crypto_tx_hash));
  const canReject = canAdminSet(status, "rejected", !!(payment.momo_transaction_id || payment.crypto_tx_hash));
  return <form onSubmit={onSubmit} className="rounded-2xl border bg-card p-5"><input type="hidden" name="id" value={payment.id} /><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-mono text-lg font-bold text-primary">{payment.reference}</h2><Badge variant={status === "verified" ? "default" : "secondary"}>{status.replaceAll("_", " ")}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{dateFmt.format(new Date(payment.created_at))} · {payment.plan} · ${payment.amount_usd}</p></div>{status === "verified" && <span className="flex items-center gap-1 text-sm text-success"><CheckCircle2 className="size-4" />Manually verified</span>}</div><div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><p>{payment.name}</p><p><a className="text-primary" href={`mailto:${payment.email}`}>{payment.email}</a></p><p>{payment.phone || "No contact phone"}</p><p>Method: <strong>{payment.method === "crypto" ? `USDT · ${payment.crypto_network || "TRC20"}` : "MTN MoMo"}</strong></p>{payment.method === "crypto" ? <p className="sm:col-span-2">Crypto transaction hash: <code className="break-all text-primary">{payment.crypto_tx_hash || "Not supplied"}</code></p> : <><p>Payer MoMo: {payment.payer_momo_number || "Not supplied"}</p><p className="sm:col-span-2">MoMo transaction ID: <code className="break-all text-primary">{payment.momo_transaction_id || "Not supplied"}</code></p></>}</div>{status !== "verified" && <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]"><Textarea name="admin_notes" defaultValue={payment.admin_notes ?? ""} placeholder="Private verification notes" rows={2} maxLength={2000} /><Button type="submit" name="action" value="verified" disabled={!canVerify || saving === payment.id}>{saving === payment.id ? "Saving…" : "Verify payment"}</Button><Button type="submit" name="action" value="rejected" variant="outline" disabled={!canReject || saving === payment.id}>Reject</Button></div>}{status === "awaiting_payment" && <p className="mt-3 text-xs text-warning">Verification stays locked until the customer supplies a transaction ID.</p>}</form>;
}

function SettingsPanel({ settings, saving, onPlan, onSettings, onCrypto }: { settings: Awaited<ReturnType<typeof getAdminSettings>>; saving: string | null; onPlan: (e: FormEvent<HTMLFormElement>) => void; onSettings: (e: FormEvent<HTMLFormElement>) => void; onCrypto: (e: FormEvent<HTMLFormElement>) => void }) {
  return <div className="space-y-6"><section><h2 className="flex items-center gap-2 text-xl font-semibold"><Settings2 className="size-5" />Packages</h2><div className="mt-4 grid gap-4 md:grid-cols-3">{settings.plans.map((plan) => <form key={plan.slug} onSubmit={onPlan} className="space-y-3 rounded-xl border bg-card p-4"><input type="hidden" name="slug" value={plan.slug} /><h3 className="font-semibold capitalize">{plan.slug}</h3><div className="space-y-1.5"><Label htmlFor={`price-${plan.slug}`}>Indicative price (USD)</Label><Input id={`price-${plan.slug}`} name="price_usd" type="number" min="0" max="100000" step="0.01" defaultValue={plan.price_usd} required /></div><label className="flex items-center gap-2 text-sm"><Checkbox name="active" defaultChecked={plan.active} />Visible to customers</label><Button type="submit" variant="outline" disabled={saving === plan.slug}>{saving === plan.slug ? "Saving…" : "Save package"}</Button></form>)}</div></section><form onSubmit={onSettings} className="space-y-4 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Manual MTN MoMo destination</h2><p className="text-sm text-muted-foreground">This is the payee number customers see. It does not connect the Collections API.</p><div className="grid gap-4 sm:grid-cols-3"><div className="space-y-1.5"><Label htmlFor="momo-number">MoMo destination number</Label><Input id="momo-number" name="momo_number" defaultValue={settings.settings.momo_number} placeholder="+250788328996" /></div><div className="space-y-1.5"><Label htmlFor="momo-name">Account name</Label><Input id="momo-name" name="momo_account_name" defaultValue={settings.settings.momo_account_name} /></div><div className="space-y-1.5"><Label htmlFor="rwf-rate">USD → RWF indicative rate</Label><Input id="rwf-rate" name="usd_to_rwf_rate" inputMode="decimal" defaultValue={settings.settings.usd_to_rwf_rate} /></div></div><Button type="submit" disabled={saving === "momo-settings"}>{saving === "momo-settings" ? "Saving…" : "Save MoMo settings"}</Button></form><form onSubmit={onCrypto} className="space-y-4 rounded-xl border bg-card p-5"><div><h2 className="text-xl font-semibold">USDT · TRON (TRC20) payments</h2><p className="mt-1 text-sm text-muted-foreground">Use a receiving wallet you control. Customers will see this address only when crypto is enabled.</p></div><div className="space-y-1.5"><Label htmlFor="crypto-wallet">TRON receiving wallet address</Label><Input id="crypto-wallet" name="crypto_wallet" defaultValue={settings.crypto.wallet} placeholder="T..." maxLength={64} autoComplete="off" /></div><label className="flex items-center gap-2 text-sm"><Checkbox name="crypto_enabled" defaultChecked={settings.crypto.enabled} />Enable USDT TRC20 payments</label><p className="text-xs text-warning">Check the address and test receiving funds before enabling. Submitted hashes remain pending until you verify them independently on TRON.</p><Button type="submit" disabled={saving === "crypto-settings"}>{saving === "crypto-settings" ? "Saving…" : "Save crypto settings"}</Button></form></div>;
}