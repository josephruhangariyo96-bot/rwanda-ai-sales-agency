import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bot,
  Megaphone,
  MessageSquare,
  PenTool,
  ShoppingBag,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/site/WhatsAppIcon";
import { useI18n } from "@/lib/i18n";
import { SERVICE_KEYS, type ServiceKey } from "@/lib/i18n-dict";
import { WHATSAPP_URL } from "@/lib/contact";
import { pageHead, SITE_NAME } from "@/lib/seo";

// The home route ships no og:image, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Rwanda AI Agency | AI Automation & Digital Marketing",
      "Rwanda AI Sales Agency helps businesses in Rwanda and worldwide grow with AI automation, chatbots, WhatsApp Business, digital marketing, AI content and online sales support. English, French and Kinyarwanda.",
      { path: "/" },
    ),
  component: Index,
});

export const SERVICE_ICONS: Record<ServiceKey, typeof Bot> = {
  whatsapp: MessageSquare,
  chatbot: Bot,
  marketing: Megaphone,
  content: PenTool,
  sales: ShoppingBag,
  automation: Workflow,
};

function Index() {
  const { t } = useI18n();
  const h = t.home;
  return (
    <>
      <section className="bg-hero">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-28">
          <p className="inline-flex rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {h.eyebrow}
          </p>
          <h1 className="mt-6 max-w-4xl text-4xl font-extrabold leading-tight sm:text-6xl">
            <span className="text-gradient">{h.title}</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            {h.subtitle}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"
            >
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon /> {t.cta.whatsapp}
              </a>
            </Button>
            <Button asChild size="lg" className="bg-gradient-brand shadow-glow">
              <Link to="/contact">
                {t.cta.enquire} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/pricing">{t.cta.pricing}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a
                href="https://github.com/josephruhangariyo96-bot/rwanda-ai-sales-agency/releases"
                target="_blank"
                rel="noopener noreferrer"
              >
                Android APK
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold sm:text-3xl">{h.whyTitle}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {h.why.map((w) => (
            <div
              key={w.t}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h3 className="font-semibold text-primary">{w.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{w.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold sm:text-3xl">{h.servicesTitle}</h2>
          <p className="mt-2 text-muted-foreground">{h.servicesSub}</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICE_KEYS.map((k) => {
              const Icon = SERVICE_ICONS[k];
              const s = t.services.items[k];
              return (
                <Link
                  key={k}
                  to="/services"
                  hash={k}
                  className="group rounded-2xl border border-border bg-background p-6 transition-colors hover:border-primary/60"
                >
                  <Icon className="size-6 text-primary" />
                  <h3 className="mt-4 font-semibold">{s.t}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm text-primary">
                    {h.learnMore} <ArrowRight className="size-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="rounded-3xl border border-border bg-card p-8 sm:p-12">
          <h2 className="text-2xl font-bold">{h.honestTitle}</h2>
          <p className="mt-3 max-w-3xl text-muted-foreground">
            {h.honestBody}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-3xl bg-gradient-brand p-8 text-primary-foreground sm:p-12">
          <h2 className="text-2xl font-bold sm:text-3xl">{h.ctaTitle}</h2>
          <p className="mt-3 max-w-2xl opacity-90">{h.ctaBody}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary">
              <Link to="/contact">{t.cta.enquire}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link to="/brief">{t.cta.brief}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="android-app" className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col gap-6 rounded-3xl border border-primary/30 bg-card p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              Android app
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Get Rwanda AI Sales Agency on Android
            </h2>
            <p className="mt-3 text-muted-foreground">
              Find the latest Android APK release, version notes and
              installation guidance. Download only a release published by our
              official GitHub project.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="shrink-0 bg-gradient-brand shadow-glow"
          >
            <a
              href="https://github.com/josephruhangariyo96-bot/rwanda-ai-sales-agency/releases"
              target="_blank"
              rel="noopener noreferrer"
            >
              Download Android APK <ArrowRight />
            </a>
          </Button>
        </div>
      </section>
    </>
  );
}
