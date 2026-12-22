import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  Pickaxe,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

const siteUrl = "https://rwanda-ai-sales-agency.vercel.app";

export const Route = createFileRoute("/cryptocurrency")({
  head: () =>
    pageHead(
      "Cryptocurrency Learning, Market Data & Mining Safety",
      "Explore cryptocurrency market information, learn about mining and reviewed opportunities, and understand wallet and payout risks with Rwanda AI Sales Agency.",
      { path: "/cryptocurrency" },
    ),
  component: CryptocurrencyGuidePage,
});

function CryptocurrencyGuidePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Cryptocurrency Learning, Market Data & Mining Safety",
    description:
      "An educational guide to cryptocurrency market information, mining concepts, reviewed opportunities and wallet safety.",
    url: `${siteUrl}/cryptocurrency`,
    inLanguage: ["en", "fr", "rw"],
    isPartOf: {
      "@type": "WebSite",
      name: "Rwanda AI Sales Agency",
      url: siteUrl,
    },
    about: [
      { "@type": "Thing", name: "Cryptocurrency" },
      { "@type": "Thing", name: "Proof-of-work mining" },
      { "@type": "Thing", name: "Digital wallet security" },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <PageHeader
        title="Cryptocurrency: Learn, Explore & Check Opportunities"
        subtitle="A clear starting point for cryptocurrency market information, mining education and safer participation — from Rwanda to the world."
      />
      <main className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:py-14">
        <section className="max-w-3xl space-y-4">
          <p className="text-lg leading-8 text-muted-foreground">
            Cryptocurrency services differ widely. Market prices are not mining
            income, an opportunity listing is not a guaranteed reward, and a
            wallet address alone does not prove that a payment has arrived. Check
            official provider terms, country eligibility, fees and withdrawal
            rules before committing money or personal information.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/crypto-market">
                Explore crypto market <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/crypto-harvest-hub">Visit Crypto Harvest Hub</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl border bg-card p-6">
            <ChartNoAxesCombined className="size-7 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">
              Cryptocurrency market information
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Review market data and educational asset profiles. Prices can move
              quickly, and market listings do not establish that an asset can be
              mined or earned for free.
            </p>
            <Link
              className="mt-4 inline-flex items-center text-sm font-semibold text-primary hover:underline"
              to="/crypto-market"
            >
              Open Global Crypto Market <ArrowRight className="ml-2 size-4" />
            </Link>
          </article>

          <article className="rounded-2xl border bg-card p-6">
            <Pickaxe className="size-7 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">
              Mining education and reviewed opportunities
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Learn the difference between proof-of-work mining, cloud services,
              staking, testnets and promotional campaigns. A phone can manage
              accounts, but it is not a practical Bitcoin mining machine.
            </p>
            <Link
              className="mt-4 inline-flex items-center text-sm font-semibold text-primary hover:underline"
              to="/crypto-harvest-hub"
            >
              Explore Crypto Harvest Hub <ArrowRight className="ml-2 size-4" />
            </Link>
          </article>

          <article className="rounded-2xl border bg-card p-6">
            <ShieldCheck className="size-7 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">
              Mining contracts and payment checks
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Review provider evidence, equipment, electricity costs, contract
              terms and payout conditions before requesting a contract. No return
              is guaranteed; do not pay for an offer that has not passed review.
            </p>
            <Link
              className="mt-4 inline-flex items-center text-sm font-semibold text-primary hover:underline"
              to="/crypto-contracts"
            >
              Review mining contracts <ArrowRight className="ml-2 size-4" />
            </Link>
          </article>

          <article className="rounded-2xl border bg-card p-6">
            <BookOpen className="size-7 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">
              Learn before you participate
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Understand network fees, custody, private keys, volatility, scams
              and withdrawal restrictions. Never share a seed phrase, private
              key, password or one-time code.
            </p>
            <Link
              className="mt-4 inline-flex items-center text-sm font-semibold text-primary hover:underline"
              to="/services"
            >
              Explore digital services <ArrowRight className="ml-2 size-4" />
            </Link>
          </article>
        </section>

        <section className="rounded-2xl border bg-muted/30 p-6 sm:p-8">
          <h2 className="text-2xl font-bold">Important safety notes</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li>
              Do not treat estimates, points, deposits or unverified claims as
              withdrawable profit.
            </li>
            <li>
              Confirm the official provider domain and check whether services
              are available in your country.
            </li>
            <li>
              Never send funds to an individual wallet based only on a chat
              message or social post.
            </li>
            <li>
              Mining involves costs and risks; equipment, hashrate, electricity
              and pool fees affect results.
            </li>
          </ul>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            This page is educational information, not investment, tax or legal
            advice. Digital assets can lose value, and you may lose all money
            committed.
          </p>
        </section>
      </main>
    </>
  );
}
