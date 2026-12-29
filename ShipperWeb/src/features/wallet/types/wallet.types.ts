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
  ledgerBalance?: number;
  todayCollectionTotal?: number;
  sortOrder: number;
  isActive: boolean;
}

export interface ActiveProviderConfigSummaryDto {
  providerConfigId: string;
  financialProviderId: string;
  configVersion: number;
  integrationMode: string;
  feeType: 'None' | 'Fixed' | 'Percentage';
  feeValue: number;
  minOperationAmount?: number | null;
  maxOperationAmount?: number | null;
  currencyCode?: string | null;
}

export interface FundingOptionsDto {
  providers: FinancialProviderDto[];
  platformAccounts: PlatformFinancialAccountDto[];
  activeConfigs?: ActiveProviderConfigSummaryDto[];
}

export interface UploadAccountProofResultDto {
  proofAttachmentKey: string;
  contentType: string;
  sizeBytes: number;
}

export interface UserFinancialAccountDto {
  userFinancialAccountId: string;
  ownerAccountId: string;
  financialProviderId: string;
  providerCode: string;
  providerCategory: string;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  currencyCode: string;
  identifierType: string;
  accountAliasName?: string | null;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  supportsTopup: boolean;
  supportsPayout: boolean;
  isDefaultForTopup: boolean;
  isDefaultForPayout: boolean;
  verificationStatus: string;
  rejectionReason?: string | null;
  verifiedAtUtc?: string | null;
  isActive: boolean;
  updatedAtUtc: string;
  ownershipRelation?: 'Company' | 'RegisteredOwner';
  verificationMethod?: string | null;
  proofAttachmentKey?: string | null;
  proofDocumentType?: string | null;
  proofPreviewUrl?: string | null;
  proofSubmittedAtUtc?: string | null;
  disableReason?: string | null;
  disabledAtUtc?: string | null;
  payoutEligibleAfterUtc?: string | null;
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
  receiptAttachmentKey?: string | null;
  receiptPreviewUrl?: string | null;
  senderReferenceHint?: string | null;
  userNotes?: string | null;
  topupStatus: string;
  reviewNotes?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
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
  payoutReceiptAttachmentKey?: string | null;
  payoutReceiptPreviewUrl?: string | null;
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

export interface SubmitPayoutRequest {
  userFinancialAccountId: string;
  payoutMethod: string;
  requestedAmount: number;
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
  ownershipRelation?: 'Company' | 'RegisteredOwner';
  proofAttachmentKey?: string | null;
  proofDocumentType?: string | null;
}

export interface ResubmitUserFinancialAccountRequest {
  ownershipRelation?: 'Company' | 'RegisteredOwner';
  proofAttachmentKey?: string | null;
  proofDocumentType?: string | null;
}

export interface UpdateUserFinancialAccountRequest {
  accountAliasName?: string | null;
  supportsTopup: boolean;
  supportsPayout: boolean;
}

export interface SetDefaultUserFinancialAccountRequest {
  isDefaultForTopup?: boolean | null;
  isDefaultForPayout?: boolean | null;
}

export interface UploadTransferReceiptResultDto {
  receiptAttachmentKey: string;
  contentType: string;
  sizeBytes: number;
}

export type SecurityDepositEligibilityStatus =
  | 'Eligible'
  | 'InGracePeriod'
  | 'DepositRequired'
  | 'ReplenishmentOverdue'
  | 'PolicyUnavailable'
  | 'Exempt'
  | 'OptionalBadge';

export interface ResolvedSecurityDepositPolicyDto {
  hasActivePolicy: boolean;
  policyId?: string | null;
  policyVersion?: number | null;
  overrideId?: string | null;
  actorRoleCode: string;
  currencyCode: string;
  enforcementMode: 'Exempt' | 'OptionalBadge' | 'FixedRequired' | 'ProgressiveReserve';
  requiredAmount?: number | null;
  reserveRatePerSettlement?: number | null;
  replenishGraceHours?: number | null;
  cooldownReleaseHours?: number | null;
  slashMakerCheckerThreshold: number;
  isOverridden: boolean;
  effectiveFromUtc?: string | null;
  effectiveToUtc?: string | null;
  uncoveredClaimReviewDays?: number;
}

export interface MySecurityDepositSummaryDto {
  currencyCode: string;
  securityDepositBalance: number;
  securityDepositLockedAmount: number;
  securityDepositFreeBalance: number;
  /** Deprecated mixed legacy field kept at 0 in R1 responses; do not display or sum. */
  securityDepositShortfallAmount: number;
  availableBalance: number;
  heldBalance: number;
  openCasesCount: number;
  needsReplenishment: boolean;
  replenishmentGapAmount: number;
  replenishDueAtUtc?: string | null;
  edgeAlertSentAtUtc?: string | null;
  effectivePolicy?: ResolvedSecurityDepositPolicyDto | null;
  replenishmentStartedAtUtc?: string | null;
  eligibilityStatus?: SecurityDepositEligibilityStatus | string;
  isEligible?: boolean;
  blockReasonCode?: string;
  /** Violator-side active uncovered review claims (NOT compensations owed to the shipper). */
  pendingUncoveredClaimsCount?: number;
  /** Violator-side total of active uncovered review claims (NOT compensations owed to the shipper). */
  pendingUncoveredClaimsTotal?: number;
}

export interface SelfServiceSecurityDepositRequest {
  currencyCode: string;
  amount: number;
  reason?: string;
  idempotencyKey?: string;
}
