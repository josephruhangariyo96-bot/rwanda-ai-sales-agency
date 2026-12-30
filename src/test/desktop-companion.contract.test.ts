import { validatePoolConfirmedSnapshot } from "@/lib/desktop-companion.contract";

describe("provider-confirmed desktop telemetry", () => {
  const valid = {
    provider: "nicehash",
    asset: "BTC",
    workerName: "worker-01",
    acceptedHashrate: 125.5,
    hashrateUnit: "TH/s",
    unpaidBalance: "0.00125000",
    currency: "BTC",
    observedAt: "2026-12-07T10:00:00.000Z",
  };

  it("accepts valid provider snapshots", () => {
    expect(validatePoolConfirmedSnapshot(valid)).toEqual(valid);
  });

  it("rejects invalid providers and missing data", () => {
    expect(
      () => validatePoolConfirmedSnapshot({ ...valid, provider: "local estimate" }),
    ).toThrow();
    expect(() => validatePoolConfirmedSnapshot({ ...valid, provider: "" })).toThrow();
    expect(
      () => validatePoolConfirmedSnapshot({ ...valid, provider: "unknown-pool" }),
    ).toThrow();
    expect(
      () => validatePoolConfirmedSnapshot({ ...valid, provider: "f2pool" }),
    ).toThrow();
    expect(() => validatePoolConfirmedSnapshot(null)).toThrow();
    expect(() => validatePoolConfirmedSnapshot([])).toThrow();
  });

  it("rejects invalid hashrate values and units", () => {
    for (const acceptedHashrate of [-1, Number.POSITIVE_INFINITY, "100"]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, acceptedHashrate })).toThrow();
    }
    for (const hashrateUnit of ["", "   ", "TH/s".repeat(5)]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, hashrateUnit })).toThrow();
    }
  });

  it("rejects invalid balances and currencies", () => {
    for (const unpaidBalance of ["-2", "1e5", "NaN", " 0.1"]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, unpaidBalance })).toThrow();
    }
    for (const currency of ["btc", "BTC/USD", ""]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, currency })).toThrow();
    }
  });

  it("requires a canonical ISO timestamp", () => {
    for (const observedAt of ["not-a-date", "2026-12-07", "2026-12-07T10:00:00Z"]) {
      expect(
        () => validatePoolConfirmedSnapshot({ ...valid, observedAt }),
      ).toThrow();
    }
  });

  it("allows unavailable provider metrics to remain explicitly null", () => {
    const result = validatePoolConfirmedSnapshot({
      ...valid,
      acceptedHashrate: null,
      hashrateUnit: null,
      unpaidBalance: null,
      currency: null,
    });
    expect(result.acceptedHashrate).toBeNull();
    expect(result.hashrateUnit).toBeNull();
    expect(result.unpaidBalance).toBeNull();
    expect(result.currency).toBeNull();
  });
});
