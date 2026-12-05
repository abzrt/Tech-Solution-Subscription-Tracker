import type { BillingCycle, BillingModel, Currency } from "@/lib/validators";

export interface FeeCalculationInput {
  billingModel: BillingModel | string;
  billingCycle: BillingCycle | string;
  currency: Currency | string;
  baseFee: number;
  unitRate: number;
  includedUnits: number;
  overageRate: number;
  usageTotal: number;
  /**
   * When true, YEARLY baseFee is divided by 12 to compute monthly statement/MRR.
   * Defaults to true for monthly billing statements & MRR estimates.
   */
  prorateYearlyToMonthly?: boolean;
}

export interface FeeBreakdown {
  baseAmount: number;
  usageAmount: number;
  overageUnits: number;
  overageAmount: number;
  totalAmount: number;
  currency: string;
}

function roundCurrency(value: number, currency: string): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (currency === "IDR") {
    return Math.round(value);
  }
  return Math.round(value * 100) / 100;
}

export function calculateSubscriptionFee(input: FeeCalculationInput): FeeBreakdown {
  const safeUsage = Math.max(0, Number.isFinite(input.usageTotal) ? input.usageTotal : 0);
  const safeBaseFee = Math.max(0, Number.isFinite(input.baseFee) ? input.baseFee : 0);
  const safeUnitRate = Math.max(0, Number.isFinite(input.unitRate) ? input.unitRate : 0);
  const safeIncluded = Math.max(
    0,
    Number.isFinite(input.includedUnits) ? input.includedUnits : 0
  );
  const safeOverageRate = Math.max(
    0,
    Number.isFinite(input.overageRate) ? input.overageRate : 0
  );

  const shouldProrate = input.prorateYearlyToMonthly ?? true;
  const effectiveBaseFee =
    input.billingCycle === "YEARLY" && shouldProrate ? safeBaseFee / 12 : safeBaseFee;

  let baseAmount = 0;
  let usageAmount = 0;
  let overageUnits = 0;
  let overageAmount = 0;

  switch (input.billingModel) {
    case "FIXED": {
      baseAmount = effectiveBaseFee;
      break;
    }
    case "USAGE_BASED": {
      usageAmount = safeUsage * safeUnitRate;
      break;
    }
    case "TIERED_OVERAGE": {
      baseAmount = effectiveBaseFee;
      overageUnits = Math.max(0, safeUsage - safeIncluded);
      overageAmount = overageUnits * safeOverageRate;
      break;
    }
    default: {
      baseAmount = effectiveBaseFee;
      break;
    }
  }

  const roundedBase = roundCurrency(baseAmount, input.currency);
  const roundedUsage = roundCurrency(usageAmount, input.currency);
  const roundedOverage = roundCurrency(overageAmount, input.currency);
  const totalAmount = roundCurrency(
    roundedBase + roundedUsage + roundedOverage,
    input.currency
  );

  return {
    baseAmount: roundedBase,
    usageAmount: roundedUsage,
    overageUnits,
    overageAmount: roundedOverage,
    totalAmount,
    currency: input.currency,
  };
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  usdToIdrRate: number
): number {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const safeRate = usdToIdrRate > 0 ? usdToIdrRate : 16200;

  if (fromCurrency === toCurrency) {
    return roundCurrency(safeAmount, toCurrency);
  }
  if (fromCurrency === "USD" && toCurrency === "IDR") {
    return roundCurrency(safeAmount * safeRate, "IDR");
  }
  if (fromCurrency === "IDR" && toCurrency === "USD") {
    return roundCurrency(safeAmount / safeRate, "USD");
  }
  return roundCurrency(safeAmount, toCurrency);
}

export interface RevenueSummary {
  totalIdr: number;
  totalUsd: number;
  combinedInIdr: number;
  combinedInUsd: number;
}

export function summarizeRevenueByCurrency(
  items: Array<{ amount: number; currency: string }>,
  usdToIdrRate: number
): RevenueSummary {
  let totalIdr = 0;
  let totalUsd = 0;

  for (const item of items) {
    const val = Number.isFinite(item.amount) ? item.amount : 0;
    if (item.currency === "USD") {
      totalUsd += val;
    } else {
      totalIdr += val;
    }
  }

  const roundedIdr = roundCurrency(totalIdr, "IDR");
  const roundedUsd = roundCurrency(totalUsd, "USD");
  const combinedInIdr = roundCurrency(
    roundedIdr + convertCurrency(roundedUsd, "USD", "IDR", usdToIdrRate),
    "IDR"
  );
  const combinedInUsd = roundCurrency(
    roundedUsd + convertCurrency(roundedIdr, "IDR", "USD", usdToIdrRate),
    "USD"
  );

  return {
    totalIdr: roundedIdr,
    totalUsd: roundedUsd,
    combinedInIdr,
    combinedInUsd,
  };
}
