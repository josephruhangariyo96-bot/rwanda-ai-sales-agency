import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { LeadForm } from "@/components/site/LeadForm";
import { useI18n } from "@/lib/i18n";
import { OWNER_EMAIL, WHATSAPP_DISPLAY, WHATSAPP_URL } from "@/lib/contact";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  validateSearch: (s: Record<string, unknown>): { service?: string } => (typeof s["service"] === "string" ? { service: s["service"] } : {}),
  head: () => pageHead("Contact Rwanda AI Sales Agency", "Contact our Rwanda-based AI agency for chatbots, AI automation, WhatsApp Business, digital marketing and online sales support. Enquire by email or WhatsApp.", { path: "/contact" }),
  component: Contact,
});

function Contact() {
  const { t } = useI18n();
  const { service } = Route.useSearch();
  return (
    <>
      <PageHeader title={t.contact.title} subtitle={t.contact.subtitle} />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[2fr_1fr]">
        <LeadForm kind="enquiry" {...(service ? { defaultService: service } : {})} />
        <aside className="space-y-3 rounded-2xl border border-border bg-card p-6 text-sm">
          <h2 className="font-semibold">{t.contact.direct}</h2>
          <p>{t.contact.email}: <a className="text-primary" href={`mailto:${OWNER_EMAIL}`}>{OWNER_EMAIL}</a></p>
          <p>{t.contact.whatsapp}: <a className="text-primary" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">{WHATSAPP_DISPLAY}</a></p>
          <p className="text-muted-foreground">{t.contact.location}</p>
        </aside>
      </div>
    </>
  );
}