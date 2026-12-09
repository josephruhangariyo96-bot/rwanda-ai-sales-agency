export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";
export type ApprovalDecision = "approve" | "reject" | "cancel";
export type ApprovalModule =
  | "core"
  | "ai_africa"
  | "ai_market"
  | "ai_world_studio"
  | "jobs_careers"
  | "crypto_harvest";
export type ApprovalAction =
  | "customer_message"
  | "publish_content"
  | "paid_advertising"
  | "payment_verification"
  | "refund"
  | "commission_change"
  | "balance_change"
  | "crypto_payout"
  | "membership_change"
  | "production_deploy"
  | "database_migration";

export interface ApprovalRequestInput {
  module: ApprovalModule;
  action: ApprovalAction;
  title: string;
  summary: string;
  requestedBy: string;
  idempotencyKey: string;
}

export type ApprovalRequestValidation =
  | { valid: true; value: ApprovalRequestInput }
  | {
      valid: false;
      reason:
        | "invalid_module"
        | "invalid_action"
        | "invalid_title"
        | "invalid_summary"
        | "invalid_requester"
        | "invalid_idempotency_key";
    };

const modules = new Set<ApprovalModule>([
  "core",
  "ai_africa",
  "ai_market",
  "ai_world_studio",
  "jobs_careers",
  "crypto_harvest",
]);

const actions = new Set<ApprovalAction>([
  "customer_message",
  "publish_content",
  "paid_advertising",
  "payment_verification",
  "refund",
  "commission_change",
  "balance_change",
  "crypto_payout",
  "membership_change",
  "production_deploy",
  "database_migration",
]);

/** Validates a display-safe request envelope; it does not authenticate, persist, approve, or execute work. */
export function validateApprovalRequest(
  input: unknown,
): ApprovalRequestValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { valid: false, reason: "invalid_module" };
  }

  const candidate = input as Record<string, unknown>;
  if (
    typeof candidate.module !== "string" ||
    !modules.has(candidate.module as ApprovalModule)
  ) {
    return { valid: false, reason: "invalid_module" };
  }
  if (
    typeof candidate.action !== "string" ||
    !actions.has(candidate.action as ApprovalAction)
  ) {
    return { valid: false, reason: "invalid_action" };
  }
  if (typeof candidate.title !== "string") {
    return { valid: false, reason: "invalid_title" };
  }
  if (typeof candidate.summary !== "string") {
    return { valid: false, reason: "invalid_summary" };
  }
  if (typeof candidate.requestedBy !== "string") {
    return { valid: false, reason: "invalid_requester" };
  }
  if (typeof candidate.idempotencyKey !== "string") {
    return { valid: false, reason: "invalid_idempotency_key" };
  }

  const title = candidate.title.trim();
  if (title.length < 3 || title.length > 120) {
    return { valid: false, reason: "invalid_title" };
  }

  const summary = candidate.summary.trim();
  if (summary.length < 1 || summary.length > 1000) {
    return { valid: false, reason: "invalid_summary" };
  }

  const requestedBy = candidate.requestedBy.trim();
  if (requestedBy.length < 1 || requestedBy.length > 128) {
    return { valid: false, reason: "invalid_requester" };
  }

  const idempotencyKey = candidate.idempotencyKey.trim();
  if (!/^[A-Za-z0-9:_-]{12,128}$/.test(idempotencyKey)) {
    return { valid: false, reason: "invalid_idempotency_key" };
  }

  return {
    valid: true,
    value: {
      module: candidate.module as ApprovalModule,
      action: candidate.action as ApprovalAction,
      title,
      summary,
      requestedBy,
      idempotencyKey,
    },
  };
}

export type ApprovalTransition =
  | { allowed: true; nextStatus: Exclude<ApprovalStatus, "pending"> }
  | {
      allowed: false;
      reason: "admin_required" | "not_pending" | "invalid_decision";
    };

/** Pure lifecycle policy only; it does not authenticate users, write records, or execute approved work. */
export function decideApprovalTransition(input: {
  status: ApprovalStatus;
  decision: ApprovalDecision;
  actorIsAdmin: boolean;
}): ApprovalTransition {
  if (!input.actorIsAdmin) {
    return { allowed: false, reason: "admin_required" };
  }
  if (input.status !== "pending") {
    return { allowed: false, reason: "not_pending" };
  }

  switch (input.decision) {
    case "approve":
      return { allowed: true, nextStatus: "approved" };
    case "reject":
      return { allowed: true, nextStatus: "rejected" };
    case "cancel":
      return { allowed: true, nextStatus: "cancelled" };
    default:
      return { allowed: false, reason: "invalid_decision" };
  }
}
