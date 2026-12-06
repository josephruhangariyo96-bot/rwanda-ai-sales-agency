import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { LeadForm } from "@/components/site/LeadForm";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function BriefPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.brief.title} subtitle={t.brief.subtitle} />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LeadForm kind="brief" />
      </div>
    </>
  );
}

export const Route = createFileRoute("/brief")({
  head: () => pageHead("Project Brief", "Share your project details with Rwanda AI Sales Agency to receive a suitable scope and quote.", { path: "/brief", noindex: true }),
  component: BriefPage,
});