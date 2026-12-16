import type { DepartmentCode, EmploymentStatus, PermissionCode, RoleCode } from '../admin/types.ts';
import { type AdminApiResult, requestAdminApi } from './httpClient.ts';

export interface ServerAdminStaffProfile {
  staffId: string;
  employeeCode: string;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
  jobTitleAr: string;
  jobTitleEn: string;
  departmentCode: DepartmentCode;
  employmentStatus: EmploymentStatus;
  isSystemProtected: boolean;
  isSuperAdmin: boolean;
  roles: RoleCode[];
  permissions: PermissionCode[];
  lastLoginAt: string | null;
}

export interface ServerAdminLoginPayload {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  staff: ServerAdminStaffProfile;
}

export function loginAdminStaffApi(
  email: string,
  password: string,
  language: string,
): Promise<AdminApiResult<ServerAdminLoginPayload>> {
  return requestAdminApi<ServerAdminLoginPayload>('/api/v1/administration/auth/login', {
    method: 'POST',
    language,
    body: { email, password },
  });
}

export function fetchCurrentAdminStaffApi(
  token: string,
  language: string,
): Promise<AdminApiResult<ServerAdminStaffProfile>> {
  return requestAdminApi<ServerAdminStaffProfile>('/api/v1/administration/auth/me', {
    method: 'GET',
    language,
    token,
  });
}
