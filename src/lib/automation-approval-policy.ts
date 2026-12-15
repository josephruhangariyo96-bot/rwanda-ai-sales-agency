export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";
export type ApprovalDecision = "approve" | "reject" | "cancel";

export type ApprovalTransition =
  | { allowed: true; nextStatus: Exclude<ApprovalStatus, "pending"> }
  | { allowed: false; reason: "admin_required" | "not_pending" };

/** Pure policy only; callers must authenticate and persist transitions server-side. */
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
  }
}
