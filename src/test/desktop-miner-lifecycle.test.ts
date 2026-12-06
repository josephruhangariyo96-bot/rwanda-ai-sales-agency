import { transitionMinerLifecycle } from "@/lib/desktop-miner-lifecycle";

describe("desktop miner lifecycle guard", () => {
  it("requires consent and valid configuration before starting", () => {
    expect(() => transitionMinerLifecycle("idle", {
      type: "USER_START", consented: false, configurationValid: true,
    })).toThrow(/consent/i);
    expect(() => transitionMinerLifecycle("idle", {
      type: "USER_START", consented: true, configurationValid: false,
    })).toThrow(/configuration/i);
    expect(transitionMinerLifecycle("idle", {
      type: "USER_START", consented: true, configurationValid: true,
    })).toBe("starting");
  });

  it("only marks a companion-owned process as running", () => {
    expect(() => transitionMinerLifecycle("starting", {
      type: "PROCESS_STARTED", ownedByCompanion: false,
    })).toThrow(/owns/i);
    expect(transitionMinerLifecycle("starting", {
      type: "PROCESS_STARTED", ownedByCompanion: true,
    })).toBe("running");
  });

  it("requires user stop and process exit before stopped", () => {
    expect(transitionMinerLifecycle("running", { type: "USER_STOP" })).toBe("stopping");
    expect(() => transitionMinerLifecycle("running", {
      type: "OWNED_PROCESS_EXITED",
    })).toThrow();
    expect(transitionMinerLifecycle("stopping", {
      type: "OWNED_PROCESS_EXITED",
    })).toBe("stopped");
  });

  it("requires confirmed process exit before recovery from error", () => {
    expect(transitionMinerLifecycle("running", {
      type: "PROCESS_FAILED", errorCode: "POOL_DISCONNECTED",
    })).toBe("error");
    expect(() => transitionMinerLifecycle("error", {
      type: "RESET_AFTER_ERROR", processConfirmedStopped: false,
    })).toThrow(/stopped/i);
    expect(transitionMinerLifecycle("error", {
      type: "RESET_AFTER_ERROR", processConfirmedStopped: true,
    })).toBe("stopped");
  });

  it("rejects impossible lifecycle transitions", () => {
    expect(() => transitionMinerLifecycle("idle", { type: "USER_STOP" })).toThrow();
    expect(() => transitionMinerLifecycle("stopped", {
      type: "PROCESS_STARTED", ownedByCompanion: true,
    })).toThrow();
    expect(() => transitionMinerLifecycle("idle", {
      type: "PROCESS_FAILED", errorCode: "BAD",
    })).toThrow();
  });
});
