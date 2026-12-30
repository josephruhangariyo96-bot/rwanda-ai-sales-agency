import { describe, expect, it } from "vitest";
import { calculateMiningProfitability } from "./crypto-harvest-calculator";

const validInputs = {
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
  maintenanceDaily: "1",
  coolingDaily: "2",
};

describe("calculateMiningProfitability", () => {
  it("calculates transparent estimates from finite inputs", () => {
    const result = calculateMiningProfitability(validInputs);

    expect(result.valid).toBe(true);
    expect(result.calculationsValid).toBe(true);
    expect(result.estimatedCoinsPerDay).toBeCloseTo(0.0000855, 12);
    expect(result.grossDaily).toBeCloseTo(5.13, 10);
    expect(result.poolCost).toBeCloseTo(0.1026, 10);
    expect(result.electricityCost).toBeCloseTo(8.64, 10);
    expect(result.operatingExtras).toBe(3);
    expect(result.hardwareDepreciationDaily).toBeCloseTo(5000 / 720, 10);
    expect(result.netDaily).toBeCloseTo(5.13 - 0.1026 - 8.64 - 3 - 5000 / 720, 10);
  });

  it.each([
    ["missing hashrate", { ...validInputs, hashrate: "" }],
    ["zero network hashrate", { ...validInputs, networkHashrate: "0" }],
    ["negative electricity price", { ...validInputs, electricityRate: "-0.01" }],
    ["uptime above 100 percent", { ...validInputs, uptime: "100.01" }],
    ["pool fee above 100 percent", { ...validInputs, poolFee: "100.01" }],
    ["zero hardware lifespan", { ...validInputs, hardwareLifeMonths: "0" }],
    ["non-numeric reward", { ...validInputs, blockReward: "unknown" }],
  ])("rejects %s", (_caseName, inputs) => {
    const result = calculateMiningProfitability(inputs);
    expect(result.valid).toBe(false);
    expect(result.calculationsValid).toBe(false);
    expect(result.estimatedCoinsPerDay).toBe(0);
    expect(result.netDaily).toBe(0);
  });

  it("flags arithmetic overflow without presenting the result as valid", () => {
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
});
