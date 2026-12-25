import type { ActiveProviderConfigSummaryDto } from '../types/wallet.types.ts';

export interface ProviderFeePreview {
  hasAmount: boolean;
  amount: number;
  feeAmount: number;
  netAmount: number;
  minAmount: number | null;
  maxAmount: number | null;
  belowMin: boolean;
  aboveMax: boolean;
  feeExceedsAmount: boolean;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/** Resolves exact currency-scoped provider config first, falling back to global (null currencyCode). */
export function resolveProviderConfig(
  configs: readonly ActiveProviderConfigSummaryDto[] | undefined,
  providerId: string,
  currencyCode?: string | null,
): ActiveProviderConfigSummaryDto | undefined {
  if (!configs || configs.length === 0) return undefined;
  const targetCur = currencyCode?.trim().toUpperCase() || null;
  if (targetCur) {
    const exact = configs.find(
      (c) =>
        c.financialProviderId === providerId &&
        c.currencyCode?.trim().toUpperCase() === targetCur,
    );
    if (exact) return exact;
  }
  return configs.find(
    (c) => c.financialProviderId === providerId && !c.currencyCode,
  );
}

/**
 * Pure mirror of backend FinancialProviderConfiguration fee & bounds calculation
 * so users see fee, net payout, and allowed min/max bounds before submitting.
 */
export function computeProviderFeePreview(
  rawAmount: number,
  config?: ActiveProviderConfigSummaryDto | null,
): ProviderFeePreview {
  const minAmount = config?.minOperationAmount ?? null;
  const maxAmount = config?.maxOperationAmount ?? null;
  const hasAmount = Number.isFinite(rawAmount) && rawAmount > 0;
  const amount = hasAmount ? round4(rawAmount) : 0;

  let feeAmount = 0;
  if (hasAmount && config && config.feeType !== 'None' && config.feeValue > 0) {
    feeAmount =
      config.feeType === 'Percentage'
        ? round4((amount * config.feeValue) / 100)
        : round4(config.feeValue);
  }

  const netAmount = hasAmount ? round4(amount - feeAmount) : 0;
  const belowMin = hasAmount && minAmount !== null && amount < minAmount;
  const aboveMax = hasAmount && maxAmount !== null && amount > maxAmount;
  const feeExceedsAmount = hasAmount && netAmount <= 0;

  return {
    hasAmount,
    amount,
    feeAmount,
    netAmount,
    minAmount,
    maxAmount,
    belowMin,
    aboveMax,
    feeExceedsAmount,
  };
}
