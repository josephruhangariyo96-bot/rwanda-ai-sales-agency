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
  [
    "Mining rentals & contracts",
    "Review verified provider offers, fees and payout terms.",
    "/crypto-contracts",
    "Review offers",
  ],
  [
    "Free opportunities",
    "Explore free learning, faucets, testnets and campaigns.",
    "/crypto-harvest-hub",
    "Explore opportunities",
  ],
  [
    "Mining memberships",
    "Review membership access and duration.",
    "/mining-memberships",
    "View memberships",
  ],
  [
    "Member mining account",
    "Review your requests, settlements and withdrawal status.",
    "/crypto",
    "Open member account",
  ],
  [
    "Admin personal mining",
    "Manage the owner's separate devices and payout evidence.",
    "/crypto-mining-admin",
    "Open admin mining",
  ],
] as const;

const icons = [Pickaxe, Gift, ShieldCheck, UserRound, Wallet];

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      "Mobile access to mining rentals, memberships, free opportunities and separate admin mining.",
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

function UnifiedMiningCenterPage() {
  return (
    <>
      <PageHeader title="Unified Mining Center" subtitle="Mining tools for members and admins." />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <h2 className="font-semibold">Verified activity, separate balances</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Estimates and pending claims are not income. Only provider-confirmed payouts with
            evidence can become settled funds. Membership and contract principal are not mining
            profit. No hashrate, rental availability or return is guaranteed.
          </p>
        </section>

        <section aria-labelledby="mining-start-heading" className="space-y-4">
          <div>
            <h2 id="mining-start-heading" className="text-xl font-bold">
              Choose the easiest way to get started
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              You can manage every option from your phone. Choose a path based on the equipment and
              costs you actually have; none of these paths guarantees income.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <Gift className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">1. Start free — no miner needed</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                Use your phone or computer to learn, complete eligible testnet tasks and try
                official faucets. Testnet tokens and points are not cash and normally cannot be
                withdrawn as real money.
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
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                If you own a compatible SHA-256 Antminer, connect it to a pool account such as
                F2Pool, ViaBTC or AntPool using the manufacturer's setup guide. The phone is for
                monitoring; the ASIC does the mining. Confirm pool access, electricity cost,
                worker shares and payout threshold before relying on earnings.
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
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                Only consider a contract after the provider, real hardware, hashrate, location,
                contract, total fees, payout rules and Rwanda eligibility have been independently
                checked. Do not pay an individual or rely on promised fixed returns.
              </p>
              <Link
                to="/crypto-contracts"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Review contract checks <ArrowRight className="size-4" />
              </Link>
            </article>
          </div>
          <p
            className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm leading-6 text-muted-foreground"
          >
            Current availability: the four verified free opportunities in the member dashboard are
            testnet/faucet resources, not cash-paying mining jobs. The F2Pool entry is still pending
            verification for Rwanda; ViaBTC and AntPool are connection targets, not confirmed live
            integrations. No member mining payouts or active member mining settlements are recorded
            in production yet.
          </p>
        </section>

        <section
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Mining destinations"
        >
          {items.map(([title, description, href, action], index) => {
            const Icon = icons[index];
            return (
              <article key={href} className="flex flex-col rounded-2xl border bg-card p-5">
                <Icon className="size-6 text-primary" />
                <h2 className="mt-3 font-semibold">{title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{description}</p>
                <Link
                  to={href}
                  className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
                >
                  {action}
                  <ArrowRight className="size-4" />
                </Link>
              </article>
            );
          })}
        </section>
        <section className="rounded-2xl border p-5">
          <div className="flex items-center gap-2">
            <Pickaxe className="size-5 text-primary" />
            <h2 className="font-semibold">Pool and free opportunity checks</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            ViaBTC, F2Pool and AntPool are connection targets, not proof of active mining or rental
            availability. Verify provider identity, written contract, Rwanda eligibility, all fees
            and payout evidence before payment.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The daily free-source monitor checks website reachability only. It does not claim
            rewards, convert testnet tokens or transfer money. Cash rewards require confirmation and
            verifiable payout evidence from the provider.
          </p>
        </section>
      </main>
    </>
  );
}
