import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  CircleDollarSign,
  FileCheck2,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listAdminMiningData } from "@/lib/crypto-mining.functions";
import { pageHead } from "@/lib/seo";
import { MiningControlSecurityPanel } from "@/components/admin/MiningControlSecurityPanel";
import { OwnerPersonalMiningPanel } from "@/components/admin/OwnerPersonalMiningPanel";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/crypto-mining-admin")({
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
    pageHead(
      "Crypto Harvest Hub — Admin Oversight",
      "Read-only mining oversight, security controls, member activity and historical records.",
      { noindex: true },
    ),
  component: MiningContractsAdminPage,
});

type AdminData = Awaited<ReturnType<typeof listAdminMiningData>>;
const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

function MiningContractsAdminPage() {
  const fetchData = useServerFn(listAdminMiningData);
  const dataQuery = useQuery<AdminData>({
    queryKey: ["admin-crypto-mining"],
    queryFn: () => fetchData(),
    retry: false,
  });
  const data = dataQuery.data;

  if (dataQuery.isPending) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-16">
        Checking administrator permissions…
      </main>
    );
  }

  if (dataQuery.isError || !data) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-2xl font-bold">Mining admin dashboard could not load</h1>
        <p className="text-muted-foreground">
          Administrator access or read-only mining records could not be verified. No changes have
          been made to mining contracts, payments, member balances or payouts.
        </p>
        {dataQuery.error instanceof Error && (
          <div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">
            {dataQuery.error.message}
          </div>
        )}
        <Button onClick={() => void dataQuery.refetch()} disabled={dataQuery.isFetching}>
          {dataQuery.isFetching ? "Checking…" : "Try again"}
        </Button>
      </main>
    );
  }

  const pendingRequests = data.requests.filter((item) => item.status === "pending_review").length;
  const pendingPayments = data.payments.filter((item) => item.status === "submitted").length;
  const totalRevenue = data.revenue.reduce((sum, item) => sum + item.platform_revenue_usd, 0);
  const verifiedClaims = data.claims.filter((item) => item.status === "verified").length;
  const pendingClaims = data.claims.filter((item) => item.status === "pending").length;

  const metrics = [
    { label: "Historical contract records", value: data.contracts.length, icon: FileCheck2 },
    { label: "Legacy requests (read-only)", value: data.requests.length, icon: Users },
    { label: "Legacy payment records", value: data.payments.length, icon: Wallet },
    {
      label: "Historical platform revenue records",
      value: money(totalRevenue),
      icon: CircleDollarSign,
    },
    { label: "Member devices", value: data.devices.length, icon: Users },
    { label: "Verified opportunity claims", value: verifiedClaims, icon: FileCheck2 },
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Crypto Harvest Hub — Admin Oversight</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-only operational visibility and account security controls.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/crypto-contracts">
            <ArrowLeft className="mr-2 size-4" />
            Provider directory
          </Link>
        </Button>
      </header>

      <MiningControlSecurityPanel />
      <OwnerPersonalMiningPanel />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className="size-4" />
              {label}
            </div>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">Member-owned provider model</h2>
            <p className="text-sm text-muted-foreground">
              Members must open and fund their own provider accounts directly. The agency does not
              collect provider contract payments, register agency-owned member contracts, or
              activate
              legacy purchases. Provider account linking, written Rwanda eligibility, live hashrate
              verification and provider-authenticated member payouts are not yet enabled.
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Candidate providers only</Badge>
              <Badge variant="outline">No simulated mining income</Badge>
              <Badge variant="outline">No manual member payout approval</Badge>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Operational review queue — read only</h2>
        <p className="text-sm text-muted-foreground">
          These figures describe historical records only. They are not instructions to approve,
          activate, settle or pay any member.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">Legacy requests awaiting review</p>
            <p className="text-xl font-semibold">{pendingRequests}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">Legacy payment proofs submitted</p>
            <p className="text-xl font-semibold">{pendingPayments}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">Opportunity claims pending</p>
            <p className="text-xl font-semibold">{pendingClaims}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">Referral attributions</p>
            <p className="text-xl font-semibold">{data.referralAttributions.length}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Historical revenue total: {money(totalRevenue)}. This is a database-record total, not a
          verified current cash balance or withdrawable amount.
        </p>
      </section>
    </main>
  );
}
