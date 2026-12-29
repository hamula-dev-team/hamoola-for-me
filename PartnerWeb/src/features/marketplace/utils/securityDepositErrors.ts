export type MarketplaceSecurityDepositErrorCode =
  | 'Marketplace.Eligibility.SecurityDepositRequired'
  | 'Marketplace.Eligibility.SecurityDepositShortfall'
  | 'Marketplace.Eligibility.SecurityDepositCheckUnavailable';

export interface MarketplaceSecurityDepositBlockInfo {
  code: MarketplaceSecurityDepositErrorCode;
  i18nKey: string;
  canFundDeposit: boolean;
}

const CODE_MAP: Record<
  MarketplaceSecurityDepositErrorCode,
  MarketplaceSecurityDepositBlockInfo
> = {
  'Marketplace.Eligibility.SecurityDepositRequired': {
    code: 'Marketplace.Eligibility.SecurityDepositRequired',
    i18nKey: 'marketplace:bidding.securityDepositErrors.required',
    canFundDeposit: true,
  },
  'Marketplace.Eligibility.SecurityDepositShortfall': {
    code: 'Marketplace.Eligibility.SecurityDepositShortfall',
    i18nKey: 'marketplace:bidding.securityDepositErrors.shortfall',
    canFundDeposit: true,
  },
  'Marketplace.Eligibility.SecurityDepositCheckUnavailable': {
    code: 'Marketplace.Eligibility.SecurityDepositCheckUnavailable',
    i18nKey: 'marketplace:bidding.securityDepositErrors.unavailable',
    canFundDeposit: false,
  },
};

export function resolveSecurityDepositBlockInfo(
  code?: string,
): MarketplaceSecurityDepositBlockInfo | null {
  if (!code) return null;
  if (code in CODE_MAP) {
    return CODE_MAP[code as MarketplaceSecurityDepositErrorCode];
  }
  return null;
}

export function buildSecurityDepositWalletUrl(
  currencyCode: string,
  returnTo?: string,
): string {
  const params = new URLSearchParams({
    focus: 'security-deposit',
    currency: currencyCode.toUpperCase(),
  });
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    params.set('returnTo', returnTo);
  }
  return `/wallet?${params.toString()}`;
}
