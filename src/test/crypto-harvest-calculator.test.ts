import { describe, expect, it } from "vitest";

import {
  calculateMiningProfitability,
  type MiningCalculatorInputs,
} from "@/lib/crypto-harvest-calculator";

const validInputs: MiningCalculatorInputs = {
  hashrate: "100",
  networkHashrate: "500000000",
  blockReward: "3.125",
  blocksPerDay: "144",
  coinPrice: "60000",
  poolFee: "2",
  uptime: "95",
  powerWatts: "3000",
  electricityRate: "0.12",
  hardwareCost: "5000",
  hardwareLifeMonths: "24",
  maintenanceDaily: "0",
  coolingDaily: "0",
};

describe("calculateMiningProfitability", () => {
  it("calculates finite estimates and depreciation for valid assumptions", () => {
    const result = calculateMiningProfitability(validInputs);

    expect(result.valid).toBe(true);
    expect(result.calculationsValid).toBe(true);
    expect(result.estimatedCoinsPerDay).toBeGreaterThan(0);
    expect(result.hardwareDepreciationDaily).toBeCloseTo(5000 / 720);
    expect(Number.isFinite(result.netDaily)).toBe(true);
  });

  it.each(["", "   "])("rejects empty numeric input %j", (value) => {
    const result = calculateMiningProfitability({ ...validInputs, hashrate: value });

    expect(result.valid).toBe(false);
    expect(result.calculationsValid).toBe(false);
  });

  it.each(["-1", "1000000000000.1", "1000000000001", "Infinity", "NaN"])(
    "rejects out-of-range or non-finite input %s",
    (value) => {
      const result = calculateMiningProfitability({ ...validInputs, hashrate: value });

      expect(result.valid).toBe(false);
    },
  );

  it.each(["0x10", "0b1010", "0o17", "1_000"]) (
    "rejects non-decimal numeric notation %s",
    (value) => {
      expect(calculateMiningProfitability({ ...validInputs, hashrate: value }).valid).toBe(false);
    },
  );

  it("continues to accept ordinary decimal and scientific notation", () => {
    expect(calculateMiningProfitability({ ...validInputs, hashrate: "1.25e2" }).valid).toBe(true);
  });

  it("rejects zero network hashrate, blocks per day and hardware lifespan", () => {
    expect(
      calculateMiningProfitability({ ...validInputs, networkHashrate: "0" }).valid,
    ).toBe(false);
    expect(
      calculateMiningProfitability({ ...validInputs, blocksPerDay: "0" }).valid,
    ).toBe(false);
    expect(
      calculateMiningProfitability({ ...validInputs, hardwareLifeMonths: "0" }).valid,
    ).toBe(false);
  });

  it("rejects uptime and pool fees above 100 percent", () => {
    expect(calculateMiningProfitability({ ...validInputs, uptime: "100.01" }).valid).toBe(false);
    expect(calculateMiningProfitability({ ...validInputs, poolFee: "100.01" }).valid).toBe(false);
  });

  it("handles zero miner hashrate without division errors", () => {
    const result = calculateMiningProfitability({ ...validInputs, hashrate: "0" });

    expect(result.valid).toBe(true);
    expect(result.calculationsValid).toBe(true);
    expect(result.estimatedCoinsPerDay).toBe(0);
    expect(result.hardwarePayback).toBe("not reached with these assumptions");
  });

  it("detects overflow in derived calculations even when each input is bounded", () => {
    const result = calculateMiningProfitability({
      ...validInputs,
      hashrate: "1000000000000",
      networkHashrate: "1e-300",
      blockReward: "1000000000000",
      blocksPerDay: "1000000000000",
      coinPrice: "1000000000000",
    });

    expect(result.valid).toBe(true);
    expect(result.calculationsValid).toBe(false);
  });

  it("does not divide by zero or report payback when operating net is non-positive", () => {
    const result = calculateMiningProfitability({
      ...validInputs,
      hashrate: "0",
      powerWatts: "1000000000000",
    });

    expect(result.valid).toBe(true);
    expect(result.hardwarePayback).toBe("not reached with these assumptions");
    expect(Number.isFinite(result.netDaily)).toBe(true);
  });
});

describe("calculator runtime input guards", () => {
  it("returns an invalid result for null or non-object runtime input", () => {
    expect(() => calculateMiningProfitability(null as never)).not.toThrow();
    expect(calculateMiningProfitability(null as never).valid).toBe(false);
    expect(calculateMiningProfitability("invalid" as never).valid).toBe(false);
  });

  it("rejects missing and non-string fields without throwing", () => {
    expect(() =>
      calculateMiningProfitability({ ...validInputs, hashrate: null as never }),
    ).not.toThrow();
    expect(
      calculateMiningProfitability({ ...validInputs, hashrate: null as never }).valid,
    ).toBe(false);
    const { coolingDaily: _coolingDaily, ...missingField } = validInputs;
    expect(calculateMiningProfitability(missingField as never).valid).toBe(false);
  });
});
