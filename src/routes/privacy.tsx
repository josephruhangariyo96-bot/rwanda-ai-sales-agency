import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function PrivacyPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.privacy.title} subtitle={t.legal.updated} />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
        {t.privacy.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            <p className="mt-2 text-muted-foreground">{s.p}</p>
          </section>
        ))}
      </div>
    </>
  );
}

export const Route = createFileRoute("/privacy")({
  head: () => pageHead("Privacy Policy", "Read the privacy policy for Rwanda AI Sales Agency and learn how enquiry and customer information is handled.", { path: "/privacy" }),
  component: PrivacyPage,
});