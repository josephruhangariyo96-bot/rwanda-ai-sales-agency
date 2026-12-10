export interface MiningCalculatorInputs {
  hashrate: string;
  networkHashrate: string;
  blockReward: string;
  blocksPerDay: string;
  coinPrice: string;
  poolFee: string;
  uptime: string;
  powerWatts: string;
  electricityRate: string;
  hardwareCost: string;
  hardwareLifeMonths: string;
  maintenanceDaily: string;
  coolingDaily: string;
}

export interface MiningCalculatorResult {
  valid: boolean;
  calculationsValid: boolean;
  estimatedCoinsPerDay: number;
  grossDaily: number;
  poolCost: number;
  electricityCost: number;
  operatingExtras: number;
  hardwareDepreciationDaily: number;
  netDaily: number;
  hardwarePayback: string;
}

export function calculateMiningProfitability(
  inputs: MiningCalculatorInputs,
): MiningCalculatorResult {
  const invalidResult: MiningCalculatorResult = {
    valid: false,
    calculationsValid: false,
    estimatedCoinsPerDay: 0,
    grossDaily: 0,
    poolCost: 0,
    electricityCost: 0,
    operatingExtras: 0,
    hardwareDepreciationDaily: 0,
    netDaily: 0,
    hardwarePayback: "not reached with these assumptions",
  };
  if (typeof inputs !== "object" || inputs === null || Array.isArray(inputs)) {
    return invalidResult;
  }

  const requiredKeys: (keyof MiningCalculatorInputs)[] = [
    "hashrate",
    "networkHashrate",
    "blockReward",
    "blocksPerDay",
    "coinPrice",
    "poolFee",
    "uptime",
    "powerWatts",
    "electricityRate",
    "hardwareCost",
    "hardwareLifeMonths",
    "maintenanceDaily",
    "coolingDaily",
  ];
  const rawValues = requiredKeys.map((key) => inputs[key]);
  if (rawValues.some((value) => typeof value !== "string" || value.trim().length === 0)) {
    return invalidResult;
  }
  const decimalInput = /^(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?$/;
  const normalizedValues = rawValues.map((value) => (value as string).trim());
  if (normalizedValues.some((value) => !decimalInput.test(value))) return invalidResult;
  const values = normalizedValues.map(Number);
  const byName = Object.fromEntries(
    requiredKeys.map((key, index) => [key, values[index]]),
  ) as Record<keyof MiningCalculatorInputs, number>;

  const valid =
    values.every((value) => Number.isFinite(value) && value >= 0 && value <= 1e12) &&
    byName.networkHashrate > 0 &&
    byName.blocksPerDay > 0 &&
    byName.hardwareLifeMonths > 0 &&
    byName.uptime <= 100 &&
    byName.poolFee <= 100;

  if (!valid) return invalidResult;

  const share = byName.hashrate / byName.networkHashrate;
  const estimatedCoinsPerDay =
    share * byName.blockReward * byName.blocksPerDay * (byName.uptime / 100);
  const grossDaily = estimatedCoinsPerDay * byName.coinPrice;
  const poolCost = grossDaily * (byName.poolFee / 100);
  const electricityCost = (byName.powerWatts / 1000) * 24 * byName.electricityRate;
  const operatingExtras = byName.maintenanceDaily + byName.coolingDaily;
  const operatingNetDaily = grossDaily - poolCost - electricityCost - operatingExtras;
  const hardwareDepreciationDaily =
    byName.hardwareCost / (byName.hardwareLifeMonths * 30);
  const netDaily = operatingNetDaily - hardwareDepreciationDaily;
  const calculationsValid = [
    share,
    estimatedCoinsPerDay,
    grossDaily,
    poolCost,
    electricityCost,
    operatingExtras,
    operatingNetDaily,
    hardwareDepreciationDaily,
    netDaily,
    netDaily * 30,
    ...(operatingNetDaily > 0 ? [byName.hardwareCost / operatingNetDaily] : []),
  ].every(Number.isFinite);

  return {
    valid: true,
    calculationsValid,
    estimatedCoinsPerDay,
    grossDaily,
    poolCost,
    electricityCost,
    operatingExtras,
    hardwareDepreciationDaily,
    netDaily,
    hardwarePayback:
      operatingNetDaily > 0
        ? `${(byName.hardwareCost / operatingNetDaily).toFixed(0)} days before depreciation/tax`
        : "not reached with these assumptions",
  };
}
