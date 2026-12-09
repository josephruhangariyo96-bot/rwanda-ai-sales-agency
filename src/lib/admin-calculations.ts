export type BusinessProfitInputs = {
  revenue: number;
  directCosts: number;
  operatingCosts: number;
  marketingCosts: number;
  paymentFeePercent: number;
  taxReservePercent: number;
};

export function calculateBusinessProfit(input: BusinessProfitInputs) {
  const values = Object.values(input);
  const valid =
    values.every(
      (value) => Number.isFinite(value) && value >= 0,
    ) &&
    input.paymentFeePercent <= 100 &&
    input.taxReservePercent <= 100 &&
    input.paymentFeePercent + input.taxReservePercent < 100;
  const paymentFees = (input.revenue * input.paymentFeePercent) / 100;
  const taxReserve = (input.revenue * input.taxReservePercent) / 100;
  const profit =
    input.revenue -
    input.directCosts -
    input.operatingCosts -
    input.marketingCosts -
    paymentFees -
    taxReserve;

  // Treat direct costs / cost of goods as variable costs at the observed
  // revenue mix. Operating and marketing expenses are treated as fixed.
  const variableCostRatio =
    input.revenue > 0 ? input.directCosts / input.revenue : 0;
  const contributionMargin =
    1 -
    variableCostRatio -
    (input.paymentFeePercent + input.taxReservePercent) / 100;
  const breakEven =
    valid && contributionMargin > 0
      ? (input.operatingCosts + input.marketingCosts) / contributionMargin
      : 0;

  return {
    valid,
    paymentFees,
    taxReserve,
    profit,
    margin: input.revenue > 0 ? (profit / input.revenue) * 100 : 0,
    breakEven,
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
    Object.values(input).every(
      (value) => Number.isFinite(value) && value >= 0,
    ) &&
    input.conversionPercent <= 100 &&
    input.costPerClick > 0;
  const clicks = valid ? input.budget / input.costPerClick : 0;
  const customers = (clicks * input.conversionPercent) / 100;
  const sales = customers * input.averageOrderValue;

  return {
    valid,
    clicks,
    customers,
    sales,
    roas: input.budget > 0 ? sales / input.budget : 0,
    costPerCustomer: customers > 0 ? input.budget / customers : 0,
    netBeforeOtherCosts: sales - input.budget,
  };
}
