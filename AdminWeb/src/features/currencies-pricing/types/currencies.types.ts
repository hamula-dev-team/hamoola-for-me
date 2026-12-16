export interface CurrencyDto {
  currencyCode: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  decimalPlaces: number;
  minFreightAmount: number;
  minTopupAmount: number;
  isAllowedForFreight: boolean;
  isAllowedForCargoValue: boolean;
  sortOrder: number;
  isActive: boolean;
  updatedAtUtc?: string | null;
}

export interface CurrencyVersionPayload {
  version?: number;
}

export interface CurrencyFormInput {
  currencyCode: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  decimalPlaces: string;
  minFreightAmount: string;
  minTopupAmount: string;
  isAllowedForFreight: boolean;
  isAllowedForCargoValue: boolean;
  auditReason: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CurrencyFieldError {
  field: string;
  messageKey: string;
}

export function isFinancialSensitiveChange(
  original: CurrencyDto,
  draft: CurrencyFormInput,
): boolean {
  const minFreight = Number(draft.minFreightAmount);
  const minTopup = Number(draft.minTopupAmount);
  const freightChanged =
    Number.isFinite(minFreight) && minFreight !== original.minFreightAmount;
  const topupChanged =
    Number.isFinite(minTopup) && minTopup !== original.minTopupAmount;

  return (
    freightChanged ||
    topupChanged ||
    draft.isAllowedForFreight !== original.isAllowedForFreight ||
    draft.isAllowedForCargoValue !== original.isAllowedForCargoValue ||
    draft.isActive !== original.isActive
  );
}

export function formatCurrencyValue(
  amount: number,
  decimalPlaces: number,
  symbol: string,
): string {
  const safeDecimals = Math.min(4, Math.max(0, Math.trunc(decimalPlaces)));
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: safeDecimals,
    maximumFractionDigits: safeDecimals,
  }).format(safeAmount);
  return `${formatted} ${symbol}`.trim();
}
