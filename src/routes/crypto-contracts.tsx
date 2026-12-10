import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bolt,
  Cpu,
  FileSearch,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-contracts")({
  head: () =>
    pageHead(
      "Crypto Mining Contracts",
      "Explore independently verifiable cryptocurrency mining contracts, infrastructure evidence, contract terms and risk disclosures.",
      "/crypto-contracts",
    ),
  component: CryptoContracts,
});

const checks = [
  {
    icon: Bolt,
    title: "Electricity & facility",
    body: "Facility location, power source, operating capacity and evidence that the mining site is active.",
  },
  {
    icon: Cpu,
    title: "Hardware & hashrate",
    body: "Mining hardware model, ownership or hosting evidence, measured hashrate and pool information.",
  },
  {
    icon: FileSearch,
    title: "Contract terms",
    body: "Provider identity, contract duration, fees, minimum purchase, payout rules, maintenance and cancellation terms.",
  },
  {
    icon: ShieldCheck,
    title: "Independent checks",
    body: "Evidence review, counterparty checks and applicable legal and regulatory review before any offer can be activated.",
  },
];

function CryptoContracts() {
  return (
    <>
      <PageHeader
        title="Crypto Mining Contracts"
        subtitle="Review mining infrastructure and contract terms before making any commitment. We publish an offer only after its evidence has been checked."
      />

      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="size-3.5" /> No verified offers published yet
            </span>
            <span className="text-xs text-muted-foreground">Marketplace onboarding</span>
          </div>
          <h2 className="mt-4 text-2xl font-bold sm:text-3xl">Verified mining offers only</h2>
          <p className="mt-3 max-w-3xl text-muted-foreground">
            We are preparing the verification process for real mining operations that use
            electricity and physical mining equipment. No provider or contract is currently listed
            as verified, so purchases and crypto deposits are not enabled on this page.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/contact">
                Ask about mining contracts <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/how-it-works">How our review works</Link>
            </Button>
          </div>
        </div>

        <div className="mt-12">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
              Due diligence checklist
            </p>
            <h2 className="mt-2 text-2xl font-bold">What every contract must show</h2>
            <p className="mt-2 text-muted-foreground">
              Missing information will be marked as not supplied or not independently verified. It
              will never be presented as a confirmed fact.
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {checks.map(({ icon: Icon, title, body }) => (
              <article key={title} className="rounded-2xl border border-border bg-card p-6">
                <Icon className="size-7 text-primary" />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </div>

        <section className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="flex items-center gap-2 text-primary">
            <BadgeCheck className="size-5" />
            <h2 className="text-lg font-semibold">Member profit & payout transparency</h2>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
            Members will be able to see their actual mining results in their account when a real
            contract is active and the provider supplies verifiable payout evidence. The statement
            will separate gross mining revenue, electricity and hosting costs, maintenance and pool
            fees, and net realized profit.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Gross mining revenue", "Verified mining proceeds"],
              ["Operating costs", "Electricity, hosting and maintenance"],
              ["Pool & service fees", "Itemized deductions"],
              ["Net realized profit", "After verified costs and fees"],
            ].map(([label, detail]) => (
              <div key={label} className="rounded-xl border border-border p-4">
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            No estimated amount will be shown as earned profit. Each reported payout will include
            its period, asset, verification status and transaction reference where available.
            Unverified or projected figures will be labelled separately.
          </p>
        </section>

        <section className="mt-8 rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
          <h2 className="text-lg font-semibold">How Rwanda AI Sales Agency earns</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
            The marketplace is designed to retain a disclosed 5% platform service fee from each
            successfully received and verified contract payment. The remaining 95% is allocated to
            the mining provider, subject to the signed provider agreement and settlement checks. The
            fee is shown separately before a member confirms a purchase request.
          </p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            This is a proposed marketplace fee, not current income or a guaranteed earning. The
            agency records revenue only after a real payment is confirmed; pending requests,
            projections and unverified transactions do not count as profit.
          </p>
        </section>

        <div className="mt-12 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-primary">
              <BadgeCheck className="size-5" />
              <h2 className="text-lg font-semibold">How a purchase will work</h2>
            </div>
            <ol className="mt-5 space-y-4 text-sm text-muted-foreground">
              <li>
                <strong className="text-foreground">1. Compare:</strong> Review the provider,
                facility evidence, hashrate, fees, contract term and payout conditions.
              </li>
              <li>
                <strong className="text-foreground">2. Understand:</strong> Read the complete
                contract and risk disclosure before submitting a request.
              </li>
              <li>
                <strong className="text-foreground">3. Request review:</strong> A member submits a
                purchase request. It remains pending until the provider, payment and eligibility
                checks are completed.
              </li>
              <li>
                <strong className="text-foreground">4. Confirm:</strong> Any payment instructions
                are shown only for an approved offer and configured payment network.
              </li>
            </ol>
          </section>
          <aside className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="size-5" />
              <h2 className="font-semibold">Important risk notice</h2>
            </div>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Mining contracts are high-risk. Crypto prices, network difficulty, electricity costs,
              equipment failure, provider insolvency and downtime can reduce or eliminate returns.
              You may lose some or all of the amount paid. No profit, payout, uptime or return is
              guaranteed.
            </p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Listing and sales will remain disabled until the provider evidence, contract documents
              and applicable legal requirements have been reviewed. This page is not an investment
              offer or financial advice.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
