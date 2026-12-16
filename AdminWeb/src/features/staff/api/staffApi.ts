import { type AdminApiResult, requestAdminApi } from '../../../shared/api/httpClient.ts';
import type { DepartmentCode, EmploymentStatus, PermissionCode } from '../../../shared/admin/types.ts';

export interface StaffDepartmentCatalogDto {
  code: DepartmentCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isActive: boolean;
  defaultRoleCode: string;
  defaultRoleNameAr: string;
  defaultRoleNameEn: string;
  staffCount: number;
  activeStaffCount: number;
}

export interface StaffRoleCatalogDto {
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isSystem: boolean;
  isActive: boolean;
  permissionCodes: PermissionCode[];
}

export interface StaffPermissionCatalogDto {
  code: PermissionCode;
  departmentCode: DepartmentCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isActive: boolean;
}

export interface StaffPermissionDependencyDto {
  permissionCode: PermissionCode;
  requiredPermissionCode: PermissionCode;
  dependencyType: string;
  rationaleAr: string | null;
  rationaleEn: string | null;
}

export interface StaffPermissionsCatalogResponseDto {
  permissions: StaffPermissionCatalogDto[];
  dependencies: StaffPermissionDependencyDto[];
}

export interface StaffDirectoryItemDto {
  id: string;
  employeeCode: string;
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
  email: string;
  departmentCode: DepartmentCode;
  departmentNameAr: string;
  departmentNameEn: string;
  employmentStatus: EmploymentStatus;
  isSystemProtected: boolean;
  hiredAt: string;
  lastLoginAt: string | null;
  activeRoleCodes: string[];
}

export interface StaffRoleAssignmentDto {
  roleCode: string;
  roleNameAr: string;
  roleNameEn: string;
  assignmentStatus: string;
  assignedByStaffId: string | null;
  assignedByEmployeeCode: string | null;
  assignedByNameAr: string | null;
  assignedByNameEn: string | null;
  assignedAt: string;
}

export interface StaffPermissionAssignmentDto {
  permissionCode: PermissionCode;
  permissionNameAr: string;
  permissionNameEn: string;
  departmentCode: DepartmentCode;
  grantSource: 'DIRECT' | 'DEPENDENCY';
  sourcePermissionCode: PermissionCode | null;
  assignmentStatus: string;
  grantedByStaffId: string;
  grantedByEmployeeCode: string | null;
  grantedByNameAr: string | null;
  grantedByNameEn: string | null;
  grantedAt: string;
}

export interface StaffEffectivePermissionDto {
  permissionCode: PermissionCode;
  permissionNameAr: string;
  permissionNameEn: string;
  departmentCode: DepartmentCode;
  grantSource: string;
}

export interface StaffDetailDto {
  id: string;
  employeeCode: string;
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
  email: string;
  departmentCode: DepartmentCode;
  departmentNameAr: string;
  departmentNameEn: string;
  employmentStatus: EmploymentStatus;
  statusReason: string | null;
  hiredAt: string;
  isSystemProtected: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  passwordUpdatedAt: string | null;
  passwordUpdatedByStaffId: string | null;
  passwordUpdatedByEmployeeCode: string | null;
  passwordUpdatedByNameAr: string | null;
  passwordUpdatedByNameEn: string | null;
  createdAt: string;
  updatedAt: string;
  activeRoles: StaffRoleAssignmentDto[];
  activeDirectAndDependencyGrants: StaffPermissionAssignmentDto[];
  effectivePermissions: StaffEffectivePermissionDto[];
}

export interface CreateAdminStaffRequestBody {
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
  email: string;
  departmentCode: DepartmentCode;
  initialPassword: string;
  directPermissionCodes: PermissionCode[];
  auditReason: string;
}

export interface UpdateAdminStaffAccessRequestBody {
  departmentCode: DepartmentCode;
  directPermissionCodes: PermissionCode[];
  expectedUpdatedAt: string;
  auditReason: string;
}

export interface ChangeAdminStaffStatusRequestBody {
  employmentStatus: EmploymentStatus;
  statusReason: string | null;
  expectedUpdatedAt: string;
  auditReason: string;
}

export interface ResetAdminStaffPasswordRequestBody {
  newPassword: string;
  expectedUpdatedAt: string;
  auditReason: string;
}

export interface UnlockAdminStaffRequestBody {
  expectedUpdatedAt: string;
  auditReason: string;
}

export function fetchDepartmentsCatalogApi(
  token: string,
  language: string,
): Promise<AdminApiResult<StaffDepartmentCatalogDto[]>> {
  return requestAdminApi<StaffDepartmentCatalogDto[]>('/api/v1/administration/departments', {
    method: 'GET',
    language,
    token,
  });
}

export function fetchRolesCatalogApi(
  token: string,
  language: string,
): Promise<AdminApiResult<StaffRoleCatalogDto[]>> {
  return requestAdminApi<StaffRoleCatalogDto[]>('/api/v1/administration/roles', {
    method: 'GET',
    language,
    token,
  });
}

export function fetchPermissionsCatalogApi(
  token: string,
  language: string,
): Promise<AdminApiResult<StaffPermissionsCatalogResponseDto>> {
  return requestAdminApi<StaffPermissionsCatalogResponseDto>('/api/v1/administration/permissions', {
    method: 'GET',
    language,
    token,
  });
}

export function fetchStaffDirectoryApi(
  token: string,
  language: string,
  filters?: {
    departmentCode?: string;
    employmentStatus?: string;
    search?: string;
  },
): Promise<AdminApiResult<StaffDirectoryItemDto[]>> {
  const params = new URLSearchParams();
  if (filters?.departmentCode && filters.departmentCode !== 'ALL') {
    params.set('departmentCode', filters.departmentCode);
  }
  if (filters?.employmentStatus && filters.employmentStatus !== 'ALL') {
    params.set('employmentStatus', filters.employmentStatus);
  }
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  const qs = params.toString();
  return requestAdminApi<StaffDirectoryItemDto[]>(
    `/api/v1/administration/staff${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function fetchStaffDetailApi(
  token: string,
  language: string,
  staffId: string,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/administration/staff/${encodeURIComponent(staffId)}`,
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function createAdminStaffApi(
  token: string,
  language: string,
  body: CreateAdminStaffRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>('/api/v1/administration/staff', {
    method: 'POST',
    language,
    token,
    body,
  });
}

export function updateAdminStaffAccessApi(
  token: string,
  language: string,
  staffId: string,
  body: UpdateAdminStaffAccessRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/administration/staff/${encodeURIComponent(staffId)}/access`,
    {
      method: 'PUT',
      language,
      token,
      body,
    },
  );
}

export function changeAdminStaffStatusApi(
  token: string,
  language: string,
  staffId: string,
  body: ChangeAdminStaffStatusRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/administration/staff/${encodeURIComponent(staffId)}/status`,
    {
      method: 'PATCH',
      language,
      token,
      body,
    },
  );
}

export function resetAdminStaffPasswordApi(
  token: string,
  language: string,
  staffId: string,
  body: ResetAdminStaffPasswordRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/administration/staff/${encodeURIComponent(staffId)}/reset-password`,
    {
      method: 'POST',
      language,
      token,
      body,
    },
  );
}

export function unlockAdminStaffApi(
  token: string,
  language: string,
  staffId: string,
  body: UnlockAdminStaffRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/administration/staff/${encodeURIComponent(staffId)}/unlock`,
    {
      method: 'POST',
      language,
      token,
      body,
    },
  );
}
