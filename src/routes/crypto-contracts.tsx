import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { listMyMiningRequests } from "@/lib/crypto-mining.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-contracts")({
  head: () =>
    pageHead(
      "Crypto Harvest Hub — Provider Options",
      "Provider candidates only; member account linking and live rewards are not enabled.",
      "/crypto-contracts",
    ),
  component: CryptoProviderDirectoryPage,
});

type MemberRequest = Awaited<ReturnType<typeof listMyMiningRequests>>[number];

const providers = [
  {
    name: "BitFuFu",
    url: "https://www.bitfufu.com/",
    product: "Hosted cloud hashrate and mining services",
    readiness: [
      "HOLD: BitFuFu's published cloud-hashrate payout route has not been shown to meet this",
      "platform's retained-provider policy. Do not enable it until the provider confirms in writing",
      "that members can use a compatible direct payout route. Rwanda eligibility, member API linking",
      "and live payouts are also unverified.",
    ].join(" "),
    policyUrl: "https://help.bitfufu.com/en/article/mining-pool-output-and-payment-rules-10x0ttu/",
  },
  {
    name: "Bitdeer",
    url: "https://www.bitdeer.com/",
    product: "Cloud hashrate and mining infrastructure services",
    readiness: [
      "Rwanda eligibility is not confirmed; Bitdeer states that restrictions can vary by product and",
      "its restricted-person list is not exhaustive. Confirm cloud-mining access with support before",
      "paying. Member API linking and live payouts are not verified.",
    ].join(" "),
    policyUrl:
      "https://bitdeersupport.zendesk.com/hc/en-us/articles/4407184504077-Who-can-t-use-our-service-at-the-moment",
  },
  {
    name: "NiceHash",
    url: "https://www.nicehash.com/",
    product: "Hashpower marketplace and mining services",
    readiness: [
      "KYC is mandatory for NiceHash users. Rwanda eligibility, production account",
      "access, member API linking and payouts are not verified. Testnet is not real mining.",
    ].join(" "),
  },
  {
    name: "Mining Rig Rentals",
    url: "https://www.miningrigrentals.com/",
    product: "Marketplace for mining rig rentals",
    readiness: [
      "API v2 private account actions require each account's API key, secret, nonce and signature.",
      "MRR's reseller model makes the account holder the renter of record and responsible for customer",
      "payments and support. Confirm that each member can use an individual direct account before",
      "enabling this provider.",
    ].join(" "),
    policyUrl: "https://www.miningrigrentals.com/helpcenter/User-Account/123",
  },
];

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount);

function CryptoProviderDirectoryPage() {
  const fetchMyRequests = useServerFn(listMyMiningRequests);
  const [userId, setUserId] = useState<string | null>(null);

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

  const requestsQuery = useQuery({
    queryKey: ["my-crypto-mining-requests", userId],
    queryFn: () => fetchMyRequests(),
    enabled: Boolean(userId),
    retry: false,
  });
  const requests: MemberRequest[] = requestsQuery.data ?? [];

  return (
    <>
      <PageHeader
        title="Crypto Harvest Hub — Provider Connections"
        subtitle="Members use and pay providers directly."
      />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:py-14">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <h2 className="text-lg font-semibold">Member-owned provider model</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open and verify your own account directly with a provider. Review its terms, fees,
            identity checks, payout rules and Rwanda availability before spending. Buy any service
            only inside your own provider account.
          </p>
        </section>

        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-600" />
            <h2 className="font-semibold">Important eligibility notice</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Rwanda eligibility and the availability of each provider&apos;s specific product have
            not yet been independently confirmed. These links are provider candidates, not active
            integrations or guarantees of earnings. Do not send money to the agency or to an
            intermediary to buy mining contracts.
          </p>
        </section>

        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-6">
          <h2 className="font-semibold">Rwanda regulatory checkpoint</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Rwanda Law No. 023/2026 restricts a legal entity from operating a virtual-asset mining
            facility without authorization from the competent regulator in collaboration with
            relevant authorities. The agency therefore does not operate or pool member mining
            facilities. Obtain written regulatory guidance before enabling hosted mining, marketing
            or any agency-operated mining service.
          </p>
          <a
            className="mt-3 inline-flex items-center gap-2 text-sm text-primary underline"
            href="https://www.cma.rw/fileadmin/user_upload/law_regulating_virtual_asset_business.pdf"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read Rwanda virtual-asset law <ExternalLink className="size-4" />
          </a>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold">Official provider websites</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Compare products and check availability directly with each provider.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {providers.map((provider) => (
              <article key={provider.name} className="rounded-2xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{provider.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{provider.product}</p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {provider.readiness}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border px-2 py-1 text-xs font-medium">
                    Candidate only
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
                  <a
                    className="inline-flex items-center gap-2 text-sm text-primary underline"
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit official provider <ExternalLink className="size-4" />
                  </a>
                  {"policyUrl" in provider ? (
                    <a
                      className={
                        "inline-flex items-center gap-2 text-sm text-muted-foreground underline"
                      }
                      href={provider.policyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read provider policy <ExternalLink className="size-4" />
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-bold">My previous mining requests</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Read-only history is preserved. New agency-mediated contract purchases and payment
              submissions are disabled; existing records are not changed.
            </p>
          </div>
          {!userId ? (
            <p className="mt-4 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
              Sign in to view your own historical mining requests.
            </p>
          ) : null}
          {userId && requestsQuery.isPending ? (
            <p className="mt-4 text-sm text-muted-foreground">Loading your requests…</p>
          ) : null}
          {userId && requestsQuery.isError ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              Your requests could not be loaded. Refresh or sign in again.
            </p>
          ) : null}
          {userId && requestsQuery.isSuccess && requests.length === 0 ? (
            <p className="mt-4 rounded-lg border p-4 text-sm text-muted-foreground">
              No previous mining requests were found on your account.
            </p>
          ) : null}
          {userId && requests.length > 0 ? (
            <div className="mt-4 space-y-3">
              {requests.map((request) => (
                <article key={request.id} className="space-y-2 rounded-xl border bg-card p-4">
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
                    <p className="text-sm text-muted-foreground">
                      Admin note: {request.admin_note}
                    </p>
                  ) : null}
                  {request.provider_contract_reference ? (
                    <div className="rounded-lg bg-muted/50 p-3 text-sm">
                      <p className="font-semibold">
                        Historical provider reference: {request.provider_contract_reference}
                      </p>
                      {request.activation_note ? (
                        <p className="mt-1 text-muted-foreground">{request.activation_note}</p>
                      ) : null}
                      {request.activated_at ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Recorded activation: {new Date(request.activated_at).toLocaleString()}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {request.completed_at ? (
                    <p className="text-sm text-muted-foreground">
                      Recorded completion: {new Date(request.completed_at).toLocaleString()}
                    </p>
                  ) : null}
                  {request.payment ? (
                    <div className="rounded-lg bg-muted/50 p-3 text-sm">
                      <p className="font-semibold">
                        Historical payment status:{" "}
                        <span className="capitalize">{request.payment.status}</span>
                      </p>
                      <p className="mt-1 break-all text-muted-foreground">
                        {request.payment.method === "momo"
                          ? `MTN MoMo · ${request.payment.transaction_reference ?? "Reference pending"}`
                          : `USDT ${request.payment.crypto_network} · ${request.payment.tx_hash ?? "Hash pending"}`}
                      </p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border p-5 sm:p-6">
          <h2 className="font-semibold">How member mining is intended to work</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li>Choose a provider and confirm that its services are available to you in Rwanda.</li>
            <li>Create and verify your own provider account, then review all costs and risks.</li>
            <li>Purchase and manage any contract directly with that provider, if you choose.</li>
            <li>
              Mining data and rewards will appear here only after the provider independently
              verifies them.
            </li>
          </ol>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Provider account linking, live order creation, mining telemetry and payouts are not
            enabled yet. No hashrate, reward or balance is simulated.
          </p>
        </section>

        <section className="rounded-2xl border p-5 sm:p-6">
          <h2 className="font-semibold">Profit and commission policy</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Commissions apply only to verified, realized net mining profit—not deposits, contract
            principal, transfers, estimates or unverified rewards. Without an eligible referrer: 20%
            platform and 80% member. With an eligible referrer: 15% platform, 5% referrer and 80%
            member.
          </p>
        </section>
      </main>
    </>
  );
}
