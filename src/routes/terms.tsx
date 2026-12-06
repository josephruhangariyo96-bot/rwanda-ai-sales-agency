import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function TermsPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.terms.title} subtitle={t.legal.updated} />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
        {t.terms.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            <p className="mt-2 text-muted-foreground">{s.p}</p>
          </section>
        ))}
      </div>
    </>
  );
}

export const Route = createFileRoute("/terms")({
  head: () => pageHead("Terms of Service", "Read the terms and conditions for using Rwanda AI Sales Agency services and website.", { path: "/terms" }),
  component: TermsPage,
});