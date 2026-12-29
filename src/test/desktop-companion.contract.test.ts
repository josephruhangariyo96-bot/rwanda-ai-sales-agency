import { validatePoolConfirmedSnapshot } from "@/lib/desktop-companion.contract";

describe("provider-confirmed desktop telemetry", () => {
  const valid = {
    provider: "provider-test",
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
    expect(() =>
      validatePoolConfirmedSnapshot({ ...valid, provider: "local estimate" }),
    ).toThrow();
    expect(() =>
      validatePoolConfirmedSnapshot({ ...valid, provider: "" }),
    ).toThrow();
    expect(() => validatePoolConfirmedSnapshot(null)).toThrow();
  });

  it("rejects invalid hashrate values", () => {
    for (const acceptedHashrate of [-1, Number.POSITIVE_INFINITY, "100"]) {
      expect(() =>
        validatePoolConfirmedSnapshot({ ...valid, acceptedHashrate }),
      ).toThrow();
    }
  });

  it("rejects invalid balances and timestamps", () => {
    expect(() =>
      validatePoolConfirmedSnapshot({ ...valid, unpaidBalance: "-2" }),
    ).toThrow();
    expect(() =>
      validatePoolConfirmedSnapshot({ ...valid, unpaidBalance: "1e5" }),
    ).toThrow();
    expect(() =>
      validatePoolConfirmedSnapshot({ ...valid, observedAt: "not-a-date" }),
    ).toThrow();
  });

  it("allows missing provider metrics", () => {
    const result = validatePoolConfirmedSnapshot({
      ...valid,
      acceptedHashrate: null,
      hashrateUnit: null,
      unpaidBalance: null,
      currency: null,
    });
    expect(result.acceptedHashrate).toBeNull();
    expect(result.unpaidBalance).toBeNull();
  });
});
