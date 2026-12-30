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
  rowVersion?: string | null;
}

export interface StaffRoleCatalogDto {
  code: string;
  departmentCode: DepartmentCode;
  hierarchyLevel: number;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isSystem: boolean;
  isActive: boolean;
  permissionCodes: PermissionCode[];
  rowVersion?: string | null;
}

export interface StaffPermissionCatalogDto {
  code: PermissionCode;
  departmentCode: DepartmentCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isActive: boolean;
  rowVersion?: string | null;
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
  email: string;
  departmentCode: DepartmentCode;
  departmentNameAr: string;
  departmentNameEn: string;
  employmentStatus: EmploymentStatus;
  isSystemProtected: boolean;
  hiredAt: string;
  lastLoginAt: string | null;
  activeRoleCodes: string[];
  hierarchyLevel?: number;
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
  lockedBySuperAdmin?: boolean;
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
  rowVersion?: string | null;
  deniedPermissionCodes?: PermissionCode[];
  superAdminLockedPermissionCodes?: PermissionCode[];
}

export interface CreateAdminStaffRequestBody {
  fullNameAr: string;
  fullNameEn: string;
  email: string;
  departmentCode: DepartmentCode;
  roleCode?: string | null;
  initialPassword: string;
  directPermissionCodes: PermissionCode[];
  auditReason: string;
}

export interface UpdateAdminStaffAccessRequestBody {
  departmentCode: DepartmentCode;
  roleCodes?: string[];
  directPermissionCodes: PermissionCode[];
  expectedUpdatedAt: string;
  rowVersion?: string | null;
  auditReason?: string | null;
  deniedPermissionCodes?: PermissionCode[];
}

export interface CreateRoleRequestBody {
  code?: string | null;
  departmentCode: DepartmentCode;
  nameAr: string;
  nameEn: string;
  permissionCodes: PermissionCode[];
}

export interface UpdateRoleRequestBody {
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  permissionCodes: PermissionCode[];
  rowVersion?: string | null;
}

export interface CreateDepartmentRequestBody {
  code?: string | null;
  nameAr: string;
  nameEn: string;
  defaultRoleNameAr: string;
  defaultRoleNameEn: string;
  permissionCodes: PermissionCode[];
}

export interface UpdateDepartmentRequestBody {
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  defaultRoleNameAr: string;
  defaultRoleNameEn: string;
  permissionCodes: PermissionCode[];
  rowVersion?: string | null;
}

export interface UpdatePermissionRequestBody {
  nameAr: string;
  nameEn: string;
  departmentCode: DepartmentCode;
  isActive: boolean;
  rowVersion?: string;
}

export interface ChangeAdminStaffStatusRequestBody {
  employmentStatus: EmploymentStatus;
  statusReason: string | null;
  expectedUpdatedAt: string;
  rowVersion?: string | null;
  auditReason: string;
}

export interface ResetAdminStaffPasswordRequestBody {
  newPassword: string;
  expectedUpdatedAt: string;
  rowVersion?: string | null;
  auditReason: string;
}

export interface UnlockAdminStaffRequestBody {
  expectedUpdatedAt: string;
  rowVersion?: string | null;
  auditReason: string;
}

export function fetchDepartmentsCatalogApi(
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<StaffDepartmentCatalogDto[]>> {
  return requestAdminApi<StaffDepartmentCatalogDto[]>('/api/v1/staff/departments', {
    method: 'GET',
    language,
    token,
    signal,
  });
}

export function fetchRolesCatalogApi(
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<StaffRoleCatalogDto[]>> {
  return requestAdminApi<StaffRoleCatalogDto[]>('/api/v1/staff/roles', {
    method: 'GET',
    language,
    token,
    signal,
  });
}

export function fetchPermissionsCatalogApi(
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<StaffPermissionsCatalogResponseDto>> {
  return requestAdminApi<StaffPermissionsCatalogResponseDto>('/api/v1/staff/permissions', {
    method: 'GET',
    language,
    token,
    signal,
  });
}

export interface StaffPaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface StaffDirectoryStatusCountsDto {
  all: number;
  active: number;
  onLeave: number;
  suspended: number;
  terminated: number;
}

export interface PagedStaffDirectoryDto {
  items: StaffDirectoryItemDto[];
  pagination: StaffPaginationMeta;
  statusCounts: StaffDirectoryStatusCountsDto;
  departmentCounts: Record<string, number>;
}

export function fetchStaffDirectoryApi(
  token: string,
  language: string,
  filters?: {
    departmentCode?: string;
    employmentStatus?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal,
): Promise<AdminApiResult<PagedStaffDirectoryDto>> {
  const params = new URLSearchParams();
  if (filters?.departmentCode && filters.departmentCode !== 'ALL') {
    params.set('departmentCode', filters.departmentCode);
  }
  if (filters?.employmentStatus && filters.employmentStatus !== 'ALL') {
    params.set('status', filters.employmentStatus);
  }
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  if (filters?.page) {
    params.set('page', String(filters.page));
  }
  if (filters?.pageSize) {
    params.set('pageSize', String(filters.pageSize));
  }
  const qs = params.toString();
  return requestAdminApi<PagedStaffDirectoryDto>(
    `/api/v1/staff/members${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      language,
      token,
      signal,
    },
  );
}

export function fetchStaffDetailApi(
  token: string,
  language: string,
  staffId: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>(
    `/api/v1/staff/members/${encodeURIComponent(staffId)}`,
    {
      method: 'GET',
      language,
      token,
      signal,
    },
  );
}

export function createAdminStaffApi(
  token: string,
  language: string,
  body: CreateAdminStaffRequestBody,
): Promise<AdminApiResult<StaffDetailDto>> {
  return requestAdminApi<StaffDetailDto>('/api/v1/staff/members', {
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
    `/api/v1/staff/members/${encodeURIComponent(staffId)}/access`,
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
    `/api/v1/staff/members/${encodeURIComponent(staffId)}/status`,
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
    `/api/v1/staff/members/${encodeURIComponent(staffId)}/reset-password`,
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
    `/api/v1/staff/members/${encodeURIComponent(staffId)}/unlock`,
    {
      method: 'POST',
      language,
      token,
      body,
    },
  );
}

export function createDepartmentApi(
  token: string,
  language: string,
  body: CreateDepartmentRequestBody,
): Promise<AdminApiResult<StaffDepartmentCatalogDto>> {
  return requestAdminApi<StaffDepartmentCatalogDto>('/api/v1/staff/departments', {
    method: 'POST',
    language,
    token,
    body,
  });
}

export function updateDepartmentApi(
  token: string,
  language: string,
  departmentCode: string,
  body: UpdateDepartmentRequestBody,
): Promise<AdminApiResult<StaffDepartmentCatalogDto>> {
  return requestAdminApi<StaffDepartmentCatalogDto>(
    `/api/v1/staff/departments/${encodeURIComponent(departmentCode)}`,
    {
      method: 'PUT',
      language,
      token,
      body,
    },
  );
}

export function createRoleApi(
  token: string,
  language: string,
  body: CreateRoleRequestBody,
): Promise<AdminApiResult<StaffRoleCatalogDto>> {
  return requestAdminApi<StaffRoleCatalogDto>('/api/v1/staff/roles', {
    method: 'POST',
    language,
    token,
    body,
  });
}

export function updateRoleApi(
  token: string,
  language: string,
  roleCode: string,
  body: UpdateRoleRequestBody,
): Promise<AdminApiResult<StaffRoleCatalogDto>> {
  return requestAdminApi<StaffRoleCatalogDto>(
    `/api/v1/staff/roles/${encodeURIComponent(roleCode)}`,
    {
      method: 'PUT',
      language,
      token,
      body,
    },
  );
}

export function updatePermissionApi(
  token: string,
  language: string,
  permissionCode: string,
  body: UpdatePermissionRequestBody,
): Promise<AdminApiResult<StaffPermissionCatalogDto>> {
  return requestAdminApi<StaffPermissionCatalogDto>(
    `/api/v1/staff/permissions/${encodeURIComponent(permissionCode)}`,
    {
      method: 'PATCH',
      language,
      token,
      body,
    },
  );
}
