import { validatePoolConfirmedSnapshot } from "@/lib/desktop-companion.contract";

describe("pool-confirmed desktop telemetry contract", () => {
  const valid = {
    provider: "BitFuFu",
    asset: "BTC",
    workerName: "worker-01",
    acceptedHashrate: 125.5,
    hashrateUnit: "TH/s",
    unpaidBalance: "0.00125000",
    currency: "BTC",
    observedAt: "2026-12-07T10:00:00.000Z",
  };

  it("accepts a valid provider snapshot", () => {
    expect(validatePoolConfirmedSnapshot(valid)).toEqual(valid);
  });

  it("accepts snapshots only for the four retained provider identities", () => {
    for (const provider of ["BitFuFu", "Bitdeer", "NiceHash", "Mining Rig Rentals"]) {
      expect(validatePoolConfirmedSnapshot({ ...valid, provider }).provider).toBe(provider);
    }
    for (const provider of ["ViaBTC", "F2Pool", "AntPool", "f2pool", "local-estimate"]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, provider })).toThrow();
    }
  });

  it("rejects telemetry that is not identified as provider-confirmed", () => {
    expect(() => validatePoolConfirmedSnapshot({ ...valid, provider: "local-estimate" })).toThrow();
    expect(() => validatePoolConfirmedSnapshot(null)).toThrow();
  });

  it("rejects negative, infinite, or malformed hashrate values", () => {
    for (const acceptedHashrate of [-1, Number.POSITIVE_INFINITY, "100"]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, acceptedHashrate })).toThrow();
    }
  });

  it("rejects malformed balance and timestamps", () => {
    expect(() => validatePoolConfirmedSnapshot({ ...valid, unpaidBalance: "-2" })).toThrow();
    expect(() => validatePoolConfirmedSnapshot({ ...valid, unpaidBalance: "1e5" })).toThrow();
    expect(() => validatePoolConfirmedSnapshot({ ...valid, observedAt: "not-a-date" })).toThrow();
  });

  it("allows unavailable provider metrics to remain null", () => {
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
