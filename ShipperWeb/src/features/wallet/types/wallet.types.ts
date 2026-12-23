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
  supportsManualReceiptTopup: boolean;
  supportsApiTopup: boolean;
  supportsManualPayout: boolean;
  supportsApiPayout: boolean;
  isApiEnabled: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface PlatformFinancialAccountDto {
  platformAccountId: string;
  financialProviderId: string;
  currencyCode: string;
  identifierType: string;
  accountDisplayNameAr: string;
  accountDisplayNameEn: string;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  branchOrRoutingNotes?: string | null;
  isAllowedForTopup: boolean;
  isAllowedForPayoutSource: boolean;
  dailyCollectionLimit?: number | null;
  sortOrder: number;
  isActive: boolean;
}

export interface FundingOptionsDto {
  providers: FinancialProviderDto[];
  platformAccounts: PlatformFinancialAccountDto[];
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

export interface WalletTopUpRequestDto {
  topupRequestId: string;
  requestCode?: string | null;
  walletId: string;
  platformFinancialAccountId: string;
  platformAccountDisplayAr: string;
  platformAccountDisplayEn: string;
  platformAccountIdentifier: string;
  financialProviderId: string;
  providerCode: string;
  providerCategory: string;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  topupMethod: string;
  currencyCode: string;
  amount: number;
  externalReferenceNumber?: string | null;
  senderReferenceHint?: string | null;
  userNotes?: string | null;
  topupStatus: string;
  reviewNotes?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubmitTopUpRequest {
  platformFinancialAccountId: string;
  userFinancialAccountId?: string | null;
  topupMethod: string;
  amount: number;
  externalReferenceNumber?: string | null;
  receiptAttachmentKey?: string | null;
  senderReferenceHint?: string | null;
  userNotes?: string | null;
  idempotencyKey: string;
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
