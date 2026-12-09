export type AutomationMode = "automatic" | "suggest_only" | "manual";

export type AutomationActionRisk = "read_only" | "reversible_internal" | "external_or_financial";

export type AutomationModule =
  "core" | "ai_africa" | "ai_market" | "ai_world_studio" | "jobs_careers" | "crypto_harvest";

export type AutomationWorkflowKey =
  | "lead_triage"
  | "content_draft"
  | "stale_order_reminder_draft"
  | "operations_report"
  | "metrics_aggregation"
  | "duplicate_detection"
  | "admin_notification"
  | "merchant_listing_review_draft"
  | "job_application_triage"
  | "crypto_provider_status_report";

export interface AutomationWorkflowDefinition {
  key: AutomationWorkflowKey;
  module: AutomationModule;
  defaultMode: AutomationMode;
  risk: AutomationActionRisk;
}

/**
 * This registry describes only safe, non-money-moving automation candidates.
 * It is policy metadata, not a scheduler and does not execute any workflow.
 */
export const AUTOMATION_WORKFLOWS: readonly AutomationWorkflowDefinition[] = [
  {
    key: "lead_triage",
    module: "core",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
  {
    key: "content_draft",
    module: "ai_world_studio",
    defaultMode: "suggest_only",
    risk: "reversible_internal",
  },
  {
    key: "stale_order_reminder_draft",
    module: "core",
    defaultMode: "suggest_only",
    risk: "reversible_internal",
  },
  {
    key: "operations_report",
    module: "core",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
  {
    key: "metrics_aggregation",
    module: "core",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
  {
    key: "duplicate_detection",
    module: "ai_market",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
  {
    key: "admin_notification",
    module: "core",
    defaultMode: "suggest_only",
    risk: "reversible_internal",
  },
  {
    key: "merchant_listing_review_draft",
    module: "ai_africa",
    defaultMode: "suggest_only",
    risk: "reversible_internal",
  },
  {
    key: "job_application_triage",
    module: "jobs_careers",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
  {
    key: "crypto_provider_status_report",
    module: "crypto_harvest",
    defaultMode: "suggest_only",
    risk: "read_only",
  },
] as const;

export type AutomationDecision =
  | { outcome: "paused"; reason: "global_pause" | "module_pause" }
  | { outcome: "approval_required"; reason: "high_impact_action" | "manual_mode" }
  | { outcome: "suggest_only"; reason: "suggest_only_mode" }
  | { outcome: "execute_safe"; reason: "automatic_safe_action" };

/**
 * Fail-closed decision helper. High-impact actions can never be auto-executed,
 * even if a caller mistakenly supplies mode="automatic".
 */
export function decideAutomation(input: {
  mode: AutomationMode;
  risk: AutomationActionRisk;
  globalPaused?: boolean;
  modulePaused?: boolean;
}): AutomationDecision {
  if (input.globalPaused) return { outcome: "paused", reason: "global_pause" };
  if (input.modulePaused) return { outcome: "paused", reason: "module_pause" };

  if (input.risk === "external_or_financial") {
    return { outcome: "approval_required", reason: "high_impact_action" };
  }
  if (input.mode === "manual") {
    return { outcome: "approval_required", reason: "manual_mode" };
  }
  if (input.mode === "suggest_only") {
    return { outcome: "suggest_only", reason: "suggest_only_mode" };
  }
  return { outcome: "execute_safe", reason: "automatic_safe_action" };
}
