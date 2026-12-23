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
  verificationStatus: 'PendingVerification' | 'Verified' | 'Rejected' | 'Disabled';
  rejectionReason?: string | null;
  verifiedAtUtc?: string | null;
  verifiedByFinanceAdminUserId?: string | null;
  isSelfOwned: boolean;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}
