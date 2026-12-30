import { validatePoolConfirmedSnapshot } from "@/lib/desktop-companion.contract";

describe("provider-confirmed desktop telemetry contract", () => {
  const valid = {
    provider: "NiceHash",
    asset: "BTC",
    workerName: "worker-01",
    acceptedHashrate: 125.5,
    hashrateUnit: "TH/s",
    unpaidBalance: "0.00125000",
    currency: "BTC",
    observedAt: "2026-12-07T10:00:00.000Z",
  };

  it("accepts snapshots for the four retained provider candidates", () => {
    for (const provider of [
      "BitFuFu",
      "Bitdeer",
      "NiceHash",
      "Mining Rig Rentals",
    ]) {
      expect(validatePoolConfirmedSnapshot({ ...valid, provider }).provider).toBe(
        provider,
      );
    }
  });

  it("rejects retired, unknown, and missing provider identifiers", () => {
    for (const provider of [
      "ViaBTC",
      "F2Pool",
      "AntPool",
      "unknown-provider",
      "",
      null,
    ]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, provider })).toThrow();
    }
    expect(() => validatePoolConfirmedSnapshot(null)).toThrow();
    expect(() => validatePoolConfirmedSnapshot([])).toThrow();
  });

  it("rejects negative, infinite, or malformed hashrate values", () => {
    for (const acceptedHashrate of [-1, Number.POSITIVE_INFINITY, "100"]) {
      expect(() =>
        validatePoolConfirmedSnapshot({ ...valid, acceptedHashrate }),
      ).toThrow();
    }
  });

  it("rejects malformed balance, currency, and timestamps", () => {
    for (const unpaidBalance of ["-2", "1e5", "NaN", " 0.1"]) {
      expect(() =>
        validatePoolConfirmedSnapshot({ ...valid, unpaidBalance }),
      ).toThrow();
    }
    for (const currency of ["btc", "BTC/USD", ""]) {
      expect(() =>
        validatePoolConfirmedSnapshot({ ...valid, currency }),
      ).toThrow();
    }
    for (const observedAt of [
      "not-a-date",
      "2026-12-07",
      "2026-12-07T10:00:00Z",
    ]) {
      expect(() =>
        validatePoolConfirmedSnapshot({ ...valid, observedAt }),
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
