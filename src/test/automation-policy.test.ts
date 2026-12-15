import { describe, expect, it } from "vitest";
import { decideApprovalTransition } from "@/lib/automation-approval-policy";
import {
  AUTOMATION_WORKFLOWS,
  decideAutomation,
} from "@/lib/automation-policy";

describe("automation safety policy", () => {
  it("defaults every registered workflow to suggestion-only", () => {
    expect(AUTOMATION_WORKFLOWS.length).toBeGreaterThan(0);
    expect(
      AUTOMATION_WORKFLOWS.every(
        (workflow) => workflow.defaultMode === "suggest_only",
      ),
    ).toBe(true);
  });

  it("covers all business modules", () => {
    expect(
      new Set(AUTOMATION_WORKFLOWS.map((workflow) => workflow.module)),
    ).toEqual(
      new Set([
        "core",
        "ai_africa",
        "ai_market",
        "ai_world_studio",
        "jobs_careers",
        "crypto_harvest",
      ]),
    );
  });

  it("requires approval for all external or financial actions", () => {
    for (const mode of ["automatic", "suggest_only", "manual"] as const) {
      expect(
        decideAutomation({ mode, risk: "external_or_financial" }),
      ).toEqual({
        outcome: "approval_required",
        reason: "high_impact_action",
      });
    }
  });

  it("honours global and module pauses", () => {
    expect(
      decideAutomation({
        mode: "automatic",
        risk: "read_only",
        globalPaused: true,
      }),
    ).toEqual({
      outcome: "paused",
      reason: "global_pause",
    });
    expect(
      decideAutomation({
        mode: "automatic",
        risk: "read_only",
        modulePaused: true,
      }),
    ).toEqual({
      outcome: "paused",
      reason: "module_pause",
    });
  });

  it("does not execute in manual or suggestion-only mode", () => {
    expect(
      decideAutomation({ mode: "suggest_only", risk: "read_only" }).outcome,
    ).toBe("suggest_only");
    expect(
      decideAutomation({ mode: "manual", risk: "read_only" }).outcome,
    ).toBe("approval_required");
  });

  it("allows automatic execution only for safe internal/read-only actions", () => {
    expect(
      decideAutomation({ mode: "automatic", risk: "read_only" }).outcome,
    ).toBe("execute_safe");
    expect(
      decideAutomation({ mode: "automatic", risk: "reversible_internal" })
        .outcome,
    ).toBe("execute_safe");
  });
});

describe("approval transition policy", () => {
  it("rejects non-admin actors and already-decided requests", () => {
    expect(
      decideApprovalTransition({
        status: "pending",
        decision: "approve",
        actorIsAdmin: false,
      }),
    ).toEqual({
      allowed: false,
      reason: "admin_required",
    });
    expect(
      decideApprovalTransition({
        status: "approved",
        decision: "reject",
        actorIsAdmin: true,
      }),
    ).toEqual({
      allowed: false,
      reason: "not_pending",
    });
  });

  it("allows an admin to approve, reject, or cancel a pending request", () => {
    expect(
      decideApprovalTransition({
        status: "pending",
        decision: "approve",
        actorIsAdmin: true,
      }),
    ).toEqual({
      allowed: true,
      nextStatus: "approved",
    });
    expect(
      decideApprovalTransition({
        status: "pending",
        decision: "reject",
        actorIsAdmin: true,
      }),
    ).toEqual({
      allowed: true,
      nextStatus: "rejected",
    });
    expect(
      decideApprovalTransition({
        status: "pending",
        decision: "cancel",
        actorIsAdmin: true,
      }),
    ).toEqual({
      allowed: true,
      nextStatus: "cancelled",
    });
  });
});
