import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Gift,
  Pickaxe,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

const items = [
  {
    title: "Mining rentals & contracts",
    description: "Review verified providers, fees and payout terms.",
    href: "/crypto-contracts",
    action: "Review offers",
    icon: Pickaxe,
  },
  {
    title: "Free opportunities",
    description: "Explore free learning, faucets, testnets and campaigns.",
    href: "/crypto-harvest-hub",
    action: "Explore opportunities",
    icon: Gift,
  },
  {
    title: "Mining memberships",
    description: "Review membership access and duration.",
    href: "/mining-memberships",
    action: "View memberships",
    icon: ShieldCheck,
  },
  {
    title: "Member mining account",
    description: "Review requests, settlements and withdrawal status.",
    href: "/crypto",
    action: "Open member account",
    icon: UserRound,
  },
  {
    title: "Admin personal mining",
    description: "Manage owner devices and payout evidence.",
    href: "/crypto-mining-admin",
    action: "Open admin mining",
    icon: Wallet,
  },
] as const;

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      "Mining rentals, memberships, free opportunities and admin mining.",
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

// prettier-ignore
function UnifiedMiningCenterPage() {
  return (
    <>
      <PageHeader
        title="Unified Mining Center"
        subtitle="Mining tools for members and admins."
      />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Verified activity, separate balances</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Estimates and pending claims are not income. Only provider-confirmed
            payouts with evidence can become settled funds. Membership and
            contract principal are not mining profit. Returns are not guaranteed.
          </p>
        </section>

        <section className="space-y-4" aria-labelledby="mining-start-heading">
          <div>
            <h2 id="mining-start-heading" className="text-xl font-bold">
              Choose the easiest way to get started
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage these options from your phone or computer. No path
              guarantees income.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <Gift className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">
                1. Start free — no miner needed
              </h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Learn, complete eligible testnet tasks and try official faucets.
                Testnet tokens and points are not cash and cannot be treated as
                withdrawable mining income.
              </p>
              <Link
                to="/crypto-harvest-hub"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Explore free opportunities <ArrowRight className="size-4" />
              </Link>
            </article>

            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <Pickaxe className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">2. Use your own ASIC miner</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                A compatible SHA-256 Antminer does the mining; your phone
                monitors it. Verify pool access, electricity cost, worker shares
                and payout thresholds before relying on rewards.
              </p>
              <Link
                to="/crypto"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Open member mining account <ArrowRight className="size-4" />
              </Link>
            </article>

            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">3. Consider a verified rental</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Independently verify the provider, hardware, hashrate, contract,
                fees, payout rules and Rwanda eligibility before paying.
              </p>
              <Link
                to="/crypto-contracts"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Review contract checks <ArrowRight className="size-4" />
              </Link>
            </article>
          </div>
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            Current status: four verified free resources are testnet or faucet
            opportunities, not cash-paying mining jobs. F2Pool Rwanda eligibility
            is pending. ViaBTC and AntPool are not verified live integrations.
            Production has no recorded member mining settlements or payouts yet.
          </p>
        </section>

        <section
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Mining destinations"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.href}
                className="flex flex-col rounded-2xl border bg-card p-5"
              >
                <Icon className="size-6 text-primary" />
                <h2 className="mt-3 font-semibold">{item.title}</h2>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">
                  {item.description}
                </p>
                <Link
                  to={item.href}
                  className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
                >
                  {item.action}
                  <ArrowRight className="size-4" />
                </Link>
              </article>
            );
          })}
        </section>

        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Pool and free opportunity checks</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            F2Pool, ViaBTC and AntPool are connection targets, not proof of
            active mining or rental availability. Verify provider identity,
            contract, eligibility, fees and payout evidence before payment.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            The free-source monitor checks website reachability only. It does
            not claim rewards, convert testnet tokens or transfer money.
          </p>
        </section>
      </main>
    </>
  );
}
