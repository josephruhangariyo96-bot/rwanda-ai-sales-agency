import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, CircleDollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  listAdminMiningData,
} from "@/lib/crypto-mining.functions";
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
    if (isAdmin !== true) {
      throw redirect({ to: "/" });
    }
  },
  head: () =>
    pageHead(
      "Crypto Harvest Hub — Admin Mining & Contracts",
      "Crypto Harvest Hub administration for personal mining, mining providers, member contracts, purchase requests and payment verification.",
      { noindex: true },
    ),
  component: MiningContractsAdminPage,
});

type AdminData = Awaited<ReturnType<typeof listAdminMiningData>>;
const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

function MiningContractsAdminPage() {
  const queryClient = useQueryClient();
  const fetchData = useServerFn(listAdminMiningData);
  const dataQuery = useQuery<AdminData>({
    queryKey: ["admin-crypto-mining"],
    queryFn: () => fetchData(),
    retry: false,
  });
  const data = dataQuery.data;
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-crypto-mining"] });
  };

  if (dataQuery.isPending)
    return (
      <main className="mx-auto max-w-5xl px-4 py-16">Checking administrator permissions…</main>
    );
  if (dataQuery.isError || !data)
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-2xl font-bold">Mining admin dashboard could not load</h1>
        <p className="text-muted-foreground">
          Your sign-in may be valid, but the server could not finish checking administrator access
          or loading the mining records. The diagnostic below helps identify the exact cause.
        </p>
        {dataQuery.error instanceof Error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 p-4"
          >
            <p className="text-sm font-semibold">Server diagnostic</p>
            <p className="mt-1 break-words text-sm">{dataQuery.error.message}</p>
          </div>
        ) : (
          <p role="alert" className="rounded-lg border p-4 text-sm">
            No mining admin data was returned. Refresh the page and try again.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void dataQuery.refetch()} disabled={dataQuery.isFetching}>
            {dataQuery.isFetching ? "Checking…" : "Try again"}
          </Button>
          <Button asChild variant="outline">
            <Link to="/auth" search={{ redirect: "/crypto-mining-admin" }}>
              Sign in again
            </Link>
          </Button>
        </div>
      </main>
    );

  const verifiedContracts = data.contracts.filter(
    (item) => item.status === "verified" && item.is_active,
  ).length;
  const pendingRequests = data.requests.filter((item) => item.status === "pending_review").length;
  const pendingPayments = data.payments.filter((item) => item.status === "submitted").length;
  const totalRevenue = data.revenue.reduce((sum, item) => sum + item.platform_revenue_usd, 0);

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Crypto Harvest Hub — Admin Mining & Contracts</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Provider verification, member orders, payment proof and real platform receipts.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/crypto-contracts">
            <ArrowLeft className="mr-2 size-4" />
            Marketplace
          </Link>
        </Button>
      </header>

      <MiningControlSecurityPanel />
      <OwnerPersonalMiningPanel />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Verified active contracts</p>
          <p className="mt-1 text-2xl font-bold">{verifiedContracts}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Requests awaiting review</p>
          <p className="mt-1 text-2xl font-bold">{pendingRequests}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Payment proofs awaiting review</p>
          <p className="mt-1 text-2xl font-bold">{pendingPayments}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Historical mining contract fee records</p>
          <p className="mt-1 text-2xl font-bold">{money(totalRevenue)}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">Member-owned provider model</h2>
            <p className="text-sm text-muted-foreground">
              Agency-mediated mining purchases and payment-proof submissions are disabled. Members
              must create and fund their own provider accounts directly. Provider account linking,
              Rwanda eligibility, live hashrate and verified payouts are not yet enabled. Do not
              approve a legacy request as a new live mining purchase.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Legacy contract and payment workflows are read-only</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          New provider contracts, agency-mediated purchases, payment-proof approvals and contract
          activation are disabled. Members must use their own provider accounts and pay providers
          directly. This dashboard preserves historical records for audit; it cannot publish offers,
          approve purchases, verify agency-collected payments or activate mining contracts.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-background p-3">
            <p className="text-xs text-muted-foreground">Historical contracts</p>
            <p className="text-2xl font-semibold">{data.contracts.length}</p>
          </div>
          <div className="rounded-lg border bg-background p-3">
            <p className="text-xs text-muted-foreground">Historical purchase requests</p>
            <p className="text-2xl font-semibold">{data.requests.length}</p>
          </div>
          <div className="rounded-lg border bg-background p-3">
            <p className="text-xs text-muted-foreground">Historical payment proofs</p>
            <p className="text-2xl font-semibold">{data.payments.length}</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Mining operations oversight</h2>
        <p className="text-sm text-muted-foreground">
          Read-only operational visibility. Device credentials are never returned to this dashboard;
          financial approvals remain in their separately audited workflows.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">Registered devices ({data.devices.length})</h3>
            <div className="mt-3 space-y-3">
              {data.devices.map((item) => (
                <div key={item.id} className="border-t pt-2 text-sm">
                  <p className="font-medium">
                    {item.device_name} · {item.status}
                  </p>
                  <p className="text-muted-foreground">
                    {item.operating_system} · {item.app_version || "version unknown"}
                  </p>
                  <p className="break-all text-xs text-muted-foreground">Owner: {item.user_id}</p>
                  <p className="text-xs text-muted-foreground">
                    Last seen:{" "}
                    {item.last_seen_at ? new Date(item.last_seen_at).toLocaleString() : "Never"}
                    {item.revoked_at ? " · Revoked" : ""}
                  </p>
                </div>
              ))}
              {!data.devices.length ? (
                <p className="text-sm text-muted-foreground">No registered devices.</p>
              ) : null}
            </div>
          </article>
          <article className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">
              Referral attributions ({data.referralAttributions.length})
            </h3>
            <div className="mt-3 space-y-3">
              {data.referralAttributions.map((item) => (
                <div key={item.referred_user_id} className="border-t pt-2 text-sm">
                  <p>
                    Referrer: <span className="break-all">{item.referrer_user_id}</span>
                  </p>
                  <p>
                    Referred: <span className="break-all">{item.referred_user_id}</span>
                  </p>
                  <p className="text-muted-foreground">
                    Code: {item.referral_code} · {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
              {!data.referralAttributions.length ? (
                <p className="text-sm text-muted-foreground">No referral attributions.</p>
              ) : null}
            </div>
          </article>
          <article className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">Referral codes ({data.referralCodes.length})</h3>
            <div className="mt-3 space-y-2">
              {data.referralCodes.map((item) => (
                <div key={item.user_id} className="border-t pt-2 text-sm">
                  <p className="font-medium">{item.referral_code}</p>
                  <p className="break-all text-xs text-muted-foreground">Owner: {item.user_id}</p>
                </div>
              ))}
              {!data.referralCodes.length ? (
                <p className="text-sm text-muted-foreground">No referral codes.</p>
              ) : null}
            </div>
          </article>
          <article className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">Opportunity claims ({data.claims.length})</h3>
            <div className="mt-3 space-y-3">
              {data.claims.map((item) => (
                <div key={item.id} className="border-t pt-2 text-sm">
                  <p className="font-medium">
                    {item.claimed_amount} {item.asset_symbol} · {item.status}
                  </p>
                  <p className="break-all text-xs text-muted-foreground">
                    Member: {item.user_id} · Opportunity: {item.opportunity_id}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Verified: {item.verified_amount ?? "Not verified"}{" "}
                    {item.verified_asset_symbol ?? ""}
                  </p>
                  {item.transaction_hash ? (
                    <p className="break-all text-xs">Transaction: {item.transaction_hash}</p>
                  ) : null}
                  {item.evidence_url ? (
                    <a
                      className="text-xs text-primary underline"
                      href={item.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Evidence
                    </a>
                  ) : null}
                </div>
              ))}
              {!data.claims.length ? (
                <p className="text-sm text-muted-foreground">No opportunity claims.</p>
              ) : null}
            </div>
          </article>
          <article className="rounded-xl border bg-card p-4 lg:col-span-2">
            <h3 className="font-semibold">
              Opportunity participations ({data.participations.length})
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {data.participations.map((item) => (
                <div key={item.id} className="border-t pt-2 text-sm">
                  <p className="font-medium">
                    {item.activity_type} · {item.activity_date}
                  </p>
                  <p className="break-all text-xs text-muted-foreground">
                    Member: {item.user_id} · Opportunity: {item.opportunity_id}
                  </p>
                  {item.member_note ? (
                    <p className="text-xs text-muted-foreground">{item.member_note}</p>
                  ) : null}
                </div>
              ))}
              {!data.participations.length ? (
                <p className="text-sm text-muted-foreground">No opportunity participations.</p>
              ) : null}
            </div>
          </article>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CircleDollarSign className="size-5 text-primary" />
          <h2 className="text-2xl font-bold">Confirmed platform revenue</h2>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Total historical contract fees</p>
          <p className="mt-1 text-3xl font-bold">{money(totalRevenue)}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Only payments verified by an administrator create a ledger entry. The configured fee
            defaults to 0% and this figure is not a projection.
          </p>
        </div>
        {data.revenue.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap justify-between gap-3 rounded-xl border p-4 text-sm"
          >
            <div>
              <p className="font-medium">{item.payment_reference}</p>
              <p className="text-xs text-muted-foreground">
                Gross {money(item.gross_received_usd)} · Provider settlement{" "}
                {money(item.provider_settlement_usd)}
              </p>
            </div>
            <p className="font-semibold">{money(item.platform_revenue_usd)}</p>
          </div>
        ))}
        {!data.revenue.length ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No historical mining contract fee records yet.
          </p>
        ) : null}
      </section>

      <section className="space-y-4 rounded-xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Live Mining connection</h2>
            <p className="text-sm text-muted-foreground">
              Provider telemetry is separate from free reward claims and mining contract sales.
            </p>
          </div>
          <Badge variant="outline">Not connected</Badge>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          <p className="font-semibold">No verified mining worker is reporting live data.</p>
          <p className="mt-1 text-muted-foreground">
            Connect an official provider account and an owner-verified worker before showing a
            hashrate, accepted shares, uptime, unpaid balance or payout. Provider credentials must
            remain server-side; browser-submitted figures are not proof of mining.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Provider / coin", "Awaiting verified provider"],
            ["Worker / device", "None paired"],
            ["Hashrate and unit", "No signed telemetry"],
            ["Accepted / rejected shares", "No provider data"],
            ["Uptime / last sync", "No provider data"],
            ["Confirmed wallet payout", "No verified receipt"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 font-medium">{value}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Only signed, timestamped provider observations can populate this panel. Estimates,
          airdrops, testnet points and unconfirmed payouts never increase customer balances or
          platform revenue.
        </p>
      </section>

      <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
          <AlertTriangle className="size-4" />
          Compliance and settlement control
        </div>
        <p className="mt-2">
          Do not verify a provider or payment without independent evidence. The platform does not
          guarantee mining profits, and no telemetry or estimate is treated as earned income. Check
          applicable Rwanda and destination-market legal requirements before accepting customers or
          holding funds.
        </p>
      </section>
    </main>
  );
}

