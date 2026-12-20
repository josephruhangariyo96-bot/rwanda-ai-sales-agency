import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gift, Pickaxe, ShieldCheck, UserRound, Wallet } from "lucide-react";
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
      <PageHeader
        title="Unified Mining Center"
        subtitle={
          "One mining area inside Rwanda AI Sales Agency. Member and owner accounts stay separate."
        }
      />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <h2 className="font-semibold">Verified activity, separate balances</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Estimates and pending claims are not income. Only provider-confirmed payouts with
            evidence can become settled funds. Membership and contract principal are not mining
            profit. No hashrate, rental availability or return is guaranteed.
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
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
                <Link
                  to={href}
                  className={
                    "mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
                  }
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
            rewards, convert testnet tokens or transfer money. Cash rewards require confirmation
            and verifiable payout evidence from the provider.
          </p>
        </section>
      </main>
    </>
  );
}
