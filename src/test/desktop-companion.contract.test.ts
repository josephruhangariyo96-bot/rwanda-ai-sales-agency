import { validatePoolConfirmedSnapshot } from "@/lib/desktop-companion.contract";

describe("provider telemetry shape contract", () => {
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

  it.each(["bitfufu", "bitdeer", "nicehash", "mining-rig-rentals"])(
    "accepts a known provider candidate label: %s",
    (provider) => {
      expect(validatePoolConfirmedSnapshot({ ...valid, provider }).provider).toBe(provider);
    },
  );

  it("rejects retired, unknown, malformed and missing provider identifiers", () => {
    for (const provider of ["f2pool", "viabtc", "antpool", "provider-test", "", null]) {
      expect(() => validatePoolConfirmedSnapshot({ ...valid, provider })).toThrow();
    }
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
      expect(() => validatePoolConfirmedSnapshot({ ...valid, observedAt })).toThrow();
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

  it("normalizes worker names without treating shape validation as provider authentication", () => {
    const result = validatePoolConfirmedSnapshot({ ...valid, workerName: " worker-01 " });
    expect(result.workerName).toBe("worker-01");
  });
});
