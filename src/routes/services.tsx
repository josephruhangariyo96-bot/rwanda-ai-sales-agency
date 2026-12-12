import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { SERVICE_KEYS } from "@/lib/i18n-dict";
import { pageHead } from "@/lib/seo";
import { SERVICE_ICONS } from "./index";

export const Route = createFileRoute("/services")({
  head: () =>
    pageHead(
      "AI & Digital Business Services in Rwanda",
      "Explore AI chatbot setup, WhatsApp Business, digital marketing, AI content creation, online sales support and workflow automation from a Rwanda-based agency serving clients worldwide.",
      { path: "/services" },
    ),
  component: Services,
});

function Services() {
  const { t, lang } = useI18n();
  const siteUrl = "https://rwanda-ai-sales-agency.vercel.app";
  const servicesStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/services#webpage`,
        url: `${siteUrl}/services`,
        name: t.services.title,
        description: t.services.subtitle,
        inLanguage: lang,
        breadcrumb: { "@id": `${siteUrl}/services#breadcrumb` },
        mainEntity: SERVICE_KEYS.map((key) => ({
          "@id": `${siteUrl}/services#${key}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${siteUrl}/services#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          {
            "@type": "ListItem",
            position: 2,
            name: t.services.title,
            item: `${siteUrl}/services`,
          },
        ],
      },
      ...SERVICE_KEYS.map((key) => {
        const service = t.services.items[key];
        return {
          "@type": "Service",
          "@id": `${siteUrl}/services#${key}`,
          name: service.t,
          description: service.d,
          provider: { "@id": `${siteUrl}/#organization` },
          areaServed: [
            { "@type": "Country", name: "Rwanda" },
            { "@type": "Continent", name: "Africa" },
            { "@type": "Place", name: "Worldwide" },
          ],
          availableLanguage: ["English", "French", "Kinyarwanda"],
        };
      }),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(servicesStructuredData),
        }}
      />
      <PageHeader
        title={t.services.title}
        subtitle={t.services.subtitle}
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
        {SERVICE_KEYS.map((k) => {
          const s = t.services.items[k];
          const Icon = SERVICE_ICONS[k];
          return (
            <article
              id={k}
              key={k}
              className="scroll-mt-24 rounded-2xl border border-border bg-card p-6"
            >
              <Icon className="size-7 text-primary" />
              <h2 className="mt-4 text-xl font-semibold">{s.t}</h2>
              <p className="mt-2 text-muted-foreground">{s.d}</p>
              <p className="mt-4 text-sm font-medium">
                {t.services.included}
              </p>
              <ul className="mt-2 space-y-2 text-sm">
                {s.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    {p}
                  </li>
                ))}
              </ul>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/contact" search={{ service: k }}>
                  {t.cta.enquire}
                </Link>
              </Button>
            </article>
          );
        })}
      </div>
      <section
        className="mx-auto max-w-4xl px-4 pb-16"
        aria-labelledby="services-faq"
      >
        <h2 id="services-faq" className="text-2xl font-bold">
          Frequently asked questions about AI services in Rwanda
        </h2>
        <p className="mt-2 text-muted-foreground">
          Practical answers about starting an AI app, chatbot or business
          automation project with a Rwanda-based team.
        </p>
        <div className="mt-6 space-y-4">
          <article className="rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">
              Do you serve businesses outside Rwanda?
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Yes. We are based in Rwanda and accept enquiries from businesses
              in Rwanda and internationally. Availability, delivery scope and
              pricing are confirmed after reviewing each project.
            </p>
          </article>
          <article className="rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">
              What AI services can I request?
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              You can enquire about AI chatbots, WhatsApp Business workflows,
              business process automation, marketing content and custom
              digital solutions. Deliverables are agreed before work begins.
            </p>
          </article>
          <article className="rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">
              How do I request an AI app or chatbot?
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Send a project brief through our contact page. We review your
              goals, requirements, scope, timeline and quotation before you
              commit.
            </p>
          </article>
        </div>
        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <h3 className="text-lg font-semibold">
            Have an AI or app project in mind?
          </h3>
          <p className="mt-2 text-muted-foreground">
            Tell us what you need. We will review the requirements and prepare
            a clear proposal before work starts.
          </p>
          <Button asChild className="mt-5">
            <Link to="/contact">{t.cta.enquire}</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
