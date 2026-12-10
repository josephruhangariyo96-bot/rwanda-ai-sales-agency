export type BusinessProfitInputs = {
  revenue: number;
  directCosts: number;
  operatingCosts: number;
  marketingCosts: number;
  paymentFeePercent: number;
  taxReservePercent: number;
};

const MAX_INPUT = 1e12;
const validAmounts = (values: number[]) =>
  values.every(
    (value) => Number.isFinite(value) && value >= 0 && value <= MAX_INPUT,
  );

export function calculateBusinessProfit(input: BusinessProfitInputs) {
  const valid =
    validAmounts(Object.values(input)) &&
    input.paymentFeePercent <= 100 &&
    input.taxReservePercent <= 100 &&
    input.paymentFeePercent + input.taxReservePercent < 100 &&
    (input.revenue > 0 || input.directCosts === 0);

  const paymentFees = valid
    ? (input.revenue * input.paymentFeePercent) / 100
    : 0;
  const taxReserve = valid
    ? (input.revenue * input.taxReservePercent) / 100
    : 0;
  const profit = valid
    ? input.revenue -
      input.directCosts -
      input.operatingCosts -
      input.marketingCosts -
      paymentFees -
      taxReserve
    : 0;

  const contributionMargin =
    input.revenue > 0
      ? 1 -
        input.directCosts / input.revenue -
        (input.paymentFeePercent + input.taxReservePercent) / 100
      : 1;
  const rawBreakEven =
    valid && contributionMargin > 1e-9
      ? (input.operatingCosts + input.marketingCosts) / contributionMargin
      : 0;
  const calculationsValid =
    [paymentFees, taxReserve, profit, rawBreakEven].every(Number.isFinite) &&
    Math.abs(profit) <= 1e15 &&
    rawBreakEven <= 1e15;

  return {
    valid: valid && calculationsValid,
    paymentFees,
    taxReserve,
    profit: calculationsValid ? profit : 0,
    margin:
      calculationsValid && input.revenue > 0
        ? (profit / input.revenue) * 100
        : 0,
    breakEven: calculationsValid ? rawBreakEven : 0,
  };
}

export type AdvertisingInputs = {
  budget: number;
  costPerClick: number;
  conversionPercent: number;
  averageOrderValue: number;
};

export function calculateAdvertising(input: AdvertisingInputs) {
  const valid =
    validAmounts(Object.values(input)) &&
    input.conversionPercent <= 100 &&
    input.costPerClick > 0;
  const clicks = valid ? input.budget / input.costPerClick : 0;
  const customers = (clicks * input.conversionPercent) / 100;
  const sales = customers * input.averageOrderValue;
  const roas = input.budget > 0 ? sales / input.budget : 0;
  const costPerCustomer = customers > 0 ? input.budget / customers : 0;
  const netBeforeOtherCosts = sales - input.budget;
  const calculationsValid =
    [
      clicks,
      customers,
      sales,
      roas,
      costPerCustomer,
      netBeforeOtherCosts,
    ].every(Number.isFinite) &&
    [clicks, customers, sales, Math.abs(netBeforeOtherCosts)].every(
      (value) => value <= 1e15,
    );

  return {
    valid: valid && calculationsValid,
    clicks: calculationsValid ? clicks : 0,
    customers: calculationsValid ? customers : 0,
    sales: calculationsValid ? sales : 0,
    roas: calculationsValid ? roas : 0,
    costPerCustomer: calculationsValid ? costPerCustomer : 0,
    netBeforeOtherCosts: calculationsValid ? netBeforeOtherCosts : 0,
  };
}
