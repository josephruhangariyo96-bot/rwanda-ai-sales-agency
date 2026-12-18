import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, CheckCircle2, CircleDollarSign, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  createMiningContract,
  createMiningPurchaseRequest,
  listActiveMiningContracts,
  listMyMiningRequests,
  listAdminMiningData,
  reviewMiningContract,
  reviewMiningPayment,
  reviewMiningPurchaseRequest,
  updateMiningContractLifecycle,
} from "@/lib/crypto-mining.functions";
import { pageHead } from "@/lib/seo";
import { MiningControlSecurityPanel } from "@/components/admin/MiningControlSecurityPanel";
import { MiningProviderReadOnlyStatus } from "@/components/admin/MiningProviderReadOnlyStatus";
import { OwnerPersonalMiningPanel } from "@/components/admin/OwnerPersonalMiningPanel";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/crypto-mining-admin")({
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }

    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) {
      throw redirect({ to: "/" });
    }
  },
  head: () =>
    pageHead(
      "Mining Contracts Admin",
      "Private administration for mining providers, contract offers, purchase requests and payment verification.",
      { noindex: true },
    ),
  component: MiningContractsAdminPage,
});

type AdminData = Awaited<ReturnType<typeof listAdminMiningData>>;
const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
const inputClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function MiningContractsAdminPage() {
  const queryClient = useQueryClient();
  const fetchData = useServerFn(listAdminMiningData);
  const saveContract = useServerFn(createMiningContract);
  const saveContractReview = useServerFn(reviewMiningContract);
  const saveRequestReview = useServerFn(reviewMiningPurchaseRequest);
  const saveLifecycle = useServerFn(updateMiningContractLifecycle);
  const savePaymentReview = useServerFn(reviewMiningPayment);
  const createOwnPurchase = useServerFn(createMiningPurchaseRequest);
  const fetchActiveOffers = useServerFn(listActiveMiningContracts);
  const fetchOwnRequests = useServerFn(listMyMiningRequests);
  const [busy, setBusy] = useState<string | null>(null);
  const offersQuery = useQuery({
    queryKey: ["admin-own-mining-offers"],
    queryFn: () => fetchActiveOffers(),
    retry: false,
  });
  const ownRequestsQuery = useQuery({
    queryKey: ["admin-own-mining-requests"],
    queryFn: () => fetchOwnRequests(),
    retry: false,
  });
  const dataQuery = useQuery<AdminData>({
    queryKey: ["admin-crypto-mining"],
    queryFn: () => fetchData(),
    retry: false,
  });
  const data = dataQuery.data;
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-crypto-mining"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-own-mining-offers"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-own-mining-requests"] }),
    ]);
  };

  const onOwnPurchase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy("own-purchase");
    try {
      const result = await createOwnPurchase({
        data: {
          contract_id: String(values.get("contract_id")),
          requested_units: Number(values.get("requested_units")),
          member_note: String(values.get("member_note") ?? ""),
        },
      });
      toast.success(
        `Your purchase request ${result.reference} was submitted for independent review.`,
      );
      form.reset();
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Your mining purchase request could not be submitted.",
      );
    } finally {
      setBusy(null);
    }
  };

  const onCreateContract = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy("create-contract");
    try {
      await saveContract({
        data: {
          provider_name: String(values.get("provider_name")),
          title: String(values.get("title")),
          description: String(values.get("description")),
          mining_asset: String(values.get("mining_asset")),
          network: String(values.get("network")),
          facility_country: String(values.get("facility_country")),
          facility_location: String(values.get("facility_location")),
          facility_evidence_url: String(values.get("facility_evidence_url")),
          electricity_source: String(values.get("electricity_source")),
          electricity_evidence_url: String(values.get("electricity_evidence_url")),
          hardware_details: String(values.get("hardware_details")),
          hardware_evidence_url: String(values.get("hardware_evidence_url")),
          hashrate_unit: String(values.get("hashrate_unit")) as "TH/s" | "GH/s" | "MH/s",
          min_units: Number(values.get("min_units")),
          max_units: Number(values.get("max_units")),
          price_per_unit_usd: Number(values.get("price_per_unit_usd")),
          contract_months: Number(values.get("contract_months")),
          maintenance_fee_note: String(values.get("maintenance_fee_note")),
          payout_terms: String(values.get("payout_terms")),
          provider_terms_url: String(values.get("provider_terms_url")),
          provider_identity_evidence_url: String(values.get("provider_identity_evidence_url")),
          risk_disclosure: String(values.get("risk_disclosure")),
          platform_fee_bps: 2000,
        },
      });
      form.reset();
      toast.success(
        "Contract saved as pending review. It is not visible to members until verified.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Contract could not be saved.");
    } finally {
      setBusy(null);
    }
  };

  const onContractReview = async (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const status = String(values.get("status")) as "verified" | "rejected" | "paused";
    setBusy(id);
    try {
      await saveContractReview({
        data: { id, status, verification_notes: String(values.get("verification_notes")) },
      });
      toast.success(
        status === "verified" ? "Contract verified and published." : `Contract marked ${status}.`,
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Contract review failed.");
    } finally {
      setBusy(null);
    }
  };

  const reviewRequest = async (id: string, status: "approved" | "rejected", admin_note: string) => {
    setBusy(id);
    try {
      await saveRequestReview({ data: { id, status, admin_note } });
      toast.success(`Purchase request ${status}.`);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Purchase request review failed.");
    } finally {
      setBusy(null);
    }
  };

  const onRequestReview = (
    event: FormEvent<HTMLFormElement>,
    id: string,
    status: "approved" | "rejected",
  ) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void reviewRequest(id, status, String(values.get("admin_note") ?? ""));
  };

  const reviewPayment = async (id: string, status: "verified" | "rejected", admin_note: string) => {
    if (
      status === "verified" &&
      !window.confirm(
        "Confirm you independently checked the MTN MoMo transaction or blockchain transaction and exact amount?",
      )
    )
      return;
    setBusy(id);
    try {
      await savePaymentReview({ data: { id, status, admin_note } });
      toast.success(
        status === "verified"
          ? "Payment verified and revenue ledger updated."
          : "Payment proof rejected.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment review failed.");
    } finally {
      setBusy(null);
    }
  };

  const onLifecycle = async (
    event: FormEvent<HTMLFormElement>,
    id: string,
    status: "active" | "completed",
  ) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(id);
    try {
      await saveLifecycle({
        data: {
          id,
          status,
          provider_contract_reference: String(values.get("provider_contract_reference") ?? ""),
          activation_note: String(values.get("activation_note") ?? ""),
        },
      });
      toast.success(
        status === "active"
          ? "Provider-confirmed contract activated for the member."
          : "Contract marked completed.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Contract lifecycle update failed.");
    } finally {
      setBusy(null);
    }
  };

  const recordProfitSettlement = async (
    event: FormEvent<HTMLFormElement>,
    id: string,
  ) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const grossProfit = Number(values.get("gross_profit_usd"));
    const verifiedCosts = Number(values.get("verified_costs_usd"));
    const payoutReference = String(values.get("provider_payout_reference") ?? "").trim();
    const evidenceUrl = String(values.get("evidence_url") ?? "").trim();

    if (
      !Number.isFinite(grossProfit) ||
      !Number.isFinite(verifiedCosts) ||
      grossProfit <= verifiedCosts ||
      verifiedCosts < 0 ||
      payoutReference.length < 3 ||
      !evidenceUrl.startsWith("https://")
    ) {
      toast.error("Enter positive realized profit, verified costs, a payout reference and HTTPS evidence.");
      return;
    }

    setBusy(`profit-${id}`);
    try {
      const { error } = await supabase.rpc(
        "admin_record_crypto_mining_profit_settlement",
        {
          p_purchase_request_id: id,
          p_provider_payout_reference: payoutReference,
          p_gross_profit_usd: grossProfit,
          p_verified_costs_usd: verifiedCosts,
          p_evidence_url: evidenceUrl,
        } as never,
      );
      if (error) throw error;
      form.reset();
      toast.success(
        "Verified net profit recorded. 20% owner commission and 80% member profit were posted.",
      );
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Verified mining profit could not be recorded.",
      );
    } finally {
      setBusy(null);
    }
  };

  const onPaymentReview = (
    event: FormEvent<HTMLFormElement>,
    id: string,
    status: "verified" | "rejected",
  ) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void reviewPayment(id, status, String(values.get("admin_note") ?? ""));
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
          <h1 className="text-3xl font-bold">Mining Contracts Admin</h1>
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
      <MiningProviderReadOnlyStatus />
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
          <p className="text-sm text-muted-foreground">Confirmed platform revenue</p>
          <p className="mt-1 text-2xl font-bold">{money(totalRevenue)}</p>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold">Admin self-purchase — mining contracts</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Admins can purchase for their own signed-in account using the same verified offers as
            members. The server assigns the requester identity from the session; this form cannot
            purchase for another user. Your request and payment must be independently reviewed. You
            cannot approve your own request or verify your own payment.
          </p>
        </div>
        {offersQuery.isPending ? (
          <p className="text-sm text-muted-foreground">Loading verified offers…</p>
        ) : offersQuery.isError ? (
          <p className="text-sm text-destructive">
            Verified offers could not be loaded. Refresh and try again.
          </p>
        ) : !(offersQuery.data ?? []).length ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No verified active mining offers are available right now. Register a genuine provider
            contract above, verify its evidence, and publish it before anyone can purchase.
          </p>
        ) : (
          <form
            onSubmit={(event) => void onOwnPurchase(event)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="admin-own-contract">Verified contract</Label>
              <select id="admin-own-contract" name="contract_id" required className={inputClass}>
                {(offersQuery.data ?? []).map((offer) => (
                  <option key={offer.id} value={offer.id}>
                    {offer.title} — {offer.provider_name} — {money(offer.price_per_unit_usd)} /{" "}
                    {offer.hashrate_unit} — {offer.contract_months} months
                  </option>
                ))}
              </select>
            </div>
            <Field
              name="requested_units"
              label="Units to purchase"
              type="number"
              min="0.000001"
              step="0.000001"
              required
            />
            <div className="space-y-1">
              <Label>Purchase note (optional)</Label>
              <Input name="member_note" maxLength={1000} placeholder="Questions for the reviewer" />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              The server calculates the quote from the verified contract price and validates its
              unit limits. Submission does not charge you, activate mining, or guarantee returns.
            </p>
            <Button
              type="submit"
              disabled={busy === "own-purchase" || !(offersQuery.data ?? []).length}
            >
              {busy === "own-purchase" ? "Submitting…" : "Submit my mining purchase request"}
            </Button>
          </form>
        )}
        <div className="space-y-2 border-t pt-4">
          <h3 className="font-semibold">My admin purchase requests</h3>
          {ownRequestsQuery.isPending ? (
            <p className="text-sm text-muted-foreground">Loading your requests…</p>
          ) : ownRequestsQuery.isError ? (
            <p className="text-sm text-destructive">Your requests could not be loaded.</p>
          ) : !(ownRequestsQuery.data ?? []).length ? (
            <p className="text-sm text-muted-foreground">
              You have not submitted a mining contract request.
            </p>
          ) : (
            (ownRequestsQuery.data ?? []).map((request) => (
              <article key={request.id} className="rounded-lg border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {request.reference} · {request.contract_title_snapshot}
                  </p>
                  <Badge variant="secondary">{request.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {request.requested_units} {request.hashrate_unit_snapshot} ·{" "}
                  {money(request.quoted_amount_usd)} · {request.contract_months_snapshot} months
                </p>
                {request.status === "approved" ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Approved. Submit payment proof using the same account in the member Mining
                    Contracts marketplace; activation still requires independently verified payment
                    and provider confirmation.
                  </p>
                ) : null}
                {request.admin_note ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reviewer note: {request.admin_note}
                  </p>
                ) : null}
              </article>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <FileCheck2 className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Register a mining provider contract</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          All evidence links must be HTTPS and must genuinely support the information entered. New
          offers remain hidden until reviewed and verified by an administrator.
        </p>
        <form onSubmit={(event) => void onCreateContract(event)} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field name="provider_name" label="Provider legal name" required />
            <Field name="title" label="Contract title" required />
            <Field name="mining_asset" label="Mining asset (e.g. BTC)" required />
            <Field name="network" label="Mining network" required />
            <Field name="facility_country" label="Facility country" required />
            <Field name="facility_location" label="Facility location / address" required />
            <Field name="facility_evidence_url" label="Facility evidence URL" required type="url" />
            <Field
              name="electricity_evidence_url"
              label="Electricity evidence URL"
              required
              type="url"
            />
            <Field name="hardware_evidence_url" label="Hardware evidence URL" required type="url" />
            <Field
              name="provider_identity_evidence_url"
              label="Provider identity evidence URL"
              required
              type="url"
            />
            <Field
              name="provider_terms_url"
              label="Full provider contract URL"
              required
              type="url"
            />
            <Field
              name="price_per_unit_usd"
              label="Price per unit (USD)"
              required
              type="number"
              min="0.01"
              step="0.01"
            />
            <Field
              name="min_units"
              label="Minimum units"
              required
              type="number"
              min="0.000001"
              step="0.000001"
            />
            <Field
              name="max_units"
              label="Maximum units"
              required
              type="number"
              min="0.000001"
              step="0.000001"
            />
            <Field
              name="contract_months"
              label="Contract duration (months)"
              required
              type="number"
              min="1"
              max="120"
            />
            <div className="rounded-lg border bg-muted/30 p-3 text-sm sm:col-span-2">
              <p className="font-semibold">Fixed platform fee: 20%</p>
              <p className="mt-1 text-muted-foreground">
                The platform fee is fixed at 2,000 basis points. The remaining 80% is allocated to
                the provider settlement, subject to the contract terms.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="hashrate_unit">Hashrate unit</Label>
              <select id="hashrate_unit" name="hashrate_unit" className={inputClass}>
                <option>TH/s</option>
                <option>GH/s</option>
                <option>MH/s</option>
              </select>
            </div>
          </div>
          <LongField name="description" label="Offer description" required />
          <LongField
            name="electricity_source"
            label="Electricity source and operating capacity"
            required
          />
          <LongField
            name="hardware_details"
            label="Hardware model, ownership / hosting and measured hashrate evidence"
            required
          />
          <LongField
            name="maintenance_fee_note"
            label="Maintenance, electricity and hosting fees"
            required
          />
          <LongField
            name="payout_terms"
            label="Payout schedule, fees, thresholds and cancellation terms"
            required
          />
          <LongField name="risk_disclosure" label="Contract-specific risks" required />
          <Button type="submit" disabled={busy === "create-contract"}>
            {busy === "create-contract" ? "Saving…" : "Save contract for review"}
          </Button>
        </form>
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
        <h2 className="text-2xl font-bold">Provider offers and verification</h2>
        {data.contracts.map((item) => (
          <article key={item.id} className="space-y-3 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {item.provider_name} · {item.mining_asset} · {item.facility_country}
                </p>
              </div>
              <Badge variant={item.status === "verified" ? "default" : "secondary"}>
                {item.status}
                {item.is_active ? " · active" : ""}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {money(Number(item.price_per_unit_usd))} per unit · {item.contract_months} months ·{" "}
              {item.hashrate_unit} · fee {item.platform_fee_bps / 100}%
            </p>
            <div className="flex flex-wrap gap-3 text-xs">
              <a
                className="text-primary underline"
                href={item.provider_terms_url}
                target="_blank"
                rel="noreferrer"
              >
                Terms
              </a>
              {item.facility_evidence_url ? (
                <a
                  className="text-primary underline"
                  href={item.facility_evidence_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Facility evidence
                </a>
              ) : null}
              {item.electricity_evidence_url ? (
                <a
                  className="text-primary underline"
                  href={item.electricity_evidence_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Electricity evidence
                </a>
              ) : null}
              {item.hardware_evidence_url ? (
                <a
                  className="text-primary underline"
                  href={item.hardware_evidence_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Hardware evidence
                </a>
              ) : null}
              {item.provider_identity_evidence_url ? (
                <a
                  className="text-primary underline"
                  href={item.provider_identity_evidence_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Provider identity
                </a>
              ) : null}
            </div>
            <form
              onSubmit={(event) => void onContractReview(event, item.id)}
              className="grid gap-3 border-t pt-3 sm:grid-cols-[180px_1fr_auto]"
            >
              <select
                name="status"
                className={inputClass}
                defaultValue={item.status === "verified" ? "paused" : "verified"}
              >
                <option value="verified">Verify & publish</option>
                <option value="paused">Pause offer</option>
                <option value="rejected">Reject offer</option>
              </select>
              <Input
                name="verification_notes"
                placeholder="Verification notes (at least 20 characters)"
                minLength={20}
                required
              />
              <Button type="submit" variant="outline" disabled={busy === item.id}>
                Save review
              </Button>
            </form>
          </article>
        ))}
        {!data.contracts.length ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No provider contracts have been registered yet.
          </p>
        ) : null}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Member purchase requests</h2>
        {data.requests.map((item) => (
          <article key={item.id} className="space-y-3 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  {item.reference} · {item.contract_title_snapshot}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {item.provider_snapshot} · {item.requested_units} units ·{" "}
                  {money(item.quoted_amount_usd)}
                </p>
              </div>
              <Badge variant="secondary">{item.status}</Badge>
            </div>
            {item.member_note ? (
              <p className="text-sm text-muted-foreground">Member note: {item.member_note}</p>
            ) : null}
            {item.status === "pending_review" ? (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(event) => void onRequestReview(event, item.id, "approved")}
              >
                <Input name="admin_note" placeholder="Optional admin note" />
                <Button type="submit" disabled={busy === item.id}>
                  Approve request
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy === item.id}
                  onClick={(event) => {
                    const form = event.currentTarget.form;
                    if (form)
                      void reviewRequest(
                        item.id,
                        "rejected",
                        String(new FormData(form).get("admin_note") ?? ""),
                      );
                  }}
                >
                  Reject
                </Button>
              </form>
            ) : null}
            {item.status === "approved" ? (
              <form
                className="grid gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_auto]"
                onSubmit={(event) => void onLifecycle(event, item.id, "active")}
              >
                <Input
                  name="provider_contract_reference"
                  placeholder="Provider contract / activation reference"
                  minLength={3}
                  required
                />
                <Input name="activation_note" placeholder="Provider activation confirmation note" />
                <Button
                  type="submit"
                  disabled={
                    busy === item.id ||
                    !data.payments.some(
                      (payment) =>
                        payment.purchase_request_id === item.id && payment.status === "verified",
                    )
                  }
                >
                  Activate contract
                </Button>
                <p className="text-xs text-muted-foreground sm:col-span-3">
                  Activation is allowed only after the member's payment has been verified and the
                  provider confirms the contract reference.
                </p>
              </form>
            ) : null}
            {item.status === "active" ? (
              <form
                className="flex flex-wrap items-center gap-2 border-t pt-3"
                onSubmit={(event) => void onLifecycle(event, item.id, "completed")}
              >
                <Input name="activation_note" placeholder="Completion note" />
                <Button type="submit" variant="outline" disabled={busy === item.id}>
                  Mark completed
                </Button>
              </form>
            ) : null}
            {item.status === "active" || item.status === "completed" ? (
              <form
                className="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2"
                onSubmit={(event) => void recordProfitSettlement(event, item.id)}
              >
                <p className="text-sm font-semibold sm:col-span-2">
                  Record realized mining profit (USD)
                </p>
                <Input
                  name="gross_profit_usd"
                  type="number"
                  min="0.00000001"
                  step="0.00000001"
                  placeholder="Gross provider profit"
                  required
                />
                <Input
                  name="verified_costs_usd"
                  type="number"
                  min="0"
                  step="0.00000001"
                  defaultValue="0"
                  placeholder="Verified operating costs"
                  required
                />
                <Input
                  name="provider_payout_reference"
                  minLength={3}
                  maxLength={180}
                  placeholder="Provider payout reference"
                  required
                />
                <Input
                  name="evidence_url"
                  type="url"
                  placeholder="HTTPS evidence URL"
                  required
                />
                <Button
                  type="submit"
                  disabled={busy === `profit-${item.id}`}
                  className="sm:col-span-2"
                >
                  {busy === `profit-${item.id}`
                    ? "Recording…"
                    : "Settle verified net profit"}
                </Button>
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  Records only realized provider profit after evidenced costs. The database posts
                  20% to the owner commission ledger and 80% to the member USD wallet. Contract
                  principal is excluded.
                </p>
              </form>
            ) : null}
            {item.provider_contract_reference ? (
              <p className="text-sm text-muted-foreground">
                Provider reference: {item.provider_contract_reference}
                {item.activation_note ? ` · ${item.activation_note}` : ""}
              </p>
            ) : null}
            {item.admin_note ? (
              <p className="text-sm text-muted-foreground">Admin note: {item.admin_note}</p>
            ) : null}
          </article>
        ))}
        {!data.requests.length ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No member purchase requests yet.
          </p>
        ) : null}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-primary" />
          <h2 className="text-2xl font-bold">Payment proof review</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Before verifying, independently check the payment in the MTN account or on the correct
          blockchain explorer. A submitted transaction reference is not proof of settlement by
          itself.
        </p>
        {data.payments.map((item) => (
          <article key={item.id} className="space-y-3 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  {money(item.amount_usd)} · {item.method === "momo" ? "MTN MoMo" : "USDT TRC20"}
                </h3>
                <p className="break-all text-sm text-muted-foreground">
                  {item.method === "momo"
                    ? `${item.payer_momo_number} · ${item.transaction_reference}`
                    : item.tx_hash}
                </p>
              </div>
              <Badge variant={item.status === "verified" ? "default" : "secondary"}>
                {item.status}
              </Badge>
            </div>
            {item.status === "submitted" ? (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(event) => void onPaymentReview(event, item.id, "verified")}
              >
                <Input name="admin_note" placeholder="Optional admin note" />
                <Button type="submit" disabled={busy === item.id}>
                  Verify payment
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy === item.id}
                  onClick={(event) => {
                    const form = event.currentTarget.form;
                    if (form)
                      void reviewPayment(
                        item.id,
                        "rejected",
                        String(new FormData(form).get("admin_note") ?? ""),
                      );
                  }}
                >
                  Reject
                </Button>
              </form>
            ) : item.admin_note ? (
              <p className="text-sm text-muted-foreground">Admin note: {item.admin_note}</p>
            ) : null}
          </article>
        ))}
        {!data.payments.length ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No mining payment proofs submitted yet.
          </p>
        ) : null}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CircleDollarSign className="size-5 text-primary" />
          <h2 className="text-2xl font-bold">Confirmed platform revenue</h2>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Total confirmed platform revenue</p>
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
            No verified mining payments or platform revenue yet.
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

function Field({
  name,
  label,
  required,
  type = "text",
  min,
  max,
  step,
  defaultValue,
}: {
  name: string;
  label: string;
  required?: boolean;
  type?: string;
  min?: string;
  max?: string;
  step?: string;
  defaultValue?: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        min={min}
        max={max}
        step={step}
        defaultValue={defaultValue}
        required={required}
      />
    </div>
  );
}

function LongField({ name, label, required }: { name: string; label: string; required?: boolean }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Textarea id={name} name={name} rows={3} required={required} />
    </div>
  );
}
