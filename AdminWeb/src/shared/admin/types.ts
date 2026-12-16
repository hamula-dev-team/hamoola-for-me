export type DepartmentCode =
  | 'EXECUTIVE'
  | 'VERIFICATION'
  | 'COMPLIANCE'
  | 'OPERATIONS'
  | 'CUSTOMER_SUPPORT'
  | 'FINANCE';

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'VERIFICATION_OFFICER'
  | 'COMPLIANCE_SUPERVISOR'
  | 'OPERATIONS_DISPATCHER'
  | 'SUPPORT_AGENT'
  | 'FINANCE_AUDITOR';

export type PermissionCode =
  | 'administration.staff.view'
  | 'administration.staff.manage'
  | 'administration.roles.manage'
  | 'administration.settings.view'
  | 'administration.settings.manage'
  | 'administration.audit_logs.view'
  | 'verification.requests.view'
  | 'verification.requests.review'
  | 'verification.shippers.approve'
  | 'verification.drivers.approve'
  | 'verification.partners.approve'
  | 'verification.vehicles.approve'
  | 'verification.entities.status_manage'
  | 'fleet.affiliations.view'
  | 'fleet.assignments.view'
  | 'fleet.compatibilities.manage';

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

export interface PermissionDependency {
  permissionCode: PermissionCode;
  requiredPermissionCode: PermissionCode;
  dependencyType: 'AUTO_IMPLIED';
  rationaleAr: string;
  rationaleEn: string;
}

export interface AdminStaffMember {
  id: string;
  employeeCode: string;
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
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
  source: 'ROLE' | 'DIRECT' | 'AUTO_IMPLIED';
  via?: string;
}

export type VerificationRequestType =
  | 'PERSONAL_ID'
  | 'DRIVER'
  | 'COMPANY'
  | 'VEHICLE';

export interface VerificationAttachment {
  id: string;
  documentType: string;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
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
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedAt: string | null;
  reviewedByStaffCode: string | null;
  rejectionReason: string | null;
  submittedDraft: Record<string, string>;
  verifiedProfile: Record<string, string> | null;
  officerEdits: Record<string, VerificationFieldEdit>;
  documents: VerificationAttachment[];
}

export type OperationalStatus = 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
export type LicenseCategoryCode =
  | 'HEAVY_TRANSPORT'
  | 'PUBLIC_WORKS'
  | 'MEDIUM_TRANSPORT';
export type ProfileEntityKind = 'SHIPPER' | 'DRIVER' | 'PARTNER' | 'VEHICLE';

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

export interface VerifiedVehicleProfile {
  id: string;
  portalAccountId: string;
  ownerUserId: string;
  ownerKind: 'PARTNER' | 'DRIVER_INDEPENDENT';
  ownerId: string;
  sourceRequestId: string;
  plateNumber: string;
  transportUnitType: string;
  bodyType: string;
  maxLoadTons: string;
  registrationExpiryDate: string;
  operationalStatus: OperationalStatus;
  approvedByStaffCode: string;
  approvedAt: string;
  statusReason: string | null;
  documents: VerificationAttachment[];
}

export interface StatusCascadePreview {
  affectedAffiliationsCount: number;
  affectedAssignmentsCount: number;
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

export interface FleetAssignmentItem {
  id: string;
  vehicleId: string;
  driverId: string;
  partnerId?: string | null;
  vehiclePlate: string;
  unitType: string;
  driverName: string;
  assignmentType: 'FLEET' | 'INDEPENDENT';
  status: 'ACTIVE' | 'ENDED';
  assignedAt: string;
}

export interface LicenseCompatibilityItem {
  licenseCategory: LicenseCategoryCode;
  transportUnitType: string;
  isActive: boolean;
  notesAr: string;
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
