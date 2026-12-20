import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      "Mining contracts, Crypto Harvest Hub, free opportunities and member account access.",
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

function UnifiedMiningCenterPage() {
  return (
    <>
      <PageHeader
        title="Unified Mining Center"
        subtitle="One mining area inside Rwanda AI Sales Agency."
      />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Verified activity and clear balances</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Mining returns are not guaranteed. Only verified payouts count as
            income.
            Principal, net profit and platform commissions remain separate.
          </p>
        </section>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article className="rounded-2xl border p-5">
            <h2 className="font-semibold">Mining power rentals</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse verified hashrate or equipment rental terms, durations,
              fees,
              and payout rules. Offers stay hidden until admin verification.
            </p>
            <Link to="/crypto-contracts">View rental offers</Link>
          </article>
          <article className="rounded-2xl border p-5">
            <h2 className="font-semibold">Mining contracts</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Review provider-backed offers and track payment and
              activation.
            </p>
            <Link to="/crypto-contracts">Explore contracts</Link>
          </article>
          <article className="rounded-2xl border p-5">
            <h2 className="font-semibold">Crypto Harvest Hub</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Find reviewed free opportunities, faucets, testnets and
              guides.
            </p>
            <Link to="/crypto-harvest-hub">Open Crypto Harvest Hub</Link>
          </article>
          <article className="rounded-2xl border p-5">
            <h2 className="font-semibold">Mining memberships</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Compare the available 30-day Crypto Harvest Hub membership
              options.
            </p>
            <Link to="/mining-memberships">View membership plans</Link>
          </article>
          <article className="rounded-2xl border p-5">
            <h2 className="font-semibold">Member account</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in or register to access member features and
              balances.
            </p>
            <Link to="/auth">Sign in or register</Link>
          </article>
        </section>
        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Mining provider connections</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            ViaBTC, F2Pool and AntPool data is read-only in the protected
            admin area.
            Rental providers and devices are tracked separately. Rented hashrate is
            inactive until provider-side worker and payout evidence are verified.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Owner mining records stay private and separate from member
            funds.
            This website cannot start equipment without a secured local agent.
          </p>
        </section>
      </main>
    </>
  );
}
