import { validateDesktopResourceLimits, validateLocalMinerDiagnostics } from "@/lib/desktop-safety.validation";

describe("desktop resource safety validation", () => {
  it("accepts safe resource limits", () => {
    expect(validateDesktopResourceLimits({ maxCpuPercent: 60, maxMemoryMiB: 4096 }))
      .toEqual({ maxCpuPercent: 60, maxMemoryMiB: 4096 });
  });

  it("rejects invalid CPU and memory limits", () => {
    for (const limits of [
      { maxCpuPercent: 0, maxMemoryMiB: 4096 },
      { maxCpuPercent: 101, maxMemoryMiB: 4096 },
      { maxCpuPercent: 20.5, maxMemoryMiB: 4096 },
      { maxCpuPercent: 50, maxMemoryMiB: 255 },
      { maxCpuPercent: 50, maxMemoryMiB: 262145 },
    ]) expect(() => validateDesktopResourceLimits(limits)).toThrow();
  });

  it("accepts valid local process diagnostics", () => {
    expect(validateLocalMinerDiagnostics({
      state: "running",
      localHashrate: 2.5,
      localHashrateUnit: "MH/s",
      startedAt: "2026-12-07T10:00:00.000Z",
      lastErrorCode: null,
    }).state).toBe("running");
  });

  it("rejects invalid states, hashrate, dates and error codes", () => {
    const valid = { state: "idle", localHashrate: null, localHashrateUnit: null, startedAt: null, lastErrorCode: null };
    expect(() => validateLocalMinerDiagnostics({ ...valid, state: "fake-profit" })).toThrow();
    expect(() => validateLocalMinerDiagnostics({ ...valid, localHashrate: -1 })).toThrow();
    expect(() => validateLocalMinerDiagnostics({ ...valid, startedAt: "not-a-date" })).toThrow();
    expect(() => validateLocalMinerDiagnostics({ ...valid, lastErrorCode: "" })).toThrow();
  });
});
