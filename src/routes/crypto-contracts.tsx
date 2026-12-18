import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, BadgeCheck, Bolt, Cpu, FileSearch, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import {
  createMiningPurchaseRequest,
  getMiningPaymentConfig,
  listActiveMiningContracts,
  listMyMiningRequests,
  submitMiningPaymentProof,
} from "@/lib/crypto-mining.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-contracts")({
  head: () =>
    pageHead(
      "Crypto Mining Contracts",
      "Compare evidence-backed cryptocurrency mining contracts, submit purchase requests and review payment status.",
      "/crypto-contracts",
    ),
  component: CryptoContractsPage,
});

type Contract = Awaited<ReturnType<typeof listActiveMiningContracts>>[number];
type MemberRequest = Awaited<ReturnType<typeof listMyMiningRequests>>[number];
type PaymentConfig = Awaited<ReturnType<typeof getMiningPaymentConfig>>;

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount);

function CryptoContractsPage() {
  const queryClient = useQueryClient();
  const fetchOffers = useServerFn(listActiveMiningContracts);
  const fetchPaymentConfig = useServerFn(getMiningPaymentConfig);
  const fetchMyRequests = useServerFn(listMyMiningRequests);
  const createRequest = useServerFn(createMiningPurchaseRequest);
  const submitProof = useServerFn(submitMiningPaymentProof);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const offersQuery = useQuery({
    queryKey: ["crypto-mining-offers"],
    queryFn: () => fetchOffers(),
  });
  const paymentConfigQuery = useQuery({
    queryKey: ["crypto-mining-payment-config"],
    queryFn: () => fetchPaymentConfig(),
  });
  const requestsQuery = useQuery({
    queryKey: ["my-crypto-mining-requests", userId],
    queryFn: () => fetchMyRequests(),
    enabled: Boolean(userId),
    retry: false,
  });
  const offers = offersQuery.data ?? [];
  const requests = requestsQuery.data ?? [];
  const paymentConfig: PaymentConfig | undefined = paymentConfigQuery.data;

  const onPurchaseRequest = async (event: FormEvent<HTMLFormElement>, contract: Contract) => {
    event.preventDefault();
    if (!userId) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(contract.id);
    try {
      const result = await createRequest({
        data: {
          contract_id: contract.id,
          requested_units: Number(values.get("requested_units")),
          member_note: String(values.get("member_note") ?? ""),
        },
      });
      toast.success(`Purchase request ${result.reference} submitted for review.`);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ["my-crypto-mining-requests", userId] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Purchase request could not be submitted.",
      );
    } finally {
      setBusy(null);
    }
  };

  const onPaymentProof = async (event: FormEvent<HTMLFormElement>, request: MemberRequest) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const method = String(values.get("method"));
    setBusy(request.id);
    try {
      if (method === "crypto") {
        await submitProof({
          data: {
            purchase_request_id: request.id,
            method: "crypto",
            crypto_network: "TRC20",
            tx_hash: String(values.get("tx_hash") ?? ""),
          },
        });
      } else {
        if (!paymentConfig?.momoNumber)
          throw new Error("MTN MoMo payment destination is not configured yet.");
        await submitProof({
          data: {
            purchase_request_id: request.id,
            method: "momo",
            payer_momo_number: String(values.get("payer_momo_number") ?? ""),
            transaction_reference: String(values.get("transaction_reference") ?? ""),
          },
        });
      }
      toast.success(
        "Payment proof submitted. Your payment is not confirmed until an administrator verifies it.",
      );
      await queryClient.invalidateQueries({ queryKey: ["my-crypto-mining-requests", userId] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment proof could not be submitted.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Crypto Mining Contracts"
        subtitle="Compare mining offers backed by evidence of real facilities, electricity, hardware and contract terms before requesting a purchase."
      />
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:py-14">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <h2 className="text-lg font-semibold">Verified offers only</h2>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Only offers reviewed by an administrator are displayed. Provider evidence, facility,
            electricity, hardware, contract terms and risks must be available before an offer can be
            activated. No mining return is guaranteed.
          </p>
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Available mining contracts</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Prices and contract details are supplied by each provider.
              </p>
            </div>
            {userId ? (
              <span className="text-sm text-muted-foreground">
                Signed in · member purchase requests enabled
              </span>
            ) : (
              <Button asChild>
                <Link to="/auth" search={{ redirect: "/crypto-contracts" }}>
                  Sign in to request a contract
                </Link>
              </Button>
            )}
          </div>
          {offersQuery.isPending ? (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              Loading verified offers…
            </p>
          ) : null}
          {offersQuery.isError ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 p-6 text-sm text-destructive"
            >
              Mining offers could not be loaded. Please try again later.
            </p>
          ) : null}
          {!offersQuery.isPending && !offersQuery.isError && offers.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center">
              <AlertTriangle className="mx-auto size-8 text-muted-foreground" />
              <h3 className="mt-3 text-lg font-semibold">
                No verified contracts are available yet
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                We have not published a contract because no provider offer has completed the
                evidence review. Do not send money or crypto to anyone claiming to sell a contract
                on behalf of this marketplace.
              </p>
              <Button asChild variant="outline" className="mt-5">
                <Link to="/contact">Ask about provider onboarding</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {offers.map((offer) => (
                <article key={offer.id} className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        {offer.mining_asset} · {offer.network}
                      </p>
                      <h3 className="mt-1 text-xl font-bold">{offer.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Provider: {offer.provider_name}
                      </p>
                    </div>
                    <span className="rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                      Verified offer
                    </span>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{offer.description}</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xs text-muted-foreground">Price per unit</p>
                      <p className="mt-1 font-semibold">{money(offer.price_per_unit_usd)}</p>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xs text-muted-foreground">Contract duration</p>
                      <p className="mt-1 font-semibold">{offer.contract_months} months</p>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xs text-muted-foreground">Hashrate unit</p>
                      <p className="mt-1 font-semibold">{offer.hashrate_unit}</p>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xs text-muted-foreground">Allowed units</p>
                      <p className="mt-1 font-semibold">
                        {offer.min_units}–{offer.max_units}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3 border-t pt-4 text-sm">
                    <p>
                      <strong className="inline-flex items-center gap-2">
                        <Bolt className="size-4 text-primary" /> Facility & electricity
                      </strong>
                      <br />
                      <span className="text-muted-foreground">
                        {offer.facility_location}, {offer.facility_country}.{" "}
                        {offer.electricity_source}
                      </span>
                    </p>
                    <p>
                      <strong className="inline-flex items-center gap-2">
                        <Cpu className="size-4 text-primary" /> Hardware
                      </strong>
                      <br />
                      <span className="text-muted-foreground">{offer.hardware_details}</span>
                    </p>
                    <p>
                      <strong className="inline-flex items-center gap-2">
                        <FileSearch className="size-4 text-primary" /> Fees & payouts
                      </strong>
                      <br />
                      <span className="text-muted-foreground">
                        {offer.maintenance_fee_note} Payout terms: {offer.payout_terms}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {"Platform share: 20% of verified net mining profit only, after eligible operating costs. "}
                      {"No 20% fee is deducted from your contract purchase payment or principal. "}
                      {"Mining returns and principal recovery are not guaranteed."}
                    </p>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <a
                        className="text-primary underline"
                        href={offer.provider_terms_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Provider terms
                      </a>
                      <a
                        className="text-primary underline"
                        href={offer.facility_evidence_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Facility evidence
                      </a>
                      <a
                        className="text-primary underline"
                        href={offer.electricity_evidence_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Electricity evidence
                      </a>
                      <a
                        className="text-primary underline"
                        href={offer.hardware_evidence_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Hardware evidence
                      </a>
                      <a
                        className="text-primary underline"
                        href={offer.provider_identity_evidence_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Provider identity
                      </a>
                    </div>
                  </div>
                  {userId ? (
                    <form
                      onSubmit={(event) => void onPurchaseRequest(event, offer)}
                      className="space-y-3 border-t pt-4"
                    >
                      <h4 className="font-semibold">Request to purchase</h4>
                      <div className="space-y-1">
                        <Label htmlFor={`units-${offer.id}`}>Units to request</Label>
                        <Input
                          id={`units-${offer.id}`}
                          name="requested_units"
                          type="number"
                          min={offer.min_units}
                          max={offer.max_units}
                          step="0.000001"
                          defaultValue={offer.min_units}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`note-${offer.id}`}>Optional note</Label>
                        <Textarea
                          id={`note-${offer.id}`}
                          name="member_note"
                          rows={2}
                          maxLength={1000}
                        />
                      </div>
                      <Button type="submit" disabled={busy === offer.id}>
                        {busy === offer.id ? "Submitting…" : "Submit purchase request"}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        No payment is due at this step. Your request must be reviewed before payment
                        instructions are shown.
                      </p>
                    </form>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Risk: returns can be reduced or eliminated by network difficulty, coin prices,
                    power costs, equipment downtime and provider failure. {offer.risk_disclosure}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {userId ? (
          <section className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold">My purchase requests</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Track review and payment status for your requests.
              </p>
            </div>
            {requestsQuery.isPending ? (
              <p className="text-sm text-muted-foreground">Loading your requests…</p>
            ) : null}
            {requestsQuery.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Your requests could not be loaded. Refresh or sign in again.
              </p>
            ) : null}
            {!requestsQuery.isPending && requests.length === 0 ? (
              <p className="rounded-xl border p-5 text-sm text-muted-foreground">
                You have not submitted any mining contract requests.
              </p>
            ) : null}
            {requests.map((request) => (
              <article key={request.id} className="space-y-3 rounded-xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{request.contract_title_snapshot}</h3>
                    <p className="text-xs text-muted-foreground">
                      {request.reference} · {request.provider_snapshot}
                    </p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs font-semibold capitalize">
                    {request.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {request.requested_units} {request.hashrate_unit_snapshot} ·{" "}
                  {money(request.quoted_amount_usd)} · {request.contract_months_snapshot} months
                </p>
                {request.admin_note ? (
                  <p className="text-sm text-muted-foreground">Admin note: {request.admin_note}</p>
                ) : null}
                {request.provider_contract_reference ? (
                  <div className="rounded-lg bg-success/10 p-3 text-sm">
                    <p className="font-semibold text-success">
                      Provider contract active / reference: {request.provider_contract_reference}
                    </p>
                    {request.activation_note ? (
                      <p className="mt-1 text-muted-foreground">{request.activation_note}</p>
                    ) : null}
                    {request.activated_at ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Activated: {new Date(request.activated_at).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {request.completed_at ? (
                  <p className="text-sm text-muted-foreground">
                    Contract completed: {new Date(request.completed_at).toLocaleString()}
                  </p>
                ) : null}
                {request.status === "approved" && !request.payment ? (
                  <form
                    onSubmit={(event) => void onPaymentProof(event, request)}
                    className="space-y-3 border-t pt-4"
                  >
                    <h4 className="font-semibold">Submit payment proof</h4>
                    <p className="text-sm">
                      Amount to pay: <strong>{money(request.quoted_amount_usd)}</strong>
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor={`method-${request.id}`}>Payment method</Label>
                      <select
                        id={`method-${request.id}`}
                        name="method"
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        defaultValue="momo"
                      >
                        <option value="momo">MTN Mobile Money</option>
                        {paymentConfig?.cryptoEnabled ? (
                          <option value="crypto">USDT TRC20</option>
                        ) : null}
                      </select>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-3 text-sm">
                      <p className="font-semibold">Payment instructions</p>
                      <p className="mt-1">
                        MTN MoMo:{" "}
                        {paymentConfig?.momoNumber ??
                          "Contact support for the approved payment destination"}{" "}
                        {paymentConfig?.momoAccountName ? `· ${paymentConfig.momoAccountName}` : ""}
                      </p>
                      {paymentConfig?.cryptoEnabled ? (
                        <p className="mt-1 break-all">USDT TRC20: {paymentConfig.cryptoWallet}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted-foreground">
                        Only pay the exact approved amount. Verify the recipient before sending.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor={`momo-${request.id}`}>Payer MoMo number</Label>
                        <Input
                          id={`momo-${request.id}`}
                          name="payer_momo_number"
                          placeholder="+250…"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`momo-ref-${request.id}`}>MoMo transaction ID</Label>
                        <Input id={`momo-ref-${request.id}`} name="transaction_reference" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`tx-${request.id}`}>
                        USDT TRC20 transaction hash (if paying crypto)
                      </Label>
                      <Input id={`tx-${request.id}`} name="tx_hash" />
                    </div>
                    <Button type="submit" disabled={busy === request.id}>
                      {busy === request.id ? "Submitting…" : "Submit payment proof"}
                    </Button>
                  </form>
                ) : null}
                {request.payment ? (
                  <div className="rounded-lg bg-muted/50 p-3 text-sm">
                    <p className="font-semibold">
                      Payment: <span className="capitalize">{request.payment.status}</span>
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {request.payment.method === "momo"
                        ? `MTN MoMo · ${request.payment.transaction_reference ?? "Reference pending"}`
                        : `USDT ${request.payment.crypto_network} · ${request.payment.tx_hash ?? "Hash pending"}`}
                    </p>
                    {request.payment.admin_note ? (
                      <p className="mt-1 text-muted-foreground">
                        Admin note: {request.payment.admin_note}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </section>
        ) : null}

        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="size-5" />
            <h2 className="font-semibold">Important risk disclosure</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Mining contracts are high risk. There is no guaranteed profit or fixed return.
            Cryptocurrency prices, network difficulty, electricity costs, equipment failure, hosting
            charges, downtime and provider insolvency can cause losses, including loss of the full
            amount paid. Historical or estimated returns are not promises. Never send funds before a
            contract request is approved and the payment destination is confirmed.
          </p>
        </section>
      </main>
    </>
  );
}
