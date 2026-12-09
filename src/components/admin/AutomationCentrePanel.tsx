const workflows = [
  {
    title: "Lead follow-up queue",
    module: "Agency CRM",
    detail:
      "Identify new and overdue leads, prepare a follow-up draft, and leave sending to an admin.",
    state: "Draft-only",
  },
  {
    title: "Order readiness review",
    module: "Orders",
    detail:
      "Check order completeness, ownership, item totals and payment status before fulfilment.",
    state: "Review-only",
  },
  {
    title: "AI Market seller moderation",
    module: "AI Market",
    detail: "Flag incomplete seller profiles and product listings for a human review.",
    state: "Review-only",
  },
  {
    title: "Crypto telemetry reconciliation",
    module: "Crypto Harvest Hub",
    detail:
      "Compare read-only provider observations with approved evidence; never create reward credits from telemetry.",
    state: "Read-only",
  },
  {
    title: "Jobs & Careers triage",
    module: "Jobs & Careers",
    detail:
      "Organise candidate enquiries for human review without promising interviews or employment.",
    state: "Draft-only",
  },
  {
    title: "Daily business summary",
    module: "Reporting",
    detail:
      "Prepare a summary of leads, orders and manually verified receipts for admin review.",
    state: "Draft-only",
  },
] as const;

const approvalRules = [
  "Payment verification, refunds, withdrawals and balance changes",
  "Publishing products, approving sellers or changing marketplace ownership",
  "Sending emails, WhatsApp messages or other external communications",
  "Changing user roles, access policies, secrets or production database schema",
  "Starting mining, payout, trading or other external-provider operations",
] as const;

export function AutomationCentrePanel() {
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-warning/50 bg-warning/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-warning">
              Safety mode
            </p>
            <h2 className="mt-1 text-xl font-bold">
              Suggest-only · human approval required
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              This centre currently documents and organises proposed workflows. It does not
              run jobs, change records, send messages, publish listings or move money.
            </p>
          </div>
          <span className="rounded-full border border-warning/40 px-3 py-1 text-xs font-semibold">
            No live automations
          </span>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold">Integrated workflow catalogue</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          These workflows cover the modules in the single Rwanda AI Sales Agency platform.
          Each remains a proposal until persistence, permissions, audit logging and tests
          are complete.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workflows.map((workflow) => (
            <article key={workflow.title} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {workflow.module}
                </span>
                <span className="rounded-full bg-muted px-2 py-1 text-xs">
                  {workflow.state}
                </span>
              </div>
              <h4 className="mt-3 font-semibold">{workflow.title}</h4>
              <p className="mt-2 text-sm leading-5 text-muted-foreground">
                {workflow.detail}
              </p>
            </article>
          ))}
        </div>
      </div>

      <div className="rounded-xl border p-5">
        <h3 className="font-semibold">
          Actions that always need an explicit admin approval
        </h3>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          {approvalRules.map((rule) => (
            <li key={rule} className="flex gap-2">
              <span className="text-warning" aria-hidden="true">
                •
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">
        Next engineering gate: define a durable approval queue and audit schema in
        local/test Supabase, add role and ownership tests, then reconcile production
        migrations before any live database change.
      </p>
    </section>
  );
}
