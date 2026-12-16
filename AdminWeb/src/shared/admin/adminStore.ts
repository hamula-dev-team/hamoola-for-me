import { createContext, useContext } from 'react';
import type {
  AdminAuditLogItem,
  AdminDepartment,
  AdminPermission,
  AdminRole,
  AdminStaffMember,
  DepartmentCode,
  EffectivePermissionEntry,
  EmploymentStatus,
  FleetAffiliationItem,
  FleetAssignmentItem,
  LicenseCompatibilityItem,
  OperationalStatus,
  PermissionCode,
  PermissionDependency,
  ProfileEntityKind,
  RoleCode,
  StatusCascadePreview,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedDriverProfile,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedPartnerProfile,
  VerifiedShipperProfile,
  VerifiedVehicleProfile,
} from './types.ts';

export function computeEffectivePermissions(
  staff: AdminStaffMember,
  roles: AdminRole[],
  dependencies: PermissionDependency[],
): EffectivePermissionEntry[] {
  if (staff.employmentStatus !== 'ACTIVE') {
    return [];
  }

  const map = new Map<PermissionCode, EffectivePermissionEntry>();

  for (const roleCode of staff.roles) {
    const role = roles.find((r) => r.code === roleCode && r.isActive);
    if (!role) continue;
    for (const perm of role.permissions) {
      if (!map.has(perm)) {
        map.set(perm, { code: perm, source: 'ROLE', via: role.code });
      }
    }
  }

  for (const perm of staff.directPermissions) {
    if (!map.has(perm)) {
      map.set(perm, { code: perm, source: 'DIRECT' });
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const dep of dependencies) {
      if (map.has(dep.permissionCode) && !map.has(dep.requiredPermissionCode)) {
        map.set(dep.requiredPermissionCode, {
          code: dep.requiredPermissionCode,
          source: 'AUTO_IMPLIED',
          via: dep.permissionCode,
        });
        changed = true;
      }
    }
  }

  return Array.from(map.values());
}

export interface CreateStaffInput {
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
  email: string;
  departmentCode: DepartmentCode;
  roles: RoleCode[];
  directPermissions: PermissionCode[];
}

export interface AdminLoginResult {
  ok: boolean;
  message?: string;
  fallbackKey?: string;
}

export interface AdminStoreValue {
  departments: AdminDepartment[];
  roles: AdminRole[];
  permissions: AdminPermission[];
  dependencies: PermissionDependency[];
  staffList: AdminStaffMember[];
  currentStaff: AdminStaffMember;
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  accessToken: string | null;
  effectivePermissions: EffectivePermissionEntry[];
  hasPermission: (code: PermissionCode) => boolean;
  requests: VerificationRequestItem[];
  entities: VerifiedEntityItem[];
  identities: VerifiedIdentityRecord[];
  companies: VerifiedCompanyRecord[];
  shippers: VerifiedShipperProfile[];
  drivers: VerifiedDriverProfile[];
  partners: VerifiedPartnerProfile[];
  vehicles: VerifiedVehicleProfile[];
  affiliations: FleetAffiliationItem[];
  assignments: FleetAssignmentItem[];
  compatibilities: LicenseCompatibilityItem[];
  auditLogs: AdminAuditLogItem[];
  loginWithCredentials: (
    email: string,
    password: string,
    language: string,
  ) => Promise<AdminLoginResult>;
  signOut: () => void;
  approveRequest: (
    requestId: string,
    verifiedData: Record<string, string>,
  ) => { ok: boolean; error?: string };
  approveRequestBatch: (
    entries: Array<{ requestId: string; verifiedData: Record<string, string> }>,
  ) => { ok: boolean; error?: string };
  rejectRequest: (
    requestId: string,
    reason: string,
  ) => { ok: boolean; error?: string };
  updateEntityStatus: (
    entityId: string,
    status: OperationalStatus,
    reason: string,
  ) => void;
  previewStatusCascade: (
    kind: ProfileEntityKind,
    profileId: string,
    nextStatus: OperationalStatus,
  ) => StatusCascadePreview;
  updateProfileStatus: (
    kind: ProfileEntityKind,
    profileId: string,
    nextStatus: OperationalStatus,
    reason: string,
  ) => void;
  toggleCompatibility: (
    licenseCategory: LicenseCompatibilityItem['licenseCategory'],
    unitType: string,
  ) => void;
  createStaff: (input: CreateStaffInput) => void;
  updateStaffStatus: (
    staffId: string,
    status: EmploymentStatus,
    reason: string,
  ) => void;
  updateStaffDepartmentAndAccess: (
    staffId: string,
    departmentCode: DepartmentCode,
    roles: RoleCode[],
    directPermissions: PermissionCode[],
  ) => void;
  resetStaffPassword: (staffId: string) => void;
}

export const AdminStoreContext = createContext<AdminStoreValue | null>(null);

export function useAdminStore(): AdminStoreValue {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error('useAdminStore must be used inside AdminStoreProvider');
  }
  return ctx;
}
