import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/mining-memberships")({
  head: () =>
    pageHead(
      "Crypto Harvest Hub Mining Memberships",
      "Choose a time-limited membership for access to the Crypto Harvest Hub and Unified Mining Center.",
      { path: "/mining-memberships" },
    ),
  component: MiningMembershipsPage,
});

const plans = [
  {
    slug: "mining_starter" as const,
    name: "Mining Starter",
    price: "$25",
    duration: "30 days",
    description:
      "A short first membership to explore the mining dashboard and eligible opportunities.",
    features: [
      "30 days of membership access",
      "Crypto Harvest Hub member dashboard",
      "Access to eligible verified opportunities",
      "Contract purchases remain separate",
    ],
  },
  {
    slug: "mining_professional" as const,
    name: "Mining Professional",
    price: "$50",
    duration: "90 days",
    description: "A 90-day membership period for members who want continued platform access.",
    features: [
      "90 days of membership access",
      "Crypto Harvest Hub member dashboard",
      "Access to eligible verified opportunities",
      "Contract purchases remain separate",
    ],
  },
  {
    slug: "mining_monthly" as const,
    name: "Mining Monthly",
    price: "$100",
    duration: "30 days",
    description: "A monthly membership that can be renewed after each period.",
    features: [
      "30 days of membership access",
      "Crypto Harvest Hub member dashboard",
      "Access to eligible verified opportunities",
      "Renew manually each month",
    ],
  },
];

function MiningMembershipsPage() {
  return (
    <>
      <PageHeader
        title="Crypto Harvest Hub Memberships"
        subtitle="Choose a separate mining membership. These plans do not change the Rwanda AI Sales Agency service packages."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.slug}
            className="flex flex-col rounded-2xl border border-border bg-card p-6"
          >
            <h2 className="text-xl font-semibold">{plan.name}</h2>
            <p className="mt-3 text-4xl font-bold">{plan.price}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <Clock3 className="size-4" />
              {plan.duration}
            </p>
            <p className="mt-4 text-sm text-muted-foreground">{plan.description}</p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                  {feature}
                </li>
              ))}
            </ul>
            <Button asChild className="mt-6">
              <Link to="/pay" search={{ plan: plan.slug }}>
                Continue to payment
              </Link>
            </Button>
          </article>
        ))}
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-12">
        <div className="flex gap-3 rounded-xl border border-border p-5 text-sm text-muted-foreground">
          <ShieldCheck className="size-5 shrink-0" />
          <p>
            Membership access activates only after an administrator verifies the payment. Membership
            gives access to platform features; it does not guarantee mining rewards, profits,
            recovery of principal, or a payout. Mining contracts, where available, are purchased
            separately and must be independently verified.
          </p>
        </div>
      </div>
    </>
  );
}
