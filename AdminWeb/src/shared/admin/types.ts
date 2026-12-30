export type AdminPortalRole = 'SuperAdmin' | 'Admin' | 'FinanceAdmin';

export type DepartmentCode =
  | 'EXECUTIVE'
  | 'VERIFICATION'
  | 'COMPLIANCE'
  | 'OPERATIONS'
  | 'CUSTOMER_SUPPORT'
  | 'FINANCE'
  | (string & {});

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'VERIFICATION_OFFICER'
  | 'COMPLIANCE_SUPERVISOR'
  | 'OPERATIONS_DISPATCHER'
  | 'SUPPORT_AGENT'
  | 'FINANCE_AUDITOR'
  | (string & {});

export type PermissionCode =
  | 'staff.view'
  | 'staff.manage'
  | 'rbac.view'
  | 'rbac.manage'
  | 'settings.view'
  | 'settings.manage'
  | 'audit.view'
  | 'verification.view'
  | 'verification.manage'
  | 'profiles.view'
  | 'profiles.manage'
  | 'identity.users.view'
  | 'identity.users.lock'
  | 'identity.users.ban'
  | 'identity.users.change_phone'
  | 'identity.accounts.suspend'
  | 'identity.accounts.revoke'
  | 'identity.sessions.manage'
  | 'identity.otp.support'
  | 'identity.deletion.manage'
  | 'identity.portals.manage'
  | 'identity.catalogs.manage'
  | 'identity.terms.manage';

export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';

export interface AdminDepartment {
  code: DepartmentCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  isActive: boolean;
}

export interface AdminPermission {
  code: PermissionCode;
  departmentCode: DepartmentCode;
  nameAr: string;
  nameEn: string;
}

export interface AdminRole {
  code: RoleCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  isSystem: boolean;
  isActive: boolean;
  permissions: PermissionCode[];
}

export interface AdminStaffMember {
  id: string;
  employeeCode: string;
  fullNameAr: string;
  fullNameEn: string;
  email: string;
  departmentCode: DepartmentCode;
  employmentStatus: EmploymentStatus;
  statusReason: string | null;
  hiredAt: string;
  isSystemProtected: boolean;
  roles: RoleCode[];
  directPermissions: PermissionCode[];
  lastLoginAt: string | null;
  passwordUpdatedAt: string | null;
  passwordUpdatedByStaffCode: string | null;
}

export interface EffectivePermissionEntry {
  code: PermissionCode;
  source: 'ROLE' | 'DIRECT';
  via?: string;
}

export type VerificationRequestType =
  | 'DOSSIER'
  | 'PERSONAL_ID'
  | 'DRIVER'
  | 'COMPANY';

export type VerificationSectionType =
  | 'PERSONAL_ID'
  | 'DRIVER_LICENSE'
  | 'COMMERCIAL_GUARANTEE'
  | 'COMPANY_DOCS'
  | 'TRANSPORT_LICENSE';

export type VerificationSectionStatus =
  | 'NOT_SUBMITTED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REJECTED';

export type VerificationRejectType = 'RETRY' | 'FINAL';

export type VerificationQueueScope =
  | 'AVAILABLE'
  | 'MINE'
  | 'TEAM'
  | 'REJECTED'
  | 'HISTORY';

export interface VerificationSectionItem {
  sectionType: VerificationSectionType;
  status: VerificationSectionStatus;
  rejectionReason: string | null;
  rejectType?: VerificationRejectType | null;
  rejectionCode?: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  canEdit: boolean;
}

export interface AdminSectionDecisionInput {
  sectionType: VerificationSectionType;
  decision: 'APPROVE' | 'REJECT';
  rejectionReason?: string | null;
  rejectionCode?: string | null;
  rejectType?: VerificationRejectType | null;
}

export interface VerificationRejectionReason {
  code: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  defaultRejectType: VerificationRejectType;
  applicableSections: VerificationSectionType[];
  isActive: boolean;
  sortOrder: number;
  rowVersion?: string | null;
}

export interface VerificationAuditEvent {
  id: string;
  requestId: string;
  sectionCode: string | null;
  eventType: string;
  actorType: string;
  actorId: string | null;
  payload: string;
  createdAt: string;
}

export interface VerificationPaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface VerificationAttachment {
  id: string;
  requestId?: string;
  documentType: string;
  sectionType?: VerificationSectionType | null;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  isApprovedArchive?: boolean;
  expiryDate?: string | null;
  expiryStatus?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
}

export interface VerificationRequestItem {
  id: string;
  userId: string;
  portalAccountId?: string;
  applicantName: string;
  applicantPhone: string;
  requestType: VerificationRequestType;
  subRoleLabel: string;
  attemptNumber: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PARTIALLY_REJECTED' | 'CANCELLED';
  submittedAt: string;
  reviewedAt: string | null;
  reviewedByStaffCode: string | null;
  rejectionReason: string | null;
  isAssignedToCaller: boolean;
  isAssignedToOther: boolean;
  assignedStaffId: string | null;
  assignedStaffNameAr: string | null;
  assignedStaffNameEn: string | null;
  assignedStaffEmployeeCode: string | null;
  assignedAt: string | null;
  assignmentExpiresAt: string | null;
  assignmentVersion: number | null;
  submittedDraft: Record<string, string>;
  verifiedProfile: Record<string, string> | null;
  documents: VerificationAttachment[];
  sections: VerificationSectionItem[];
}

export interface AdminQueueNotice {
  requestId: string;
  requestType: 'PERSONAL_ID' | 'DRIVER' | 'COMPANY' | 'DOSSIER';
  reasonCode: 'UNLOCKED_BY_ADMIN' | 'TAKEN_OVER_BY_ADMIN' | 'EXPIRED';
  createdAt: string;
  blockedUntil: string | null;
}

export interface AdminQueueVisualPolicy {
  indicatorsEnabled: boolean;
  availableEnabled: boolean;
  availableColor: string;
  inReviewEnabled: boolean;
  inReviewColor: string;
  rejectedEnabled: boolean;
  rejectedColor: string;
}

export interface AdminVerificationQueueSummary {
  availableCount: number;
  myActiveCount: number;
  teamActiveCount: number | null;
  rejectedCount?: number;
  reviewTimeoutMinutes: number;
  maxActiveAssignmentsPerStaff: number;
  cooldownMinutes?: number;
  visualPolicy?: AdminQueueVisualPolicy | null;
  pendingNotices?: AdminQueueNotice[];
}

export type OperationalStatus = 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
export type LicenseCategoryCode =
  | 'HEAVY_TRANSPORT'
  | 'PUBLIC_WORKS'
  | 'MEDIUM_TRANSPORT';
export type ProfileEntityKind = 'SHIPPER' | 'DRIVER' | 'PARTNER';

export interface VerifiedEntityItem {
  id: string;
  userId: string;
  entityKind: ProfileEntityKind;
  title: string;
  identifier: string;
  operationalStatus: OperationalStatus;
  statusReason: string | null;
  approvedAt: string;
}

export interface VerifiedIdentityRecord {
  id: string;
  userId: string;
  sourceRequestId: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  fullNameAr: string;
  phone: string;
  idDocumentType: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
  documents: VerificationAttachment[];
}

export interface VerifiedCompanyRecord {
  id: string;
  personalIdentityId: string;
  sourceRequestId: string;
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
  documents: VerificationAttachment[];
}

export interface VerifiedShipperProfile {
  id: string;
  portalAccountId: string;
  userId: string;
  customerCode?: string | null;
  email?: string | null;
  shipperType: 'INDIVIDUAL' | 'BUSINESS';
  identityId: string;
  companyId: string | null;
  sourceRequestId: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedByStaffName?: string | null;
  approvedAt: string;
  statusReason: string | null;
  expiryStatus?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
  nextDocumentExpiry?: string | null;
  rowVersion?: string;
  openUpdateRequestId?: string | null;
  openUpgradeRequestId?: string | null;
}

export interface VerifiedDriverProfile {
  id: string;
  portalAccountId: string;
  userId: string;
  customerCode?: string | null;
  email?: string | null;
  driverType: 'INDEPENDENT' | 'FLEET';
  identityId: string;
  sourceRequestId: string;
  licenseNumber: string;
  licenseCategory: LicenseCategoryCode;
  licenseExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedByStaffName?: string | null;
  approvedAt: string;
  statusReason: string | null;
  expiryStatus?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
  nextDocumentExpiry?: string | null;
  rowVersion?: string;
  openUpdateRequestId?: string | null;
  licenseDocuments: VerificationAttachment[];
}

export interface VerifiedPartnerProfile {
  id: string;
  portalAccountId: string;
  userId: string;
  customerCode?: string | null;
  email?: string | null;
  companyId: string;
  sourceRequestId: string;
  companyCode: string;
  transportLicenseNumber: string;
  transportLicenseExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedByStaffName?: string | null;
  approvedAt: string;
  statusReason: string | null;
  expiryStatus?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
  nextDocumentExpiry?: string | null;
  rowVersion?: string;
  openUpdateRequestId?: string | null;
  transportDocuments: VerificationAttachment[];
}

export interface StatusCascadePreview {
  affectedAffiliationsCount: number;
  summaryAr: string;
  summaryEn: string;
}

export interface FleetAffiliationItem {
  id: string;
  partnerId: string;
  driverId: string;
  partnerName: string;
  driverName: string;
  initiatedBy: 'PARTNER' | 'DRIVER';
  status:
    | 'PENDING'
    | 'ACTIVE'
    | 'SUSPENDED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'TERMINATED';
  updatedAt: string;
}

export interface AdminAuditLogActionOption {
  actionCode: string;
  targetSchema: string;
}

export interface AdminAuditLogKpis {
  total: number;
  approvals: number;
  alerts: number;
  governance: number;
}

export interface AdminAuditLogItem {
  id: string;
  actorStaffId: string;
  actorEmployeeCode: string;
  actorNameAr: string;
  permissionUsed: string | null;
  actionCode: string;
  targetSchema: string;
  targetTable: string;
  reason: string | null;
  createdAt: string;
}
