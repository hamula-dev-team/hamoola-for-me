export interface WalletRecordDto {
  walletId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  currencyCode: string;
  availableBalance: number;
  heldBalance: number;
  walletStatus: 'Active' | 'Frozen' | 'Closed';
  frozenAtUtc?: string | null;
  freezeReason?: string | null;
  hasOpenObligations: boolean;
  lastAppliedLedgerSequence: number;
  concurrencyVersion: number;
  balanceUpdatedAtUtc: string;
}

export interface LedgerEntryDto {
  ledgerEntryId: string;
  lineNumber: number;
  ledgerAccountId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  walletId?: string | null;
  balanceBucket: string;
  entrySide: 'Debit' | 'Credit';
  amount: number;
  currencyCode: string;
  ledgerSequence: number;
  entryMemo?: string | null;
}

export interface FinancialProviderDto {
  providerId: string;
  providerCode: string;
  providerCategory: 'Bank' | 'MobileEWallet' | 'PaymentGateway' | 'RemittanceNetwork';
  countryIso2: string;
  nameAr: string;
  nameEn: string;
  logoUrl?: string | null;
  supportedCurrencies: string[];
  supportsManualPayout: boolean;
  supportsApiPayout: boolean;
  isActive: boolean;
}

export interface FundingOptionsDto {
  providers: FinancialProviderDto[];
  platformAccounts: Array<{
    platformAccountId: string;
    financialProviderId: string;
    currencyCode: string;
    accountDisplayNameAr: string;
    accountDisplayNameEn: string;
    accountHolderName: string;
    accountNumberOrIdentifier: string;
  }>;
}

export interface UserFinancialAccountDto {
  userFinancialAccountId: string;
  ownerAccountId: string;
  financialProviderId: string;
  providerCode: string;
  providerNameAr: string;
  providerNameEn: string;
  currencyCode: string;
  identifierType: string;
  accountAliasName?: string | null;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  supportsTopup: boolean;
  supportsPayout: boolean;
  verificationStatus: string;
  isActive: boolean;
  updatedAtUtc: string;
}

export interface CreateUserFinancialAccountRequest {
  financialProviderId: string;
  currencyCode: string;
  identifierType: string;
  accountAliasName?: string | null;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  supportsTopup: boolean;
  supportsPayout: boolean;
  isDefaultForTopup: boolean;
}

export interface PayoutRequestDto {
  payoutRequestId: string;
  requestCode?: string | null;
  walletId: string;
  userFinancialAccountId: string;
  userBeneficiaryFullName: string;
  userAccountIdentifier: string;
  userIdentifierType: string;
  financialProviderId: string;
  providerCode: string;
  providerCategory: string;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  payoutMethod: string;
  currencyCode: string;
  requestedAmount: number;
  providerFeeAmount: number;
  netDisbursementAmount: number;
  payoutStatus: string;
  externalPayoutReference?: string | null;
  reviewNotes?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubmitPayoutRequest {
  userFinancialAccountId: string;
  payoutMethod: string;
  requestedAmount: number;
  idempotencyKey: string;
}
