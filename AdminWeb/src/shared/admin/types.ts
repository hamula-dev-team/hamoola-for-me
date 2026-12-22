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
  | 'PERSONAL_ID'
  | 'DRIVER'
  | 'COMPANY';

export interface VerificationAttachment {
  id: string;
  requestId?: string;
  documentType: string;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  isApprovedArchive?: boolean;
}

export interface VerificationFieldEdit {
  submitted: string;
  verified: string;
}

export interface VerificationRequestItem {
  id: string;
  userId: string;
  applicantName: string;
  applicantPhone: string;
  requestType: VerificationRequestType;
  subRoleLabel: string;
  attemptNumber: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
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
  hasSavedDraft: boolean;
  reviewDraftData: Record<string, string> | null;
  reviewDraftNotes: string | null;
  submittedDraft: Record<string, string>;
  verifiedProfile: Record<string, string> | null;
  officerEdits: Record<string, VerificationFieldEdit>;
  documents: VerificationAttachment[];
}

export interface AdminQueueNotice {
  requestId: string;
  requestType: 'PERSONAL_ID' | 'DRIVER' | 'COMPANY';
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
  shipperType: 'INDIVIDUAL' | 'BUSINESS';
  identityId: string;
  companyId: string | null;
  sourceRequestId: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
}

export interface VerifiedDriverProfile {
  id: string;
  portalAccountId: string;
  userId: string;
  driverType: 'INDEPENDENT' | 'FLEET';
  identityId: string;
  sourceRequestId: string;
  licenseNumber: string;
  licenseCategory: LicenseCategoryCode;
  licenseExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
  licenseDocuments: VerificationAttachment[];
}

export interface VerifiedPartnerProfile {
  id: string;
  portalAccountId: string;
  userId: string;
  companyId: string;
  sourceRequestId: string;
  companyCode: string;
  transportLicenseNumber: string;
  transportLicenseExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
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
