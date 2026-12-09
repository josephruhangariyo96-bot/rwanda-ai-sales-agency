export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";
export type ApprovalDecision = "approve" | "reject" | "cancel";

export type ApprovalTransition =
  | { allowed: true; nextStatus: Exclude<ApprovalStatus, "pending"> }
  | {
      allowed: false;
      reason: "admin_required" | "not_pending" | "invalid_decision";
    };

/**
 * Pure authorization/state-transition policy for a future persistent approval queue.
 * This helper does not authenticate users, write records, or execute approved work.
 */
export function decideApprovalTransition(input: {
  status: ApprovalStatus;
  decision: ApprovalDecision;
  actorIsAdmin: boolean;
}): ApprovalTransition {
  if (!input.actorIsAdmin) return { allowed: false, reason: "admin_required" };
  if (input.status !== "pending") return { allowed: false, reason: "not_pending" };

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
