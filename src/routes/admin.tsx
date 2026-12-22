import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  KeyRound,
  LogOut,
  Search,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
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
import type { Tables } from "@/integrations/supabase/types";
import {
  deleteLead,
  generateLeadFollowUpDraft,
  getAdminSettings,
  getMyAccess,
  listLeads,
  listPayments,
  setPaymentStatus,
  updateLead,
  updatePlan,
  updateSettings,
  updateCryptoSettings,
} from "@/lib/admin.functions";
import { canAdminSet, type PaymentStatus } from "@/lib/payments";
import { downloadCsv } from "@/lib/csv";
import { pageHead } from "@/lib/seo";
import { getLeadServiceLabel, getLeadServiceOptions } from "@/lib/admin-lead-services";
import { F2PoolReadOnlyPanel } from "@/components/admin/F2PoolReadOnlyPanel";
import {
  AntPoolReadOnlyPanel,
  ViaBTCReadOnlyPanel,
} from "@/components/admin/MiningProviderReadOnlyPanels";
import { DailyMorningAdminPanel } from "@/components/admin/DailyMorningAdminPanel";
import { AdminAICopilotPanel } from "@/components/admin/AdminAICopilotPanel";
import { RevenuePricingCalculator } from "@/components/admin/RevenuePricingCalculator";
import { BusinessProfitAndAdCalculator } from "@/components/admin/BusinessProfitAndAdCalculator";
import { AutomationCentrePanel } from "@/components/admin/AutomationCentrePanel";
import { AdminPlatformModules } from "@/components/admin/AdminPlatformModules";
import { AdminMemberModuleAccess } from "@/components/admin/AdminMemberModuleAccess";
import { AdminRevenueDashboard } from "@/components/admin/AdminRevenueDashboard";
import { AdminNotificationsPanel } from "@/components/admin/AdminNotificationsPanel";
import { AdminMarketplacePayments } from "@/components/admin/AdminMarketplacePayments";
import { AdminWalletReview } from "@/components/admin/AdminWalletReview";
import {
  getApplicationFieldLabel,
  parseApplicationMessage,
  type ApplicationField,
} from "@/lib/admin-application-details";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { portal: "admin", redirect: location.href } });
    }
    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    if (roleError) {
      throw new Error("Admin access could not be verified. Please refresh and try again.");
    }
    if (isAdmin !== true) throw redirect({ to: "/" });
  },
  head: () =>
    pageHead("Agency admin", "Private lead, payment and settings administration.", {
      noindex: true,
    }),
  component: AdminPage,
});

type Access = "loading" | "denied" | "admin";
type Lead = Awaited<ReturnType<typeof listLeads>>[number];
type Payment = Awaited<ReturnType<typeof listPayments>>[number];
type AdminOrder = Tables<"orders"> & { order_items: Tables<"order_items">[] };
type JobsEmployerRegistration = {
  id: string;
  payment_reference: string;
  employer_name: string;
  employer_email: string;
  employer_phone: string | null;
  company_name: string | null;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string | null;
  registration_status: string;
  job_title: string | null;
  job_location: string | null;
  employment_type: string | null;
  job_description: string | null;
  job_requirements: string | null;
  salary_range: string | null;
  application_deadline: string | null;
  job_submitted_at: string | null;
  created_at: string;
};
const adminDb = supabase as unknown as SupabaseClient;
const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const selectCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function isFollowUpDue(lead: Lead) {
  if (lead.status !== "new" && lead.status !== "contacted") return false;
  // New leads are measured from receipt; contacted leads from the last admin update.
  const followUpAnchor =
    lead.status === "contacted" ? (lead.updated_at ?? lead.created_at) : lead.created_at;
  const ageMs = Date.now() - new Date(followUpAnchor).getTime();
  return Number.isFinite(ageMs) && ageMs >= 24 * 60 * 60 * 1000;
}

function SetupChecklist() {
  return (
    <section className="mb-8 rounded-2xl border border-warning/50 bg-warning/10 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <KeyRound className="mt-1 size-6 shrink-0 text-warning" />
        <div>
          <h2 className="text-xl font-bold">Manual payment verification checklist</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Payments are reviewed by an admin. A submitted transaction ID, hash, screenshot, or
            customer message is not proof of settlement by itself.
          </p>
        </div>
      </div>
      <ol className="mt-5 grid gap-3 text-sm md:grid-cols-2">
        <li className="rounded-xl bg-background/60 p-4">
          <strong>1. Match the payment request.</strong>
          <p className="mt-1 text-muted-foreground">
            Confirm the reference, customer email, selected package, payment method and amount due.
          </p>
        </li>
        <li className="rounded-xl bg-background/60 p-4">
          <strong>2. Verify MTN MoMo directly.</strong>
          <p className="mt-1 text-muted-foreground">
            Check the incoming payment in the receiving MTN account or official transaction history.
            Match the amount, transaction ID, payer and recipient. Do not rely on screenshots or SMS
            forwarded by the customer alone.
          </p>
        </li>
        <li className="rounded-xl bg-background/60 p-4">
          <strong>3. Verify USDT on TRON.</strong>
          <p className="mt-1 text-muted-foreground">
            Look up the transaction hash on a trusted TRON explorer. Confirm successful/confirmed
            status, the correct receiving address, USDT token contract, TRC20 network and exact
            amount.
          </p>
        </li>
        <li className="rounded-xl bg-background/60 p-4">
          <strong>4. Prevent duplicate credit.</strong>
          <p className="mt-1 text-muted-foreground">
            Check that the MoMo transaction ID or TRON transaction hash has not already been used
            for another payment request.
          </p>
        </li>
        <li className="rounded-xl bg-background/60 p-4">
          <strong>5. Record the decision.</strong>
          <p className="mt-1 text-muted-foreground">
            Add a private admin note, then select Verify payment or Reject. Only verified payments
            should unlock the paid service.
          </p>
        </li>
        <li className="rounded-xl bg-background/60 p-4">
          <strong>6. Keep a review trail.</strong>
          <p className="mt-1 text-muted-foreground">
            Use the payment reference and exported payment history for reconciliation. Never request
            or store wallet seed phrases, private keys or customer passwords.
          </p>
        </li>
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
  const [leadService, setLeadService] = useState("all");
  const [saving, setSaving] = useState<string | null>(null);

  const accessQuery = useQuery({ queryKey: ["my-access"], queryFn: () => myAccess() });
  const access: Access = accessQuery.isPending
    ? "loading"
    : accessQuery.data?.isAdmin
      ? "admin"
      : "denied";
  const email = accessQuery.data?.email ?? "";
  const enabled = access === "admin";
  const leadsQuery = useQuery({
    queryKey: ["admin-leads"],
    queryFn: () => fetchLeads(),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const jobsEmployerRegistrationsQuery = useQuery({
    queryKey: ["admin-jobs-employer-registrations"],
    queryFn: async () => {
      const { data, error } = await adminDb
        .from("jobs_employer_registrations")
        .select(
          "id, payment_reference, employer_name, employer_email, company_name, candidate_name, candidate_email, registration_status, job_title, job_location, employment_type, job_description, job_requirements, salary_range, application_deadline, job_submitted_at, created_at",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as JobsEmployerRegistration[];
    },
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const paymentsQuery = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => fetchPayments(),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const settingsQuery = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => fetchSettings(),
    enabled,
  });

  const followUpDueCount = (leadsQuery.data ?? []).filter(isFollowUpDue).length;
  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (leadsQuery.data ?? []).filter((lead) => {
      if (leadStatus === "follow-up" && !isFollowUpDue(lead)) return false;
      if (leadStatus !== "all" && leadStatus !== "follow-up" && lead.status !== leadStatus)
        return false;
      if (leadService !== "all" && lead.service !== leadService) return false;
      return (
        !q ||
        [
          lead.name,
          lead.email,
          lead.phone,
          lead.company,
          lead.country,
          lead.service,
          lead.message,
        ].some((v) => v?.toLowerCase().includes(q))
      );
    });
  }, [leadsQuery.data, query, leadStatus, leadService]);

  const refresh = async (key: string) => {
    await queryClient.invalidateQueries({ queryKey: [key] });
  };
  const run = async (id: string, work: () => Promise<unknown>, key: string, success: string) => {
    setSaving(id);
    try {
      await work();
      await refresh(key);
      toast.success(success);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The change could not be saved.");
    } finally {
      setSaving(null);
    }
  };

  const onLeadSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const id = String(fd.get("id"));
    void run(
      id,
      () =>
        saveLead({
          data: {
            id,
            status: fd.get("status") as Lead["status"],
            admin_notes: String(fd.get("admin_notes") ?? ""),
          },
        }),
      "admin-leads",
      "Lead updated.",
    );
  };
  const onPayment = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = submitter?.value as "verified" | "rejected";
    const id = String(fd.get("id"));
    void run(
      id,
      () => savePayment({ data: { id, status, admin_notes: String(fd.get("admin_notes") ?? "") } }),
      "admin-payments",
      status === "verified" ? "Payment verified." : "Payment updated.",
    );
  };

  const exportLeads = () =>
    downloadCsv(
      `agency-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Created",
        "Type",
        "Name",
        "Email",
        "Phone",
        "Company",
        "Country",
        "Service",
        "Budget",
        "Timeline",
        "Message",
        "Language",
        "Status",
        "Admin notes",
      ],
      filteredLeads.map((l) => [
        l.created_at,
        l.kind,
        l.name,
        l.email,
        l.phone,
        l.company,
        l.country,
        l.service,
        l.budget,
        l.timeline,
        l.message,
        l.language,
        l.status,
        l.admin_notes,
      ]),
    );
  const exportPayments = () =>
    downloadCsv(
      `agency-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Created",
        "Reference",
        "Name",
        "Email",
        "Phone",
        "Plan",
        "Amount USD",
        "Method",
        "Payer MoMo",
        "MoMo transaction ID",
        "Crypto network",
        "Crypto transaction hash",
        "Status",
        "Verified at",
        "Admin notes",
      ],
      (paymentsQuery.data ?? []).map((p) => [
        p.created_at,
        p.reference,
        p.name,
        p.email,
        p.phone,
        p.plan,
        p.amount_usd,
        p.method,
        p.payer_momo_number,
        p.momo_transaction_id,
        p.crypto_network,
        p.crypto_tx_hash,
        p.status,
        p.verified_at,
        p.admin_notes,
      ]),
    );

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };

  if (access === "loading")
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">
        Checking secure access…
      </div>
    );
  if (access === "denied")
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Admin access required</h1>
        <p className="mt-2 text-muted-foreground">
          {accessQuery.isError
            ? "Secure access could not be checked. No customer data has been loaded."
            : "This account is signed in but is not the agency admin. No customer data has been loaded."}
        </p>
        <Button variant="outline" className="mt-6" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    );

  const leads = leadsQuery.data ?? [];
  const payments = paymentsQuery.data ?? [];
  const verifiedPayments = payments.filter((payment) => payment.status === "verified");
  const verifiedRevenueUsd = verifiedPayments.reduce(
    (total, payment) => total + Number(payment.amount_usd || 0),
    0,
  );
  const now = new Date();
  const verifiedRevenueThisMonthUsd = verifiedPayments.reduce((total, payment) => {
    const settledAt = new Date(payment.verified_at ?? payment.updated_at ?? payment.created_at);
    return settledAt.getUTCFullYear() === now.getUTCFullYear() &&
      settledAt.getUTCMonth() === now.getUTCMonth()
      ? total + Number(payment.amount_usd || 0)
      : total;
  }, 0);
  const usd = (amount: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(amount);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold">Agency admin</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">Signed in as {email}</p>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => void signOut()}>
          <LogOut />
          Sign out
        </Button>
      </div>
      <SetupChecklist />
      <AdminNotificationsPanel
        leads={leads}
        payments={payments}
        employerRegistrations={jobsEmployerRegistrationsQuery.data ?? []}
      />
      <AdminPlatformModules />
      <AdminMemberModuleAccess />
      <div className="mb-6 flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/crypto-admin">
            Crypto Harvest Hub administration
            <ExternalLink className="ml-2 size-4" />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/crypto-mining-admin">
            Owner personal mining & contracts
            <ExternalLink className="ml-2 size-4" />
          </Link>
        </Button>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Leads</p>
          <p className="mt-1 text-2xl font-bold">{leads.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">AI Market seller applications</p>
          <p className="mt-1 text-2xl font-bold">
            {leads.filter((lead) => lead.service === "seller-onboarding").length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">AI Africa Business Hub enquiries</p>
          <p className="mt-1 text-2xl font-bold">
            {leads.filter((lead) => lead.service === "marketing").length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Follow-up due (24h+)</p>
          <p className="mt-1 text-2xl font-bold">{followUpDueCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Awaiting verification</p>
          <p className="mt-1 text-2xl font-bold">
            {payments.filter((p) => p.status === "submitted").length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Verified payments</p>
          <p className="mt-1 text-2xl font-bold">{verifiedPayments.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Verified revenue (USD)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{usd(verifiedRevenueUsd)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Gross receipts; excludes pending and rejected requests.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Verified this month (USD)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{usd(verifiedRevenueThisMonthUsd)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Based on verified/settled date.</p>
        </div>
      </div>
      <Tabs defaultValue="leads">
        {/* prettier-ignore */}
        <TabsList className="grid h-auto w-full grid-cols-3 md:grid-cols-14">
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="jobs-careers">Jobs & Careers</TabsTrigger>
          <TabsTrigger value="wallet">Wallet</TabsTrigger>
          <TabsTrigger value="crypto">Crypto providers</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="daily-morning">Daily Morning</TabsTrigger>
          <TabsTrigger value="ai-copilot">AI Copilot</TabsTrigger>
          <TabsTrigger value="pricing-ai">Pricing AI</TabsTrigger>
          <TabsTrigger value="automation">Automation</TabsTrigger>
          <TabsTrigger value="global-growth">Global Growth</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="business-calculators">Profit & Ads</TabsTrigger>
        </TabsList>
        <TabsContent value="wallet" className="mt-6">
          <AdminWalletReview />
        </TabsContent>
        <TabsContent value="automation" className="mt-6">
          <AutomationCentrePanel />
        </TabsContent>
        {/* prettier-ignore */}
        <TabsContent value="global-growth" className="mt-6">
          <section className="grid gap-5 lg:grid-cols-2">
            <article className="rounded-2xl border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <Sparkles className="size-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Global Campaign Centre</h2>
                  <p className="text-sm text-muted-foreground">
                    Create worldwide advertising campaigns in English, French and Kinyarwanda.
                  </p>
                </div>
              </div>
              <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                <li>
                  Prepare campaign briefs, audience targeting and channel-specific ad copy.
                </li>
                <li>Review and copy campaign drafts before publishing.</li>
                <li>
                  Paid distribution still requires an approved Meta/Google ad account and
                  advertiser budget.
                </li>
              </ul>
              <Button asChild className="mt-5 w-full">
                <Link to="/campaign-centre">
                  Open Global Campaign Centre{" "}
                  <ExternalLink className="ml-2 size-4" />
                </Link>
              </Button>
            </article>
            <article className="rounded-2xl border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <Globe2 className="size-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Global Discovery</h2>
                  <p className="text-sm text-muted-foreground">
                    Access worldwide mining and opportunity discovery from the admin workspace.
                  </p>
                </div>
              </div>
              <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Open the unified opportunity and mining catalogue for members.</li>
                <li>Daily source checks record whether configured provider websites respond.</li>
                <li>
                  Website reachability is not proof of reward availability, eligibility or payout;
                  verify before approving credits.
                </li>
              </ul>
              <Button asChild variant="outline" className="mt-5 w-full">
                <Link to="/unified-mining-center">
                  Open Global Discovery & Unified Mining{" "}
                  <ExternalLink className="ml-2 size-4" />
                </Link>
              </Button>
            </article>
          </section>
        </TabsContent>
        <TabsContent value="revenue" className="mt-6">
          <AdminRevenueDashboard payments={verifiedPayments} />
        </TabsContent>
        <TabsContent value="business-calculators" className="mt-6">
          <BusinessProfitAndAdCalculator />
        </TabsContent>
        <TabsContent value="leads" className="mt-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, contact, service or message"
                className="pl-9"
              />
            </div>
            <select
              aria-label="Filter lead status"
              value={leadStatus}
              onChange={(e) => setLeadStatus(e.target.value)}
              className={`${selectCls} md:w-44`}
            >
              <option value="all">All statuses</option>
              <option value="follow-up">Needs follow-up (24h+)</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="qualified">Qualified</option>
              <option value="closed">Closed</option>
            </select>
            <select
              aria-label="Filter lead service"
              value={leadService}
              onChange={(e) => setLeadService(e.target.value)}
              className={`${selectCls} md:w-52`}
            >
              <option value="all">All services</option>
              {getLeadServiceOptions((leadsQuery.data ?? []).map((lead) => lead.service)).map(
                (service) => (
                  <option key={service} value={service}>
                    {getLeadServiceLabel(service)}
                  </option>
                ),
              )}
            </select>
            <Button variant="outline" onClick={exportLeads} disabled={!filteredLeads.length}>
              <Download />
              Export CSV
            </Button>
          </div>
          {leadsQuery.isPending ? (
            <p>Loading leads…</p>
          ) : leadsQuery.isError ? (
            <p role="alert" className="text-destructive">
              Leads could not be loaded.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredLeads.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  saving={saving}
                  onSave={onLeadSave}
                  onDelete={(id) => {
                    if (window.confirm("Permanently delete this lead?"))
                      void run(
                        id,
                        () => removeLead({ data: { id } }),
                        "admin-leads",
                        "Lead deleted.",
                      );
                  }}
                />
              ))}
              {!filteredLeads.length && (
                <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                  No matching leads.
                </p>
              )}
            </div>
          )}
        </TabsContent>
        <TabsContent value="payments" className="mt-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Check the MoMo transaction in your own MTN account before verifying. Submitting proof
              never verifies a payment automatically.
            </p>
            <Button variant="outline" onClick={exportPayments} disabled={!payments.length}>
              <Download />
              Export CSV
            </Button>
          </div>
          {paymentsQuery.isPending ? (
            <p>Loading payments…</p>
          ) : paymentsQuery.isError ? (
            <p role="alert" className="text-destructive">
              Payments could not be loaded.
            </p>
          ) : (
            <div className="space-y-4">
              {payments.map((payment) => (
                <PaymentCard
                  key={payment.id}
                  payment={payment}
                  saving={saving}
                  onSubmit={onPayment}
                />
              ))}
              {!payments.length && (
                <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                  No payment requests yet.
                </p>
              )}
            </div>
          )}
        </TabsContent>
        <TabsContent value="jobs-careers" className="mt-6">
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold">Employer registrations and submitted jobs</h2>
              <p className="text-sm text-muted-foreground">
                The employer's one-time USD 1 registration payment is reviewed in the Payments tab.
                Candidate applications remain free.
              </p>
            </div>
            {jobsEmployerRegistrationsQuery.isPending ? (
              <p>Loading employer registrations…</p>
            ) : jobsEmployerRegistrationsQuery.isError ? (
              <p role="alert" className="text-destructive">
                Employer registrations could not be loaded.
              </p>
            ) : (
              <div className="space-y-4">
                {(jobsEmployerRegistrationsQuery.data ?? []).map((registration) => (
                  <article
                    key={registration.id}
                    className="space-y-3 rounded-xl border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">
                        {registration.job_title ?? "Job details not submitted yet"}
                      </h3>
                      <Badge
                        variant={
                          registration.registration_status === "submitted" ? "default" : "secondary"
                        }
                      >
                        {registration.registration_status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Payment: {registration.payment_reference} · $1 USD · Employer:{" "}
                      {registration.employer_name} ({registration.employer_email})
                    </p>
                    <p className="text-sm">
                      Selected candidate: <strong>{registration.candidate_name}</strong> ·{" "}
                      {registration.candidate_email}
                    </p>
                    {registration.company_name && (
                      <p className="text-sm">Company: {registration.company_name}</p>
                    )}
                    {registration.job_location && (
                      <p className="text-sm">Location: {registration.job_location}</p>
                    )}
                    {registration.employment_type && (
                      <p className="text-sm">
                        Employment: {registration.employment_type.replaceAll("_", " ")}
                      </p>
                    )}
                    {registration.job_description && (
                      <div>
                        <h4 className="text-sm font-semibold">Job description</h4>
                        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                          {registration.job_description}
                        </p>
                      </div>
                    )}
                    {registration.job_requirements && (
                      <div>
                        <h4 className="text-sm font-semibold">Requirements</h4>
                        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                          {registration.job_requirements}
                        </p>
                      </div>
                    )}
                    {registration.salary_range && (
                      <p className="text-sm">Salary range: {registration.salary_range}</p>
                    )}
                    {registration.application_deadline && (
                      <p className="text-sm">Deadline: {registration.application_deadline}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Submitted:{" "}
                      {registration.job_submitted_at
                        ? dateFmt.format(new Date(registration.job_submitted_at))
                        : "—"}
                    </p>
                  </article>
                ))}
                {!jobsEmployerRegistrationsQuery.data?.length && (
                  <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                    No employer registrations yet.
                  </p>
                )}
              </div>
            )}
          </section>
        </TabsContent>
        <TabsContent value="orders" className="mt-6">
          <OrdersPanel />
        </TabsContent>
        <TabsContent value="crypto" className="mt-6 space-y-6">
          <F2PoolReadOnlyPanel />
          <ViaBTCReadOnlyPanel />
          <AntPoolReadOnlyPanel />
          <CryptoProvidersPanel />
        </TabsContent>
        <TabsContent value="daily-morning" className="mt-6">
          <DailyMorningAdminPanel />
        </TabsContent>
        <TabsContent value="ai-copilot" className="mt-6">
          <AdminAICopilotPanel />
        </TabsContent>
        <TabsContent value="pricing-ai" className="mt-6">
          <RevenuePricingCalculator />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          {settingsQuery.isPending ? (
            <p>Loading settings…</p>
          ) : settingsQuery.isError ? (
            <p role="alert" className="text-destructive">
              Settings could not be loaded.
            </p>
          ) : (
            settingsQuery.data && (
              <SettingsPanel
                settings={settingsQuery.data}
                saving={saving}
                onPlan={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const slug = String(fd.get("slug"));
                  void run(
                    slug,
                    () =>
                      savePlan({
                        data: {
                          slug,
                          price_usd: Number(fd.get("price_usd")),
                          active: fd.get("active") === "on",
                        },
                      }),
                    "admin-settings",
                    "Package updated.",
                  );
                }}
                onSettings={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  void run(
                    "momo-settings",
                    () =>
                      saveSettings({
                        data: {
                          momo_number: String(fd.get("momo_number") ?? ""),
                          momo_account_name: String(fd.get("momo_account_name") ?? ""),
                          usd_to_rwf_rate: String(fd.get("usd_to_rwf_rate") ?? ""),
                        },
                      }),
                    "admin-settings",
                    "MoMo settings updated.",
                  );
                }}
                onCrypto={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  void run(
                    "crypto-settings",
                    () =>
                      saveCrypto({
                        data: {
                          enabled: fd.get("crypto_enabled") === "on",
                          wallet: String(fd.get("crypto_wallet") ?? ""),
                        },
                      }),
                    "admin-settings",
                    "Crypto payment settings updated.",
                  );
                }}
              />
            )
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

type CryptoProvider = {
  id: string;
  title: string;
  category: string;
  official_url: string;
  geography: string | null;
  eligibility: string | null;
  fees_note: string | null;
  payout_conditions: string | null;
  supported_devices: string | null;
  reward_details: string | null;
  risk_level: string;
  verification_status: string;
};

function CryptoProvidersPanel() {
  const queryClient = useQueryClient();
  const providersQuery = useQuery({
    queryKey: ["admin-crypto-providers"],
    queryFn: async (): Promise<CryptoProvider[]> => {
      const { data, error } = await supabase
        .from("crypto_opportunities")
        .select(
          "id,title,category,official_url,geography,eligibility,fees_note,payout_conditions,supported_devices,reward_details,risk_level,verification_status",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const [savingProvider, setSavingProvider] = useState<string | null>(null);

  const saveProvider = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    const id = String(fd.get("id"));
    const status = String(fd.get("verification_status"));
    const risk = String(fd.get("risk_level"));
    setSavingProvider(id);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Admin session expired. Sign in again.");
      const update: Record<string, unknown> = {
        verification_status: status,
        risk_level: risk,
        eligibility: String(fd.get("eligibility") ?? "").trim() || null,
        geography: String(fd.get("geography") ?? "").trim() || null,
        fees_note: String(fd.get("fees_note") ?? "").trim() || null,
        payout_conditions: String(fd.get("payout_conditions") ?? "").trim() || null,
        supported_devices: String(fd.get("supported_devices") ?? "").trim() || null,
        reward_details: String(fd.get("reward_details") ?? "").trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (status === "verified") {
        update.verified_at = new Date().toISOString();
        update.last_verified_at = new Date().toISOString();
        update.verified_by = auth.user.id;
      } else {
        update.verified_at = null;
        update.verified_by = null;
      }
      const { error } = await supabase.from("crypto_opportunities").update(update).eq("id", id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["admin-crypto-providers"] });
      toast.success(
        status === "verified" ? "Provider verified and published." : "Provider review saved.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Provider could not be updated.");
    } finally {
      setSavingProvider(null);
    }
  };

  const providers = providersQuery.data ?? [];
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Crypto provider verification</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Only providers marked verified are visible to members. Confirm official terms, Rwanda
          eligibility, hardware, fees and payout rules before publishing. A verified provider is not
          a guarantee of profit or payment.
        </p>
        <p className="mt-2 text-sm">
          Total: <strong>{providers.length}</strong> · Pending:{" "}
          <strong>{providers.filter((p) => p.verification_status === "pending").length}</strong> ·
          Published:{" "}
          <strong>{providers.filter((p) => p.verification_status === "verified").length}</strong>
        </p>
      </div>
      {providersQuery.isPending ? (
        <p>Loading providers…</p>
      ) : providersQuery.isError ? (
        <p role="alert" className="text-destructive">
          Providers could not be loaded. Check admin role and RLS policies.
        </p>
      ) : (
        providers.map((provider) => (
          <form
            key={provider.id}
            onSubmit={saveProvider}
            className="space-y-3 rounded-2xl border bg-card p-5"
          >
            <input type="hidden" name="id" value={provider.id} />
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{provider.title}</h3>
                <a
                  href={provider.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-primary underline"
                >
                  {provider.official_url}
                </a>
                <p className="mt-1 text-xs text-muted-foreground">
                  {provider.category.replaceAll("_", " ")}
                </p>
              </div>
              <Badge
                variant={provider.verification_status === "verified" ? "default" : "secondary"}
              >
                {provider.verification_status}
              </Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Verification status</Label>
                <select
                  name="verification_status"
                  defaultValue={provider.verification_status}
                  className={selectCls}
                >
                  <option value="pending">Pending review</option>
                  <option value="verified">Verified / publish</option>
                  <option value="rejected">Rejected</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Risk level</Label>
                <select name="risk_level" defaultValue={provider.risk_level} className={selectCls}>
                  <option value="unverified">Unverified</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Eligibility</Label>
                <Textarea
                  name="eligibility"
                  defaultValue={provider.eligibility ?? ""}
                  rows={2}
                  maxLength={3000}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Geography / Rwanda availability</Label>
                <Textarea
                  name="geography"
                  defaultValue={provider.geography ?? ""}
                  rows={2}
                  maxLength={3000}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Fees</Label>
                <Textarea
                  name="fees_note"
                  defaultValue={provider.fees_note ?? ""}
                  rows={2}
                  maxLength={3000}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Payout conditions</Label>
                <Textarea
                  name="payout_conditions"
                  defaultValue={provider.payout_conditions ?? ""}
                  rows={2}
                  maxLength={3000}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Required devices / hardware</Label>
                <Input
                  name="supported_devices"
                  defaultValue={provider.supported_devices ?? ""}
                  maxLength={1000}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Integration / API notes</Label>
                <Textarea
                  name="reward_details"
                  defaultValue={provider.reward_details ?? ""}
                  rows={2}
                  maxLength={3000}
                />
              </div>
            </div>
            <Button type="submit" disabled={savingProvider === provider.id}>
              {savingProvider === provider.id ? "Saving…" : "Save provider review"}
            </Button>
          </form>
        ))
      )}
      {!providersQuery.isPending && !providersQuery.isError && providers.length === 0 && (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          No providers have been added yet.
        </p>
      )}
    </section>
  );
}

// prettier-ignore
function OrdersPanel() {
  const queryClient = useQueryClient();
  const [savingOrder, setSavingOrder] = useState<string | null>(null);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [filter, setFilter] = useState("all");

  const createQuotedOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingOrder(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    const quantity = Number(values.get("quantity"));
    const unitPrice = Number(values.get("unit_price"));
    const customerName = String(values.get("customer_name") ?? "").trim();
    const customerEmail = String(values.get("customer_email") ?? "").trim().toLowerCase();
    const customerPhone = String(values.get("customer_phone") ?? "").trim();
    const service = String(values.get("service") ?? "").trim();
    const description = String(values.get("description") ?? "").trim();
    const currency = String(values.get("currency") ?? "USD");
    if (
      !customerName ||
      !customerEmail ||
      !service ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0 ||
      !["USD", "RWF"].includes(currency)
    ) {
      toast.error("Enter valid customer details, quantity and an agreed positive price.");
      setCreatingOrder(false);
      return;
    }
    try {
      const orderNumber = `RAS-ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const { error } = await supabase.from("orders").insert({
        order_number: orderNumber,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone || null,
        service,
        description: description || null,
        quantity,
        unit_price: unitPrice,
        total_amount: quantity * unitPrice,
        currency,
        status: "pending",
      });
      if (error) throw error;
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(`Order ${orderNumber} created. It is still pending confirmation.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order could not be created.");
    } finally {
      setCreatingOrder(false);
    }
  };
  // Admin RLS policies remain the authority; this panel uses the signed-in Supabase session.
  const ordersQuery = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async (): Promise<AdminOrder[]> => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      const orders = data ?? [];
      const orderIds = orders.map((order) => order.id);
      const { data: items, error: itemsError } = orderIds.length
        ? await supabase.from("order_items").select("*").in("order_id", orderIds)
        : { data: [], error: null };
      if (itemsError) throw itemsError;
      return orders.map((order) => ({
        ...order,
        order_items: (items ?? []).filter((item) => item.order_id === order.id),
      }));
    },
  });
  const updateOrder = async (id: string, status: string, notes: string) => {
    setSavingOrder(id);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status, admin_notes: notes, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success("Order updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order could not be updated.");
    } finally {
      setSavingOrder(null);
    }
  };
  const orders = (ordersQuery.data ?? []).filter((o) => filter === "all" || o.status === filter);
  return (
    <section className="space-y-4">
      <AdminMarketplacePayments />
      <form
        onSubmit={createQuotedOrder}
        className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <h2 className="text-lg font-semibold">Create an agreed customer order</h2>
          <p className="text-sm text-muted-foreground">
            Use only after the customer has accepted a written scope and price. Creating an order
            does not verify payment or add revenue.
          </p>
        </div>
        <Input name="customer_name" placeholder="Customer name" maxLength={100} required />
        <Input
          name="customer_email"
          type="email"
          placeholder="Customer email"
          maxLength={255}
          required
        />
        <Input
          name="customer_phone"
          type="tel"
          placeholder="Phone (optional)"
          maxLength={40}
        />
        <Input name="service" placeholder="Agreed service" maxLength={160} required />
        <textarea
          name="description"
          placeholder="Scope, deliverables and agreed terms (optional)"
          maxLength={3000}
          rows={3}
          className={selectCls + " h-auto py-2 sm:col-span-2"}
        />
        <Input
          name="quantity"
          type="number"
          min="1"
          max="10000"
          step="1"
          defaultValue="1"
          required
        />
        <Input
          name="unit_price"
          type="number"
          min="0.01"
          max="1000000"
          step="0.01"
          placeholder="Agreed unit price"
          required
        />
        <select name="currency" defaultValue="USD" className={selectCls}>
          <option value="USD">USD</option>
          <option value="RWF">RWF</option>
        </select>
        <Button type="submit" disabled={creatingOrder} className="sm:col-span-2">
          {creatingOrder ? "Creating order…" : "Create pending order"}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Customer orders</h2>
          <p className="text-sm text-muted-foreground">
            Orders are loaded using the signed-in admin session and protected by Supabase RLS.
          </p>
        </div>
        <select
          aria-label="Filter orders"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className={selectCls}
        >
          <option value="all">All orders</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      {ordersQuery.isPending ? (
        <p>Loading orders…</p>
      ) : ordersQuery.isError ? (
        <p role="alert" className="text-destructive">
          Orders could not be loaded. Check the admin role and Supabase policies.
        </p>
      ) : (
        orders.map((order) => (
          <article key={order.id} className="rounded-2xl border bg-card p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-mono font-bold text-primary">{order.order_number}</h3>
                <p className="text-sm text-muted-foreground">
                  {dateFmt.format(new Date(order.created_at))}
                </p>
              </div>
              <Badge variant="secondary">{String(order.status).replaceAll("_", " ")}</Badge>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p>
                <strong>Customer:</strong> {order.customer_name}
              </p>
              <p>
                <strong>Email:</strong> {order.customer_email || "—"}
              </p>
              <p>
                <strong>Phone:</strong> {order.customer_phone || "—"}
              </p>
              <p>
                <strong>Service:</strong> {order.service}
              </p>
              <p>
                <strong>Total:</strong> {order.currency || "USD"}{" "}
                {Number(order.total_amount || 0).toFixed(2)}
              </p>
              <p>
                <strong>Quantity:</strong> {order.quantity}
              </p>
            </div>
            {order.description && (
              <p className="rounded-lg bg-background p-3 text-sm whitespace-pre-wrap">
                {order.description}
              </p>
            )}
            {Array.isArray(order.order_items) && order.order_items.length > 0 && (
              <div className="text-sm">
                <strong>Items</strong>
                <ul className="mt-1 list-disc pl-5">
                  {order.order_items.map((item) => (
                    <li key={item.id}>
                      {item.item_name} × {item.quantity} — {Number(item.line_total || 0).toFixed(2)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <form
              className="grid gap-3 sm:grid-cols-[180px_1fr_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void updateOrder(
                  order.id,
                  String(fd.get("status")),
                  String(fd.get("admin_notes") ?? ""),
                );
              }}
            >
              <select
                name="status"
                defaultValue={order.status}
                aria-label={`Order status for ${order.order_number}`}
                className={selectCls}
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <Input
                name="admin_notes"
                defaultValue={order.admin_notes ?? ""}
                placeholder="Private admin notes"
                maxLength={2000}
              />
              <Button type="submit" disabled={savingOrder === order.id}>
                {savingOrder === order.id ? "Saving…" : "Update order"}
              </Button>
            </form>
          </article>
        ))
      )}
      {!ordersQuery.isPending && !ordersQuery.isError && !orders.length && (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          No orders match this filter.
        </p>
      )}
    </section>
  );
}

function LeadCard({
  lead,
  saving,
  onSave,
  onDelete,
}: {
  lead: Lead;
  saving: string | null;
  onSave: (e: FormEvent<HTMLFormElement>) => void;
  onDelete: (id: string) => void;
}) {
  const applicationDetails =
    lead.service === "seller-onboarding" || lead.service === "jobs-careers"
      ? parseApplicationMessage(lead.message)
      : null;
  const createFollowUp = useServerFn(generateLeadFollowUpDraft);
  const [draft, setDraft] = useState("");
  const [draftProvider, setDraftProvider] = useState("");
  const [drafting, setDrafting] = useState(false);

  const createDraft = async () => {
    setDrafting(true);
    setDraft("");
    try {
      const result = await createFollowUp({ data: { id: lead.id } });
      if (result.ok) {
        setDraft(result.draft);
        setDraftProvider(result.provider);
      } else {
        toast.error(
          result.error === "not_configured"
            ? "Configure Gemini or OpenRouter on the server to enable AI drafts."
            : result.error === "rate_limited"
              ? "AI draft limit reached. Wait one minute and try again."
              : result.error === "lead_not_found"
                ? "This lead could not be found."
                : "Could not create a follow-up draft.",
        );
      }
    } catch {
      toast.error("Could not create a follow-up draft. Check your admin session and try again.");
    } finally {
      setDrafting(false);
    }
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      toast.success("Draft copied. Review it before sending.");
    } catch {
      toast.error("Clipboard access is unavailable. Select and copy the draft manually.");
    }
  };

  return (
    <form onSubmit={onSave} className="rounded-2xl border bg-card p-5">
      <input type="hidden" name="id" value={lead.id} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{lead.name}</h2>
            <Badge variant="outline">{lead.kind}</Badge>
            {lead.service === "seller-onboarding" && (
              <Badge variant="default">Seller application</Badge>
            )}
            {lead.service === "jobs-careers" && <Badge variant="default">Jobs &amp; Careers</Badge>}
            <Badge variant="secondary">{lead.status}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {dateFmt.format(new Date(lead.created_at))} · {lead.language.toUpperCase()}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete lead from ${lead.name}`}
          disabled={saving === lead.id}
          onClick={() => onDelete(lead.id)}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <a className="text-primary" href={`mailto:${lead.email}`}>
            {lead.email}
          </a>
        </p>
        <p>{lead.phone || "No phone"}</p>
        <p>{lead.company || "No business name"}</p>
        <p>{lead.country || "No country"}</p>
        <p>{lead.service || "No service"}</p>
        <p>
          {lead.budget || "No budget"} · {lead.timeline || "No timeline"}
        </p>
      </div>
      {lead.service === "jobs-careers" && (
        <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <strong>Candidate review checklist</strong>
          <p className="mt-1 text-muted-foreground">
            Review the candidate’s skills, experience, location, availability and contact details.
            This is an application enquiry only; it does not promise a vacancy, interview or job
            offer.
          </p>
        </div>
      )}
      {lead.service === "seller-onboarding" && (
        <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <strong>Seller review checklist</strong>
          <p className="mt-1 text-muted-foreground">
            Confirm the applicant’s business identity, service category, portfolio or work samples,
            country, delivery terms and support contact before considering onboarding. This enquiry
            does not grant seller access or approve products automatically.
          </p>
        </div>
      )}
      {applicationDetails && Object.keys(applicationDetails.fields).length > 0 ? (
        <section className="mt-4 rounded-xl border bg-background p-4 text-sm">
          <h3 className="font-semibold">
            {lead.service === "jobs-careers"
              ? "Candidate application details"
              : "Seller application details"}
          </h3>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {Object.entries(applicationDetails.fields).map(([key, value]) => (
              <div key={key} className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">
                  {getApplicationFieldLabel(key as ApplicationField)}
                </dt>
                <dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {applicationDetails.message && (
            <div className="mt-4 border-t pt-3">
              <h4 className="text-xs font-semibold text-muted-foreground">Additional message</h4>
              <p className="mt-1 whitespace-pre-wrap">{applicationDetails.message}</p>
            </div>
          )}
        </section>
      ) : (
        <p className="mt-4 whitespace-pre-wrap rounded-xl bg-background p-4 text-sm">
          {lead.message}
        </p>
      )}
      <section className="mt-4 rounded-xl border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">AI follow-up draft</p>
            <p className="text-xs text-muted-foreground">
              Creates a draft only. Nothing is sent automatically.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={drafting}
            onClick={() => void createDraft()}
          >
            <Sparkles className="mr-2 size-4" />
            {drafting ? "Creating…" : "Generate draft"}
          </Button>
        </div>
        {draft && (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-muted-foreground">Generated with {draftProvider}</p>
            <Textarea
              aria-label={`AI follow-up draft for ${lead.name}`}
              value={draft}
              readOnly
              rows={5}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => void copyDraft()}>
              <Copy className="mr-2 size-4" />
              Copy draft
            </Button>
          </div>
        )}
      </section>
      <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto]">
        <select
          name="status"
          defaultValue={lead.status}
          className={selectCls}
          aria-label={`Status for ${lead.name}`}
        >
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="qualified">Qualified</option>
          <option value="closed">Closed</option>
        </select>
        <Textarea
          name="admin_notes"
          defaultValue={lead.admin_notes ?? ""}
          placeholder="Private admin notes"
          rows={2}
          maxLength={5000}
        />
        <Button type="submit" disabled={saving === lead.id}>
          {saving === lead.id ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function PaymentCard({
  payment,
  saving,
  onSubmit,
}: {
  payment: Payment;
  saving: string | null;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const status = payment.status as PaymentStatus;
  const canVerify = canAdminSet(
    status,
    "verified",
    !!(payment.momo_transaction_id || payment.crypto_tx_hash),
  );
  const canReject = canAdminSet(
    status,
    "rejected",
    !!(payment.momo_transaction_id || payment.crypto_tx_hash),
  );
  return (
    <form onSubmit={onSubmit} className="rounded-2xl border bg-card p-5">
      <input type="hidden" name="id" value={payment.id} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono text-lg font-bold text-primary">{payment.reference}</h2>
            <Badge variant={status === "verified" ? "default" : "secondary"}>
              {status.replaceAll("_", " ")}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {dateFmt.format(new Date(payment.created_at))} · {payment.plan} · ${payment.amount_usd}
          </p>
        </div>
        {status === "verified" && (
          <span className="flex items-center gap-1 text-sm text-success">
            <CheckCircle2 className="size-4" />
            Manually verified
          </span>
        )}
      </div>
      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <p>{payment.name}</p>
        <p>
          <a className="text-primary" href={`mailto:${payment.email}`}>
            {payment.email}
          </a>
        </p>
        <p>{payment.phone || "No contact phone"}</p>
        <p>
          Method:{" "}
          <strong>
            {payment.method === "crypto"
              ? `USDT · ${payment.crypto_network || "TRC20"}`
              : "MTN MoMo"}
          </strong>
        </p>
        {payment.method === "crypto" ? (
          <p className="sm:col-span-2">
            Crypto transaction hash:{" "}
            <code className="break-all text-primary">
              {payment.crypto_tx_hash || "Not supplied"}
            </code>
          </p>
        ) : (
          <>
            <p>Payer MoMo: {payment.payer_momo_number || "Not supplied"}</p>
            <p className="sm:col-span-2">
              MoMo transaction ID:{" "}
              <code className="break-all text-primary">
                {payment.momo_transaction_id || "Not supplied"}
              </code>
            </p>
          </>
        )}
      </div>
      {status !== "verified" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <Textarea
            name="admin_notes"
            defaultValue={payment.admin_notes ?? ""}
            placeholder="Private verification notes"
            rows={2}
            maxLength={2000}
          />
          <Button
            type="submit"
            name="action"
            value="verified"
            disabled={!canVerify || saving === payment.id}
          >
            {saving === payment.id ? "Saving…" : "Verify payment"}
          </Button>
          <Button
            type="submit"
            name="action"
            value="rejected"
            variant="outline"
            disabled={!canReject || saving === payment.id}
          >
            Reject
          </Button>
        </div>
      )}
      {status === "awaiting_payment" && (
        <p className="mt-3 text-xs text-warning">
          Verification stays locked until the customer supplies a transaction ID.
        </p>
      )}
    </form>
  );
}

function SettingsPanel({
  settings,
  saving,
  onPlan,
  onSettings,
  onCrypto,
}: {
  settings: Awaited<ReturnType<typeof getAdminSettings>>;
  saving: string | null;
  onPlan: (e: FormEvent<HTMLFormElement>) => void;
  onSettings: (e: FormEvent<HTMLFormElement>) => void;
  onCrypto: (e: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="space-y-6">
      <section>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Settings2 className="size-5" />
          Packages
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {settings.plans.map((plan) => (
            <form
              key={plan.slug}
              onSubmit={onPlan}
              className="space-y-3 rounded-xl border bg-card p-4"
            >
              <input type="hidden" name="slug" value={plan.slug} />
              <h3 className="font-semibold capitalize">{plan.slug}</h3>
              <div className="space-y-1.5">
                <Label htmlFor={`price-${plan.slug}`}>Indicative price (USD)</Label>
                <Input
                  id={`price-${plan.slug}`}
                  name="price_usd"
                  type="number"
                  min="0"
                  max="100000"
                  step="0.01"
                  defaultValue={plan.price_usd}
                  required
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="active" defaultChecked={plan.active} />
                Visible to customers
              </label>
              <Button type="submit" variant="outline" disabled={saving === plan.slug}>
                {saving === plan.slug ? "Saving…" : "Save package"}
              </Button>
            </form>
          ))}
        </div>
      </section>
      <form onSubmit={onSettings} className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="text-xl font-semibold">Manual MTN MoMo destination</h2>
        <p className="text-sm text-muted-foreground">
          This is the payee number customers see. It does not connect the Collections API.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="momo-number">MoMo destination number</Label>
            <Input
              id="momo-number"
              name="momo_number"
              defaultValue={settings.settings.momo_number}
              placeholder="+250788328996"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="momo-name">Account name</Label>
            <Input
              id="momo-name"
              name="momo_account_name"
              defaultValue={settings.settings.momo_account_name}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rwf-rate">USD → RWF indicative rate</Label>
            <Input
              id="rwf-rate"
              name="usd_to_rwf_rate"
              inputMode="decimal"
              defaultValue={settings.settings.usd_to_rwf_rate}
            />
          </div>
        </div>
        <Button type="submit" disabled={saving === "momo-settings"}>
          {saving === "momo-settings" ? "Saving…" : "Save MoMo settings"}
        </Button>
      </form>
      <form onSubmit={onCrypto} className="space-y-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-xl font-semibold">USDT · TRON (TRC20) payments</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use a receiving wallet you control. Customers will see this address only when crypto is
            enabled.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="crypto-wallet">TRON receiving wallet address</Label>
          <Input
            id="crypto-wallet"
            name="crypto_wallet"
            defaultValue={settings.crypto.wallet}
            placeholder="T..."
            maxLength={64}
            autoComplete="off"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox name="crypto_enabled" defaultChecked={settings.crypto.enabled} />
          Enable USDT TRC20 payments
        </label>
        <p className="text-xs text-warning">
          Check the address and test receiving funds before enabling. Submitted hashes remain
          pending until you verify them independently on TRON.
        </p>
        <Button type="submit" disabled={saving === "crypto-settings"}>
          {saving === "crypto-settings" ? "Saving…" : "Save crypto settings"}
        </Button>
      </form>
    </div>
  );
}
