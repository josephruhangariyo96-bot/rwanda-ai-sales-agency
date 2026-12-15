import { AUTOMATION_WORKFLOWS, decideAutomation } from "@/lib/automation-policy";

describe("admin automation safety policy", () => {
  it("defaults every workflow to suggest-only", () => {
    expect(AUTOMATION_WORKFLOWS.length).toBeGreaterThan(0);
    expect(
      AUTOMATION_WORKFLOWS.every((item) => item.defaultMode === "suggest_only"),
    ).toBe(true);
  });

  it("covers all business modules", () => {
    const modules = AUTOMATION_WORKFLOWS.map((item) => item.module);
    expect(new Set(modules)).toEqual(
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

  it("allows safe automatic work", () => {
    expect(
      decideAutomation({ mode: "automatic", risk: "read_only" }),
    ).toEqual({
      outcome: "execute_safe",
      reason: "automatic_safe_action",
    });
    expect(
      decideAutomation({ mode: "automatic", risk: "reversible_internal" }).outcome,
    ).toBe("execute_safe");
  });

  it("requires approval for external or financial work", () => {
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

  it("does not execute suggest-only or manual work", () => {
    expect(
      decideAutomation({ mode: "suggest_only", risk: "read_only" }).outcome,
    ).toBe("suggest_only");
    expect(
      decideAutomation({ mode: "manual", risk: "read_only" }).outcome,
    ).toBe("approval_required");
  });
});

describe("automation approval lifecycle policy", () => {
  it("requires an admin to decide", async () => {
    const { decideApprovalTransition } = await import(
      "@/lib/automation-approval-policy"
    );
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
  });

  it("allows admins to decide pending requests", async () => {
    const { decideApprovalTransition } = await import(
      "@/lib/automation-approval-policy"
    );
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

  it("does not change completed decisions", async () => {
    const { decideApprovalTransition } = await import(
      "@/lib/automation-approval-policy"
    );
    for (const status of ["approved", "rejected", "cancelled"] as const) {
      expect(
        decideApprovalTransition({
          status,
          decision: "approve",
          actorIsAdmin: true,
        }),
      ).toEqual({
        allowed: false,
        reason: "not_pending",
      });
    }
  });
});
