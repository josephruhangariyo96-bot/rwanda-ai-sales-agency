import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, ShieldCheck, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-contracts")({
  head: () =>
    pageHead(
      "Crypto Harvest Hub — Provider Connections",
      "Review official mining provider options and connect only your own eligible provider account.",
      "/crypto-contracts",
    ),
  component: CryptoProviderDirectoryPage,
});

const providers = [
  {
    name: "BitFuFu",
    url: "https://www.bitfufu.com/",
    product: "Hosted cloud hashrate and mining services",
  },
  {
    name: "Bitdeer",
    url: "https://www.bitdeer.com/",
    product: "Cloud hashrate and mining infrastructure services",
  },
  {
    name: "NiceHash",
    url: "https://www.nicehash.com/",
    product: "Hashpower marketplace and mining services",
  },
  {
    name: "Mining Rig Rentals",
    url: "https://www.miningrigrentals.com/",
    product: "Marketplace for mining rig rentals",
  },
];

function CryptoProviderDirectoryPage() {
  return (
    <>
      <PageHeader
        title="Crypto Harvest Hub — Provider Connections"
        subtitle="Each member owns, funds and controls their own provider account. The agency does not buy pooled contracts or collect provider payments."
      />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:py-14">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <h2 className="text-lg font-semibold">
              Member-owned provider model
            </h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open and verify your own account directly with a provider. Review
            its terms, fees, identity checks, payout rules and Rwanda
            availability before spending. Buy any service only inside your own
            provider account.
          </p>
        </section>

        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-600" />
            <h2 className="font-semibold">Important eligibility notice</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Rwanda eligibility and the availability of each provider&apos;s
            specific product have not yet been independently confirmed. These
            links are provider candidates, not active integrations or
            guarantees of earnings. Do not send money to the agency or to an
            intermediary to buy mining contracts.
          </p>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold">Official provider websites</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Compare the product type and check availability directly with
              each provider.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {providers.map((provider) => (
              <article
                key={provider.name}
                className="rounded-2xl border bg-card p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{provider.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {provider.product}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border px-2 py-1 text-xs font-medium">
                    Candidate only
                  </span>
                </div>
                <a
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
                  href={provider.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit official provider <ExternalLink className="size-4" />
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            How member connections will work
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li>
              Create and verify your own provider account directly on its
              official website.
            </li>
            <li>
              Confirm in writing that the provider accepts Rwanda residents and
              supports your chosen payout method.
            </li>
            <li>
              Keep your provider password, API secret and recovery codes
              private. Never paste them into this website&apos;s notes or
              support messages.
            </li>
            <li>
              When a secure, provider-approved account-link integration is
              released, connect only your own account using its documented
              least-privilege authorization.
            </li>
            <li>
              Mining data and rewards will appear here only after the provider
              independently verifies them.
            </li>
          </ol>
          <p className="text-xs leading-5 text-muted-foreground">
            Provider account linking, live order creation, mining telemetry and
            payouts are not enabled yet. No hashrate, reward or balance is
            simulated.
          </p>
        </section>

        <section className="rounded-2xl border p-5 sm:p-6">
          <h2 className="font-semibold">Profit and commission policy</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Commissions apply only to independently verified, realized net
            mining profit—not deposits, contract principal, transfers, estimates
            or unverified rewards. Without an eligible referrer: 20% platform
            and 80% member. With an eligible referrer: 15% platform, 5%
            referrer and 80% member.
          </p>
        </section>
      </main>
    </>
  );
}
