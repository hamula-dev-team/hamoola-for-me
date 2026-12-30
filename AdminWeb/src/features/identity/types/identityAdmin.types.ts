export type UserGlobalStatus =
  | 'ACTIVE'
  | 'LOCKED'
  | 'BANNED'
  | 'PENDING_DELETION'
  | 'DELETED';

export type PortalAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'REVOKED';

export type VerificationStatus =
  | 'UNVERIFIED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED';

export type IdentityRole = 'SHIPPER' | 'DRIVER' | 'PARTNER';

export interface AdminPagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AdminIdentitySegmentCounts {
  new: number;
  verified: number;
  pendingDeletion: number;
  lockedBanned: number;
  archived: number;
}

export interface AdminIdentityUsersPage extends AdminPagedResult<AdminIdentityUserListItem> {
  segmentCounts: AdminIdentitySegmentCounts;
}

export interface AdminIdentityUserListItem {
  userId: string;
  customerCode: string;
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  primaryRole: IdentityRole | string;
  globalStatus: UserGlobalStatus | string;
  portalCode: string | null;
  accountStatus: PortalAccountStatus | string | null;
  verificationStatus: VerificationStatus | string | null;
  lastLoginAt: string | null;
  createdAt: string;
  rowVersion: string;
}

export interface AdminPortalAccountItem {
  accountId: string;
  portalCode: string;
  accountType: string;
  verificationStatus: VerificationStatus | string;
  accountStatus: PortalAccountStatus | string;
  verifiedAt: string | null;
  createdAt: string;
  rowVersion: string;
}

export interface AdminTrustedDeviceItem {
  deviceRecordId: string;
  deviceName: string;
  deviceModel: string | null;
  osName: string | null;
  clientPlatform: string;
  isPrimary: boolean;
  trustSource: string;
  trustExpiresAt: string | null;
  firstTrustedAt: string;
  lastLoginAt: string;
  lastSeenIp: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  hasActiveSession: boolean;
}

export interface AdminIdentityUserDetail {
  userId: string;
  customerCode: string;
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  email: string | null;
  primaryRole: IdentityRole | string;
  globalStatus: UserGlobalStatus | string;
  preferredLanguage: 'ar' | 'en' | string;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  primaryDeviceName: string | null;
  trustedDevices: AdminTrustedDeviceItem[];
  createdAt: string;
  rowVersion: string;
  portalAccounts: AdminPortalAccountItem[];
}

export interface AdminUserSessionItem {
  tokenFamilyId: string;
  clientPlatform: string;
  deviceId?: string | null;
  deviceName: string | null;
  portalCode: string;
  clientIp: string | null;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
  isPrimaryDevice: boolean;
  userAgent?: string | null;
}

export interface AdminOtpLogItem {
  otpId: string;
  purpose: string;
  portalCode: string;
  countryCode: string;
  phoneNumber: string;
  createdAt: string;
  expiresAt: string;
  attemptCount: number;
  maxAttempts?: number;
  verifiedAt: string | null;
  consumedAt: string | null;
}

export interface AdminUserTermsAcceptanceItem {
  versionCode: string;
  titleAr: string;
  titleEn: string;
  targetRole: string;
  isVersionActive: boolean;
  acceptedAt: string;
}

export interface AdminDeletionRequestItem {
  requestId: string;
  userId: string;
  customerCode: string;
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  portalCode: string | null;
  userReason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;
  requestedAtUtc: string;
  reviewedByStaffId: string | null;
  adminReason: string | null;
  reviewedAtUtc: string | null;
  rowVersion: string;
}

export interface AdminDeletionRequestsPage extends AdminPagedResult<AdminDeletionRequestItem> {
  pendingCount: number;
  historyCount: number;
}

export interface AdminPortalCatalogItem {
  code: string;
  nameAr: string;
  nameEn: string;
  portalCategory: string;
  isActive: boolean;
  rowVersion: string;
}

export interface AdminNationalityCatalogItem {
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  rowVersion: string;
}

export interface AdminTermsVersionItem {
  id: string;
  targetRole: string;
  versionCode: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
  isActive: boolean;
  publishedAt: string;
}
