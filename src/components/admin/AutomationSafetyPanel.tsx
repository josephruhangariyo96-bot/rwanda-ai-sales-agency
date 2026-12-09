import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AUTOMATION_WORKFLOWS } from "@/lib/automation-policy";

const moduleLabels: Record<string, string> = {
  core: "Core operations",
  ai_africa: "AI Africa Business Hub",
  ai_market: "AI Market",
  ai_world_studio: "AI World Studio",
  jobs_careers: "Jobs & Careers",
  crypto_harvest: "Crypto Harvest Hub",
};

const workflowLabels: Record<string, string> = {
  lead_triage: "Lead triage suggestions",
  content_draft: "Content draft generation",
  stale_order_reminder_draft: "Stale-order reminder drafts",
  operations_report: "Operations reports",
  metrics_aggregation: "Metrics aggregation",
  duplicate_detection: "Marketplace duplicate detection",
  admin_notification: "Admin notifications",
  merchant_listing_review_draft: "Merchant listing review drafts",
  job_application_triage: "Job application triage",
  crypto_provider_status_report: "Crypto provider status reports",
};

const riskLabels: Record<string, string> = {
  read_only: "Read-only",
  reversible_internal: "Internal draft / reversible",
  external_or_financial: "External or financial — approval required",
};

export function AutomationSafetyPanel() {
  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-warning/50 bg-warning/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
          <div>
            <h2 className="text-lg font-semibold">Automation safety centre — foundation</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              These are registered workflow candidates, not active scheduled jobs. Every workflow
              defaults to suggestion-only. No customer messages, publishing, ad spend, payment
              verification, refunds, commissions, balance changes or payouts are triggered here.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AUTOMATION_WORKFLOWS.map((workflow) => (
          <article key={workflow.key} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium">{workflowLabels[workflow.key] ?? workflow.key}</h3>
              <Badge variant="secondary">Suggestion only</Badge>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {moduleLabels[workflow.module] ?? workflow.module}
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-success" />
              {riskLabels[workflow.risk]}
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5">
        <h3 className="font-semibold">Actions that always need your approval</h3>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>• Sending messages to customers or leads</li>
          <li>• Publishing listings, posts or campaigns</li>
          <li>• Spending or changing advertising budgets</li>
          <li>• Verifying payments or issuing refunds</li>
          <li>• Changing commissions or financial balances</li>
          <li>• Processing withdrawals or crypto payouts</li>
          <li>• Changing member roles or access</li>
          <li>• Production deployments or database migrations</li>
        </ul>
      </div>

      <p className="text-xs text-muted-foreground">
        Workflow schedules, persistent settings, execution history and the approval queue are not
        connected yet. This panel intentionally provides visibility only until server-side
        authorization, audit logging and reviewed database changes are implemented.
      </p>
    </section>
  );
}
