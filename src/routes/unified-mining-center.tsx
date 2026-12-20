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

const unifiedMiningSubtitle = [
  "One mobile-friendly mining area inside Rwanda AI Sales Agency,",
  "with member and owner accounts kept separate.",
].join(" ");
const miningIconContainerClass =
  "flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary";
const destinationLinkClass = [
  "mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold",
  "text-primary underline-offset-4 hover:underline",
].join(" ");

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      [
        "One mobile-friendly place for verified mining rentals, contracts,",
        "memberships, free opportunities and separate admin mining.",
      ].join(" "),
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

const destinations = [
  {
    title: "Mining rentals & contracts",
    description:
      [
        "Review provider-backed mining power and equipment rental offers.",
        "Each offer must show its provider, algorithm, hashrate, term, price,",
        "fees, payout threshold and evidence before publication.",
      ].join(" "),
    href: "/crypto-contracts",
    action: "Review verified offers",
    icon: Pickaxe,
  },
  {
    title: "Free opportunities",
    description:
      [
        "Explore free learning, faucets, testnets and campaigns.",
        "A source being online does not mean it has a reward, accepts Rwanda",
        "members or pays cash.",
      ].join(" "),
    href: "/crypto-harvest-hub",
    action: "Explore free opportunities",
    icon: Gift,
  },
  {
    title: "Mining memberships",
    description:
      [
        "Compare membership access and duration. Membership access is",
        "separate from mining contract principal and does not guarantee mining income.",
      ].join(" "),
    href: "/mining-memberships",
    action: "View memberships",
    icon: ShieldCheck,
  },
  {
    title: "Member mining account",
    description:
      [
        "Sign in to review your own requests, payment evidence,",
        "provider-confirmed settlements, referral attribution and withdrawal status.",
      ].join(" "),
    href: "/crypto",
    action: "Open member account",
    icon: UserRound,
  },
  {
    title: "Admin personal mining",
    description:
      [
        "A separate, admin-protected area for the owner's own devices,",
        "pool workers, payout evidence and personal mining ledger.",
        "It is not mixed with member balances.",
      ].join(" "),
    href: "/crypto-mining-admin",
    action: "Open admin mining",
    icon: Wallet,
  },
];

function UnifiedMiningCenterPage() {
  return (
    <>
      <PageHeader
        title="Unified Mining Center"
        subtitle={unifiedMiningSubtitle}
      />
      <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:py-10">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <h2 className="font-semibold">
              Verified activity, separate balances
            </h2>
          </div>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-muted-foreground">
            Mining estimates, pending claims and provider-confirmed payouts are
            different records. Only independently verified money received from a
            provider can become settled income. Membership and rental purchase
            principal are not mining profit. No hashrate, rental availability or
            return is invented or guaranteed.
          </p>
        </section>

        <section
          aria-label="Mining center destinations"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {destinations.map(
            ({ title, description, href, action, icon: Icon }) => (
              <article
                key={href}
                className="flex h-full flex-col rounded-2xl border bg-card p-5 sm:p-6"
              >
                <div className={miningIconContainerClass}>
                  <Icon className="size-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold">{title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
                <Link to={href} className={destinationLinkClass}>
                  {action}
                  <ArrowRight className="size-4" />
                </Link>
              </article>
            ),
          )}
        </section>

        <section className="rounded-2xl border p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <Pickaxe className="size-5 text-primary" />
            <h2 className="font-semibold">
              Pool connections and rental checks
            </h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            ViaBTC, F2Pool and AntPool are supported as provider connection
            targets for review and account monitoring. A connection or reachable
            website alone does not prove a miner is running, a rental is available,
            or a payout has been earned. A member should only pay after the provider,
            written contract, country eligibility, full fees and payout evidence
            have been independently reviewed.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Free faucets and testnet tokens remain separate from withdrawable
            mining income. The daily source monitor checks website reachability;
            it does not automatically claim rewards, convert testnet tokens or
            transfer funds. Any cash reward requires provider confirmation and
            verifiable payout evidence first.
          </p>
        </section>
      </main>
    </>
  );
}
