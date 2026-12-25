export type ProvidersTabKey = 'providers' | 'configs' | 'accounts';

export type ProviderCategory =
  | 'Bank'
  | 'MobileEWallet'
  | 'PaymentGateway'
  | 'RemittanceNetwork';

export type IntegrationMode = 'ManualReceiptOnly' | 'ApiGateway' | 'Hybrid';

export type FeeType = 'None' | 'Fixed' | 'Percentage';

export type PlatformIdentifierType =
  | 'BankAccountNumber'
  | 'WalletMobileNumber'
  | 'AlternativeAlias'
  | 'MerchantPosCode'
  | 'RemittanceRecipient'
  | 'IBAN';

export interface FinancialProviderDto {
  providerId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  countryIso2: string;
  nameAr: string;
  nameEn: string;
  logoUrl?: string | null;
  supportedCurrencies: string[];
  supportsManualReceiptTopup: boolean;
  supportsApiTopup: boolean;
  supportsManualPayout: boolean;
  supportsApiPayout: boolean;
  isApiEnabled: boolean;
  sortOrder: number;
  isActive: boolean;
  updatedAtUtc?: string | null;
}

export interface FinancialProviderConfigDto {
  providerConfigId: string;
  financialProviderId: string;
  currencyCode?: string | null;
  configVersion: number;
  isCurrent: boolean;
  effectiveFromUtc: string;
  integrationMode: IntegrationMode;
  feeType: FeeType;
  feeValue: number;
  minOperationAmount: number | null;
  maxOperationAmount: number | null;
  vaultSecretRef: string | null;
  webhookEnabled: boolean;
  isActive: boolean;
  auditReason?: string | null;
  createdAtUtc?: string | null;
}

export interface PlatformFinancialAccountDto {
  platformAccountId: string;
  financialProviderId: string;
  linkedLedgerAccountId: string;
  linkedLedgerAccountCode?: string | null;
  currencyCode: string;
  identifierType: PlatformIdentifierType;
  accountDisplayNameAr: string;
  accountDisplayNameEn: string;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  branchOrRoutingNotes: string | null;
  isAllowedForTopup: boolean;
  isAllowedForPayoutSource: boolean;
  dailyCollectionLimit: number | null;
  ledgerBalance?: number;
  todayCollectionTotal?: number;
  sortOrder: number;
  isActive: boolean;
  updatedAtUtc?: string | null;
}

export interface ProviderVersionsPayload {
  version?: number;
}

export interface CurrencyOption {
  code: string;
  labelAr: string;
  labelEn: string;
}

export interface CountryOption {
  iso2: string;
  labelAr: string;
  labelEn: string;
}

export interface ProviderFormInput {
  providerCode: string;
  providerCategory: ProviderCategory;
  countryIso2: string;
  nameAr: string;
  nameEn: string;
  logoUrl: string;
  supportedCurrencies: string[];
  supportsManualReceiptTopup: boolean;
  supportsApiTopup: boolean;
  supportsManualPayout: boolean;
  supportsApiPayout: boolean;
  isApiEnabled: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface ProviderConfigFormInput {
  financialProviderId: string;
  currencyCode: string;
  integrationMode: IntegrationMode;
  feeType: FeeType;
  feeValue: string;
  minOperationAmount: string;
  maxOperationAmount: string;
  vaultSecretRef: string;
  webhookEnabled: boolean;
  isActive: boolean;
  auditReason: string;
}

export interface PlatformAccountFormInput {
  financialProviderId: string;
  currencyCode: string;
  identifierType: PlatformIdentifierType;
  accountDisplayNameAr: string;
  accountDisplayNameEn: string;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  branchOrRoutingNotes: string;
  dailyCollectionLimit: string;
  isAllowedForTopup: boolean;
  isAllowedForPayoutSource: boolean;
  sortOrder: number;
  isActive: boolean;
  auditReason: string;
}

export type ProviderDrawerMode =
  | { kind: 'provider'; item?: FinancialProviderDto }
  | {
      kind: 'config';
      baseConfig?: FinancialProviderConfigDto;
      preselectedProviderId?: string;
    }
  | { kind: 'account'; item?: PlatformFinancialAccountDto };

export interface ProvidersFieldError {
  field: string;
  messageKey: string;
}

export const FALLBACK_CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { code: 'YER', labelAr: 'الريال اليمني', labelEn: 'Yemeni Rial' },
  { code: 'SAR', labelAr: 'الريال السعودي', labelEn: 'Saudi Riyal' },
  { code: 'USD', labelAr: 'الدولار الأمريكي', labelEn: 'US Dollar' },
] as const;

export const FALLBACK_COUNTRY_OPTIONS: readonly CountryOption[] = [
  { iso2: 'YE', labelAr: 'اليمن', labelEn: 'Yemen' },
  { iso2: 'SA', labelAr: 'المملكة العربية السعودية', labelEn: 'Saudi Arabia' },
  { iso2: 'AE', labelAr: 'الإمارات العربية المتحدة', labelEn: 'United Arab Emirates' },
] as const;

export interface ProviderBrandStyle {
  bg: string;
  fg: string;
  border: string;
  monogram: string;
}

const KNOWN_PROVIDER_BRANDS: Record<string, ProviderBrandStyle> = {
  KURIMI: { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0', monogram: 'KR' },
  MFLOOS: { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A', monogram: 'MF' },
  JAWALI: { bg: '#EFF6FF', fg: '#1D4ED8', border: '#BFDBFE', monogram: 'JW' },
  ONECASH: { bg: '#FFF7ED', fg: '#C2410C', border: '#FED7AA', monogram: '1C' },
  JAIB: { bg: '#EEF2FF', fg: '#4338CA', border: '#C7D2FE', monogram: 'JB' },
  FLOOSAK: { bg: '#F0FDFA', fg: '#0F766E', border: '#99F6E4', monogram: 'FL' },
  CAC_BANK: { bg: '#FEF2F2', fg: '#991B1B', border: '#FECACA', monogram: 'CA' },
  TADAMON: { bg: '#F0FDF4', fg: '#15803D', border: '#BBF7D0', monogram: 'TD' },
  CASHPAY: { bg: '#ECFEFF', fg: '#0E7490', border: '#A5F3FC', monogram: 'CP' },
  PYESS: { bg: '#FDF4FF', fg: '#A21CAF', border: '#F5D0FE', monogram: 'PY' },
  SABACASH: { bg: '#F8FAFC', fg: '#334155', border: '#CBD5E1', monogram: 'SC' },
  ALSHAMEL: { bg: '#FEFCE8', fg: '#854D0E', border: '#FEF08A', monogram: 'SH' },
  SARIE: { bg: '#EEF2FF', fg: '#3730A3', border: '#C7D2FE', monogram: 'SR' },
  STC_BANK: { bg: '#F5F3FF', fg: '#6D28D9', border: '#DDD6FE', monogram: 'ST' },
  AL_NAJM_EXPRESS: { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A', monogram: 'NJ' },
  AL_IMTIYAZ_EXPRESS: { bg: '#FFF7ED', fg: '#C2410C', border: '#FED7AA', monogram: 'IM' },
  KURAIMI_EXPRESS: { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0', monogram: 'KX' },
  YEMEN_EXPRESS: { bg: '#EFF6FF', fg: '#1D4ED8', border: '#BFDBFE', monogram: 'YE' },
  AL_HAZMI_EXPRESS: { bg: '#FEF3C7', fg: '#92400E', border: '#FDE68A', monogram: 'HZ' },
};

export function resolveProviderBrandStyle(
  providerCode: string,
  category: ProviderCategory,
): ProviderBrandStyle {
  const normalized = providerCode.trim().toUpperCase();
  if (KNOWN_PROVIDER_BRANDS[normalized]) {
    return KNOWN_PROVIDER_BRANDS[normalized];
  }
  const letters =
    normalized.replace(/[^A-Z0-9]/g, '').slice(0, 2) ||
    (category === 'Bank' ? 'BK' : 'EW');

  switch (category) {
    case 'Bank':
      return { bg: '#EFF6FF', fg: '#1E40AF', border: '#BFDBFE', monogram: letters };
    case 'MobileEWallet':
      return { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0', monogram: letters };
    case 'PaymentGateway':
      return { bg: '#EEF2FF', fg: '#4338CA', border: '#C7D2FE', monogram: letters };
    case 'RemittanceNetwork':
      return { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A', monogram: letters };
  }
}

export function isSensitiveAccountEdit(
  original: PlatformFinancialAccountDto,
  draft: PlatformAccountFormInput,
): boolean {
  const nextLimit =
    draft.dailyCollectionLimit.trim() === ''
      ? null
      : Number(draft.dailyCollectionLimit);
  return (
    draft.identifierType !== original.identifierType ||
    draft.accountHolderName.trim() !== original.accountHolderName ||
    draft.accountNumberOrIdentifier.trim() !==
      original.accountNumberOrIdentifier ||
    draft.isAllowedForTopup !== original.isAllowedForTopup ||
    draft.isAllowedForPayoutSource !== original.isAllowedForPayoutSource ||
    draft.isActive !== original.isActive ||
    nextLimit !== original.dailyCollectionLimit
  );
}
