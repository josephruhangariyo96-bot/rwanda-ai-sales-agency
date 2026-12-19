import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { LeadForm } from "@/components/site/LeadForm";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

function BriefPage() {
  const { t } = useI18n();
  const { service } = Route.useSearch();
  return (
    <>
      <PageHeader title={t.brief.title} subtitle={t.brief.subtitle} />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LeadForm kind="brief" {...(service ? { defaultService: service } : {})} />
      </div>
    </>
  );
}

export const Route = createFileRoute("/brief")({
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search.service === "string" ? { service: search.service } : {},
  head: () =>
    pageHead(
      "Project Brief",
      "Share your project requirements and budget with Rwanda AI Sales Agency to receive a tailored scope and quotation.",
      { path: "/brief", noindex: true },
    ),
  component: BriefPage,
});
