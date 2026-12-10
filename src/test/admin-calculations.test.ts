import { describe, expect, it } from "vitest";
import { calculateAdvertising, calculateBusinessProfit } from "@/lib/admin-calculations";

describe("calculateBusinessProfit", () => {
  it("calculates net profit, margin and break-even including percentage deductions", () => {
    const result = calculateBusinessProfit({
      revenue: 1000,
      directCosts: 300,
      operatingCosts: 150,
      marketingCosts: 100,
      paymentFeePercent: 3,
      taxReservePercent: 2,
    });
    expect(result.valid).toBe(true);
    expect(result.paymentFees).toBe(30);
    expect(result.taxReserve).toBe(20);
    expect(result.profit).toBe(400);
    expect(result.margin).toBe(40);
    expect(result.breakEven).toBeCloseTo(250 / 0.65);
  });

  it("uses fixed costs as the break-even target when revenue and variable costs are zero", () => {
    const result = calculateBusinessProfit({
      revenue: 0,
      directCosts: 0,
      operatingCosts: 150,
      marketingCosts: 100,
      paymentFeePercent: 3,
      taxReservePercent: 2,
    });
    expect(result.valid).toBe(true);
    expect(result.profit).toBe(-250);
    expect(result.breakEven).toBe(250);
  });

  it("rejects direct costs when revenue is zero because no variable-cost ratio can be inferred", () => {
    const result = calculateBusinessProfit({
      revenue: 0,
      directCosts: 50,
      operatingCosts: 150,
      marketingCosts: 100,
      paymentFeePercent: 3,
      taxReservePercent: 2,
    });
    expect(result.valid).toBe(false);
  });

  it("returns zero break-even when variable costs leave no contribution margin", () => {
    const result = calculateBusinessProfit({
      revenue: 100,
      directCosts: 95,
      operatingCosts: 10,
      marketingCosts: 0,
      paymentFeePercent: 3,
      taxReservePercent: 2,
    });
    expect(result.valid).toBe(true);
    expect(result.breakEven).toBe(0);
  });

  it("rejects percentage deductions that consume all revenue", () => {
    expect(
      calculateBusinessProfit({
        revenue: 100,
        directCosts: 10,
        operatingCosts: 10,
        marketingCosts: 0,
        paymentFeePercent: 60,
        taxReservePercent: 40,
      }).valid,
    ).toBe(false);
  });

  it("rejects negative, non-finite, and excessively large inputs", () => {
    expect(
      calculateBusinessProfit({
        revenue: -1,
        directCosts: 0,
        operatingCosts: 0,
        marketingCosts: 0,
        paymentFeePercent: 0,
        taxReservePercent: 0,
      }).valid,
    ).toBe(false);
    expect(
      calculateBusinessProfit({
        revenue: 1e13,
        directCosts: 0,
        operatingCosts: 0,
        marketingCosts: 0,
        paymentFeePercent: 0,
        taxReservePercent: 0,
      }).valid,
    ).toBe(false);
  });
});

describe("calculateAdvertising", () => {
  it("estimates clicks, customers, sales and ROAS", () => {
    const result = calculateAdvertising({
      budget: 200,
      costPerClick: 0.5,
      conversionPercent: 5,
      averageOrderValue: 50,
    });
    expect(result.valid).toBe(true);
    expect(result.clicks).toBe(400);
    expect(result.customers).toBe(20);
    expect(result.sales).toBe(1000);
    expect(result.roas).toBe(5);
    expect(result.costPerCustomer).toBe(10);
    expect(result.netBeforeOtherCosts).toBe(800);
  });

  it("rejects derived customer acquisition costs outside the supported range", () => {
    const result = calculateAdvertising({
      budget: 100,
      costPerClick: 1,
      conversionPercent: 1e-14,
      averageOrderValue: 100,
    });
    expect(result.valid).toBe(false);
  });

  it("rejects invalid conversion and zero click cost", () => {
    expect(
      calculateAdvertising({
        budget: 100,
        costPerClick: 0,
        conversionPercent: 5,
        averageOrderValue: 10,
      }).valid,
    ).toBe(false);
    expect(
      calculateAdvertising({
        budget: 100,
        costPerClick: 1,
        conversionPercent: 101,
        averageOrderValue: 10,
      }).valid,
    ).toBe(false);
  });
});
