import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gift, Pickaxe, ShieldCheck, UserRound, Wallet } from "lucide-react";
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
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-3xl">
              <h2 className="text-lg font-semibold">Use one mining account on your phone and computer</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sign in with the same member account on Android, iPhone, laptop or desktop. The
                dashboard adapts to the screen: use the phone for quick checks and approvals, or
                a computer for a wider view. If you use both, pair the computer from your signed-in
                member dashboard and approve its one-time device code on your phone.
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Important: your phone or computer controls and monitors the account; actual
                proof-of-work mining runs on verified provider hardware or a compatible miner.
                Opening this dashboard does not create hashrate or guarantee rewards.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-48">
              <Link to="/crypto" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-center text-sm font-semibold text-primary-foreground">
                Open member dashboard <ArrowRight className="ml-2 size-4" />
              </Link>
              <Link to="/auth" search={{ redirect: "/crypto" }} className="inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-center text-sm font-semibold">
                Sign in or create account
              </Link>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Admin personal mining stays separate</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                The administrator keeps a separate personal mining workspace in the Admin Dashboard.
                Admin devices, provider contracts, mining activity, rewards and payouts must use the
                admin ledger and must never be mixed with member devices, balances, rewards or payouts.
                Member commissions are accounted for separately under the verified net-profit rules.
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Admin personal mining is not member mining and does not create earnings until a real
                provider or miner confirms hashrate and a payout is independently verified.
              </p>
            </div>
            <Link to="/crypto-mining-admin" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border px-4 py-2 text-center text-sm font-semibold">
              Open admin mining <ArrowRight className="ml-2 size-4" />
            </Link>
          </div>
        </section>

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
            Current status: free resources are testnet or faucet opportunities, not cash-paying mining jobs. Hosted providers below remain candidates until Rwanda eligibility, live hashrate delivery and a real payout are independently evidenced. Production has no recorded member mining settlements or payouts yet.
          </p>
          <div className="space-y-3 rounded-xl border p-4">
            <div>
              <h3 className="font-semibold">Hosted mining providers to compare</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                These are public cloud/hosted-hashrate or hashrate-marketplace candidates, not approved offers. Rwanda account eligibility, live capacity, final price, contract terms and a successful test payout must be checked before any member is asked to pay. No earnings are guaranteed.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">BitFuFu — cloud hashrate / miner hosting</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Publishes cloud-mining plans and miner-with-hosting listings. Its published S21XP
                  listing shows 270 TH/s and a hosting fee of $0.068/kWh; that is a listing snapshot,
                  not a profit estimate or confirmation of Rwanda availability.
                </p>
                <a href="https://www.bitfufu.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official BitFuFu site</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: candidate. Rwanda is not named in BitFuFu's published cloud-hashrate restricted-country list, but that does not guarantee account/KYC approval. Verify before payment.</span>
                <a href="https://www.bitfufu.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open provider to register / check access</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">Bitdeer — cloud hashrate plans</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Publishes BTC hashrate plans with separate hashrate and electricity/operations fees.
                  Some plans are limited or sold out; confirm a currently purchasable plan and all
                  recurring fees before comparing returns.
                </p>
                <a href="https://www.bitdeer.com/cloud-mining" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official Bitdeer cloud mining</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: candidate. Bitdeer's product restrictions are not exhaustive; confirm Rwanda cloud-mining access with support/KYC before payment.</span>
                <a href="https://www.bitdeer.com/cloud-mining" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open cloud plans / check access</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">NiceHash — hashrate marketplace</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Marketplace for buying/selling hashrate, not a fixed hosted-mining contract. Requires
                  pool configuration and careful price/fee/profitability checks; intended for experienced
                  users, not a guaranteed-earnings offer.
                </p>
                <a href="https://www.nicehash.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official NiceHash site</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: advanced candidate. Full KYC is required; country and product eligibility must be confirmed.</span>
                <a href="https://www.nicehash.com/my/register" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open NiceHash registration</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">ECOS — cloud mining & miner hosting</h4>
                <p className="mt-1 text-sm text-muted-foreground">Offers BTC cloud-mining contracts and hosting-related services. Check live contract duration, service charges, payout threshold, cancellation terms and country eligibility on the official site.</p>
                <a href="https://ecos.am/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official ECOS site</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: candidate. Rwanda access, KYC and currently available contracts have not been verified by this agency.</span>
                <a href="https://ecos.am/" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open ECOS / check access</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">Mining Rig Rentals — on-demand hashrate marketplace</h4>
                <p className="mt-1 text-sm text-muted-foreground">Marketplace where renters choose listed mining rigs, algorithm and pool destination. This is short-term rented hashrate from marketplace sellers, not a fixed cloud-mining contract; compare rig delivery, rental price, accepted shares and pool payout rules.</p>
                <a href="https://www.miningrigrentals.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official Mining Rig Rentals</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: marketplace candidate. Rwanda account/payment eligibility and live SHA-256 rig inventory have not been verified by this agency. Rental profitability is not guaranteed.</span>
                <a href="https://www.miningrigrentals.com/register" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open marketplace / check access</a>
              </article>
            </div>
            <p className="text-xs text-muted-foreground">
              Members can open the official provider pages above now to create or check their own accounts.
              This is an external provider hand-off, not an in-app purchase or connected API. Do not send
              money until the provider confirms Rwanda eligibility, exact order terms and total cost.
              The agency does not collect provider passwords or member deposits through these links.
            </p>
            <p className="text-xs text-muted-foreground">
              A provider is promoted to Verified only after legal identity, Rwanda eligibility, live
              hashrate delivery, complete fees, payout threshold/schedule, withdrawal test and refund
              terms are independently evidenced. A mining pool is not itself a hosted-hashrate contract.
            </p>
          </div>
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
          <h2 className="font-semibold">Hosted mining and free opportunity checks</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Hosted-mining candidates are not proof of active mining or rental availability. Verify provider identity, contract, Rwanda eligibility, fees, live hashrate and payout evidence before payment.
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
