import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Cpu, Gift, ShieldCheck, Wallet } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      "One place to explore reviewed mining contracts, mining education, free opportunities and account access.",
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

function UnifiedMiningCenterPage() {
  return (
    <>
      <PageHeader
        title="Unified Mining Center"
        subtitle="A single starting point for mining contracts, verified provider activity, free opportunities and your member account."
      />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:py-14">
        <section
          className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7"
        >
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <h2 className="font-semibold">
              Real activity and transparent balances
            </h2>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Mining revenue is not guaranteed. Provider telemetry, free testnet
            rewards and unverified claims are not cash income. A member balance
            is credited only after a qualifying payment or payout has been
            independently verified. Contract principal is kept separate from
            actual net mining profit.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <article className="flex flex-col rounded-2xl border bg-card p-5">
            <Cpu className="size-6 text-primary" />
            <h2 className="mt-4 text-lg font-semibold">Mining contracts</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
              Review provider-backed offers, request a contract, submit payment
              evidence and track its review and activation status.
            </p>
            <Link
              to="/crypto-contracts"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              Explore contracts
              <ArrowRight className="size-4" />
            </Link>
          </article>

          <article className="flex flex-col rounded-2xl border bg-card p-5">
            <Gift className="size-6 text-primary" />
            <h2 className="mt-4 text-lg font-semibold">Crypto Harvest Hub</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
              Explore reviewed mining resources, free opportunities, faucets,
              testnets and learning guides with clear eligibility and payout
              conditions.
            </p>
            <Link
              to="/crypto-harvest-hub"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              Open Crypto Harvest Hub
              <ArrowRight className="size-4" />
            </Link>
          </article>

          <article className="flex flex-col rounded-2xl border bg-card p-5">
            <Wallet className="size-6 text-primary" />
            <h2 className="mt-4 text-lg font-semibold">Member account</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
              Sign in or create an account to access member features. Account
              balances must reflect verified receipts, not estimates or testnet
              points.
            </p>
            <Link
              to="/auth"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              Sign in / register
              <ArrowRight className="size-4" />
            </Link>
          </article>
        </section>

        <section className="rounded-2xl border p-5 sm:p-7">
          <h2 className="text-xl font-semibold">Provider connections</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            ViaBTC, F2Pool and AntPool are supported as read-only provider
            integrations in the protected mining administration area. One ASIC
            normally uses one selected pool with failover endpoints; it does not
            mine on all three pools simultaneously. This website cannot remotely
            start an ASIC without a separately installed and secured local agent.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The private owner mining ledger remains restricted to administrators
            and is separate from member balances and platform commissions.
          </p>
        </section>
      </main>
    </>
  );
}
