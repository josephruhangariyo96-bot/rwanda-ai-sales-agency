shell: /usr/bin/bash --noprofile --norc -e -o pipefail {0}
##[endgroup]
From https://github.com/josephruhangariyo96-bot/rwanda-ai-sales-agency
 * branch            main       -> FETCH_HEAD
[90m.github/workflows/verify.yml[39m 19ms (unchanged)
src/components/admin/AdminPlatformModules.tsx 92ms
src/components/admin/AutomationCentrePanel.tsx 27ms
[90msrc/routes/_authenticated/admin.tsx[39m 229ms (unchanged)
import { Link } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  Clapperboard,
  Coins,
  Compass,
  Cpu,
  Globe2,
  ShoppingBag,
  Video,
} from "lucide-react";

const modules = [
  {
    title: "AI Market",
    description: "Service catalogue; multi-vendor checkout remains gated.",
    to: "/ai-market",
    icon: ShoppingBag,
  },
  {
    title: "AI Africa Business Hub",
    description: "Business enquiries, marketing services and merchant support.",
    to: "/business-hub",
    icon: Globe2,
  },
  {
    title: "AI World Studio",
    description: "Creative production workflows and studio services.",
    to: "/ai-world-studio",
    icon: Clapperboard,
  },
  {
    title: "Studio workspace",
    description: "Open the content and studio workspace.",
    to: "/studio",
    icon: Video,
  },
  {
    title: "Crypto Harvest Hub",
    description: "Review telemetry; it is not verified reward income.",
    to: "/crypto-harvest-hub",
    icon: Coins,
  },
  {
    title: "Jobs & Careers",
    description: "Recruitment information and candidate enquiries.",
    to: "/jobs-careers",
    icon: BriefcaseBusiness,
  },
  {
    title: "Agency services",
    description: "Review the core agency service catalogue.",
    to: "/services",
    icon: Cpu,
  },
  {
    title: "Payments",
    description: "Shared payment requests; settlement is manually verified.",
    to: "/pay",
    icon: Compass,
  },
] as const;

export function AdminPlatformModules() {
  return (
    <section className="mb-8 space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Platform modules</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          One Rwanda AI Sales Agency platform. Open modules from this secure admin workspace.
          Features needing settlement or external providers stay gated.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {modules.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="font-semibold">{item.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-5 text-muted-foreground">{item.description}</p>
              <span className="mt-4 inline-flex items-center text-xs font-medium text-primary">
                Open module
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
const workflows = [
  {
    title: "Lead follow-up queue",
    module: "Agency CRM",
    detail: "Prepare follow-up drafts for new and overdue leads.",
    state: "Draft-only",
  },
  {
    title: "Order readiness review",
    module: "Orders",
    detail: "Review order ownership, totals and payment status.",
    state: "Review-only",
  },
  {
    title: "AI Market seller moderation",
    module: "AI Market",
    detail: "Flag incomplete seller profiles and listings for review.",
    state: "Review-only",
  },
  {
    title: "Crypto telemetry reconciliation",
    module: "Crypto Harvest Hub",
    detail: "Compare provider observations with approved evidence.",
    state: "Read-only",
  },
  {
    title: "Jobs & Careers triage",
    module: "Jobs & Careers",
    detail: "Organise candidate enquiries for human review.",
    state: "Draft-only",
  },
  {
    title: "Daily business summary",
    module: "Reporting",
    detail: "Summarise leads, orders and manually verified receipts.",
    state: "Draft-only",
  },
] as const;

const approvalRules = [
  "Payment verification, refunds, withdrawals and balance changes",
  "Publishing products, approving sellers or changing ownership",
  "Sending emails, WhatsApp messages or other external communications",
  "Changing roles, access policies, secrets or production schema",
  "Starting mining, payout, trading or provider operations",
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
            <h2 className="mt-1 text-xl font-bold">Suggest-only · human approval required</h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              This centre only organises proposed workflows. It does not run jobs, change records,
              send messages, publish listings or move money.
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
          Each workflow remains a proposal until permissions, audit logging and tests are complete.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workflows.map((workflow) => (
            <article key={workflow.title} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">{workflow.module}</span>
                <span className="rounded-full bg-muted px-2 py-1 text-xs">{workflow.state}</span>
              </div>
              <h4 className="mt-3 font-semibold">{workflow.title}</h4>
              <p className="mt-2 text-sm leading-5 text-muted-foreground">{workflow.detail}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="rounded-xl border p-5">
        <h3 className="font-semibold">Actions requiring explicit admin approval</h3>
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
        Next gate: build and test the approval queue locally, then reconcile production migrations
        before any live database change.
      </p>
    </section>
  );
}
