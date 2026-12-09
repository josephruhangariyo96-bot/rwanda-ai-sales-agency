import { AUTOMATION_WORKFLOWS, decideAutomation } from "@/lib/automation-policy";

describe("admin automation safety policy", () => {
  it("defaults every registered workflow to suggest-only", () => {
    expect(AUTOMATION_WORKFLOWS.length).toBeGreaterThan(0);
    expect(AUTOMATION_WORKFLOWS.every((workflow) => workflow.defaultMode === "suggest_only")).toBe(
      true,
    );
  });

  it("covers each requested business module with a safe workflow candidate", () => {
    const coveredModules = new Set(AUTOMATION_WORKFLOWS.map((workflow) => workflow.module));
    expect(coveredModules).toEqual(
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

  it("allows automatic mode only for safe internal or read-only work", () => {
    expect(decideAutomation({ mode: "automatic", risk: "read_only" })).toEqual({
      outcome: "execute_safe",
      reason: "automatic_safe_action",
    });
    expect(decideAutomation({ mode: "automatic", risk: "reversible_internal" }).outcome).toBe(
      "execute_safe",
    );
  });

  it("always requires approval for external or financial actions", () => {
    for (const mode of ["automatic", "suggest_only", "manual"] as const) {
      expect(decideAutomation({ mode, risk: "external_or_financial" })).toEqual({
        outcome: "approval_required",
        reason: "high_impact_action",
      });
    }
  });

  it("honours global and module pauses before any other decision", () => {
    expect(decideAutomation({ mode: "automatic", risk: "read_only", globalPaused: true })).toEqual({
      outcome: "paused",
      reason: "global_pause",
    });
    expect(decideAutomation({ mode: "automatic", risk: "read_only", modulePaused: true })).toEqual({
      outcome: "paused",
      reason: "module_pause",
    });
  });

  it("never executes in suggest-only or manual mode", () => {
    expect(decideAutomation({ mode: "suggest_only", risk: "read_only" }).outcome).toBe(
      "suggest_only",
    );
    expect(decideAutomation({ mode: "manual", risk: "read_only" }).outcome).toBe(
      "approval_required",
    );
  });
});
