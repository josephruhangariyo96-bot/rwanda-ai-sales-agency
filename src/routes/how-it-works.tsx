import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function HowItWorksPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.how.title} subtitle={t.how.subtitle} />
      <ol className="mx-auto grid max-w-4xl gap-4 px-4 py-12">
        {t.how.steps.map((s) => (
          <li key={s.t} className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-semibold text-primary">{s.t}</h2>
            <p className="mt-2 text-muted-foreground">{s.d}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

export const Route = createFileRoute("/how-it-works")({
  head: () => pageHead("How Our AI Agency Works", "See the simple five-step process for starting an AI, digital marketing or online sales project with Rwanda AI Sales Agency.", { path: "/how-it-works" }),
  component: HowItWorksPage,
});