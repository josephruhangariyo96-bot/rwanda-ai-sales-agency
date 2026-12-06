import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { SERVICE_KEYS } from "@/lib/i18n-dict";
import { pageHead } from "@/lib/seo";
import { SERVICE_ICONS } from "./index";

export const Route = createFileRoute("/services")({
  head: () => pageHead("AI & Digital Business Services in Rwanda", "Explore AI chatbot setup, WhatsApp Business, digital marketing, AI content creation, online sales support and workflow automation from a Rwanda-based agency serving clients worldwide.", { path: "/services" }),
  component: Services,
});

function Services() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.services.title} subtitle={t.services.subtitle} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
        {SERVICE_KEYS.map((k) => {
          const s = t.services.items[k];
          const Icon = SERVICE_ICONS[k];
          return (
            <article id={k} key={k} className="scroll-mt-24 rounded-2xl border border-border bg-card p-6">
              <Icon className="size-7 text-primary" />
              <h2 className="mt-4 text-xl font-semibold">{s.t}</h2>
              <p className="mt-2 text-muted-foreground">{s.d}</p>
              <p className="mt-4 text-sm font-medium">{t.services.included}</p>
              <ul className="mt-2 space-y-2 text-sm">
                {s.points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{p}</li>)}
              </ul>
              <Button asChild variant="outline" className="mt-6"><Link to="/contact" search={{ service: k }}>{t.cta.enquire}</Link></Button>
            </article>
          );
        })}
      </div>
    </>
  );
}