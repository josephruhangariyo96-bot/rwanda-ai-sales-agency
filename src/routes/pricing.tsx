import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { PLAN_KEYS } from "@/lib/i18n-dict";
import { publicConfigQuery, pricesFrom } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pricing")({
  head: () => pageHead("AI Agency Pricing in Rwanda", "View transparent pricing for AI chatbot setup, WhatsApp Business, digital marketing and online sales support from Rwanda AI Sales Agency.", { path: "/pricing" }),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicConfigQuery),
  errorComponent: () => <p className="p-8">Pricing could not load. Please refresh.</p>,
  notFoundComponent: () => <p className="p-8">Not found</p>,
  component: Pricing,
});

function Pricing() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(publicConfigQuery);
  const prices = pricesFrom(data);
  return (
    <>
      <PageHeader title={t.pricing.title} subtitle={t.pricing.subtitle} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-3">
        {PLAN_KEYS.map((k) => {
          const p = t.pricing.plans[k];
          return (
            <article key={k} className={`flex flex-col rounded-2xl border bg-card p-6 ${k === "professional" ? "border-primary shadow-glow" : "border-border"}`}>
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>
              <p className="mt-4 text-xs uppercase text-muted-foreground">{t.pricing.indicative}</p>
              <p className="text-4xl font-bold">${prices[k]}<span className="text-sm font-normal text-muted-foreground"> {k === "monthly" ? t.pricing.perMonth : t.pricing.oneTime}</span></p>
              {data.momo.rate ? (
                <p className="text-sm text-muted-foreground">
                  Approx. {new Intl.NumberFormat("en-RW", { style: "currency", currency: "RWF", maximumFractionDigits: 0 }).format(prices[k] * data.momo.rate)} at the configured exchange rate
                </p>
              ) : null}
              <ul className="mt-4 flex-1 space-y-2 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>)}</ul>
              <Button asChild className="mt-6"><Link to="/contact">{t.pricing.choose}</Link></Button>
              <Button asChild variant="outline" className="mt-2"><Link to="/pay" search={{ plan: k }}>{t.pricing.payMomo}</Link></Button>
            </article>
          );
        })}
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-16"><div className="rounded-2xl border border-warning/40 bg-warning/10 p-6"><h2 className="font-semibold">{t.pricing.thirdPartyTitle}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{t.pricing.notes.map((n) => <li key={n}>{n}</li>)}</ul></div></div>
    </>
  );
}