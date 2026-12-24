export type AccountVerificationStatus =
  | 'PendingVerification'
  | 'Verified'
  | 'Rejected'
  | 'Disabled';

export type ProfileReadinessStatus =
  | 'NoAccount'
  | 'PendingOnly'
  | 'VerifiedReady'
  | 'AllDisabledOrRejected';

export type NameMatchStatus = 'Exact' | 'Partial' | 'Mismatch' | 'Unknown';

export interface AdminUserFinancialAccountDto {
  userFinancialAccountId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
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
  verificationStatus: AccountVerificationStatus;
  rejectionReason?: string | null;
  verifiedAtUtc?: string | null;
  verifiedByFinanceAdminUserId?: string | null;
  isSelfOwned: boolean;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  ownershipRelation: 'Company' | 'RegisteredOwner';
  verificationMethod?: string | null;
  proofAttachmentKey?: string | null;
  proofDocumentType?: string | null;
  proofPreviewUrl?: string | null;
  proofSubmittedAtUtc?: string | null;
  verificationNotes?: string | null;
  disableReason?: string | null;
  disabledAtUtc?: string | null;
  disabledByActorUserId?: string | null;
  payoutEligibleAfterUtc?: string | null;
  nameMatchStatus: NameMatchStatus;
  hasCrossUserDuplicateIdentifier: boolean;
  ownerIsCrValid?: boolean | null;
}

export interface UserFinancialProfileSummaryDto {
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  isCrValid?: boolean | null;
  readinessStatus: ProfileReadinessStatus;
  totalActiveAccounts: number;
  verifiedCount: number;
  pendingCount: number;
  rejectedCount: number;
  disabledCount: number;
  hasDuplicateAlert: boolean;
  hasNameMismatchAlert: boolean;
  primaryProviderCode?: string | null;
  primaryProviderCategory?: string | null;
  primaryProviderNameAr?: string | null;
  primaryProviderNameEn?: string | null;
  primaryProviderLogoUrl?: string | null;
  primaryCurrencyCode?: string | null;
  latestUpdatedAtUtc?: string | null;
}

export interface UserFinancialProfileDetailDto {
  summary: UserFinancialProfileSummaryDto;
  accounts: AdminUserFinancialAccountDto[];
}

export interface VerifyAccountChecklistPayload {
  verificationMethod?: string;
  verificationNotes?: string;
  nameMatched: boolean;
  identifierMatched: boolean;
  proofAuthenticAndUnique: boolean;
}
