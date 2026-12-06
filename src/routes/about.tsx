import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function AboutPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.about.title} />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12">
        {t.about.body.map((p) => <p key={p} className="text-muted-foreground">{p}</p>)}
        <p className="font-semibold">Joseph Ruhangariyo — {t.about.owner}</p>
        <h2 className="pt-6 text-xl font-semibold">{t.about.valuesTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {t.about.values.map((v) => (
            <div key={v.t} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold text-primary">{v.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{v.d}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export const Route = createFileRoute("/about")({
  head: () => pageHead("About", "Meet Rwanda AI Sales Agency, an owner-led AI and digital business agency founded by Joseph Ruhangariyo in Rwanda and serving businesses internationally.", { path: "/about" }),
  component: AboutPage,
});