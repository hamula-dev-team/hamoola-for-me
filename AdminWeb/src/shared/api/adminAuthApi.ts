import type { DepartmentCode, EmploymentStatus, PermissionCode, RoleCode } from '../admin/types.ts';
import { type AdminApiResult, requestAdminApi } from './httpClient.ts';

export interface ServerAdminStaffProfile {
  staffId: string;
  employeeCode: string;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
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
  return requestAdminApi<ServerAdminLoginPayload>('/api/v1/staff/auth/login', {
    method: 'POST',
    language,
    body: { email, password },
  });
}

export function fetchCurrentAdminStaffApi(
  token: string,
  language: string,
): Promise<AdminApiResult<ServerAdminStaffProfile>> {
  return requestAdminApi<ServerAdminStaffProfile>('/api/v1/staff/auth/me', {
    method: 'GET',
    language,
    token,
  });
}

export function logoutAdminStaffApi(
  language: string,
  token?: string | null,
): Promise<AdminApiResult<boolean>> {
  return requestAdminApi<boolean>('/api/v1/staff/auth/logout', {
    method: 'POST',
    language,
    token,
    skipAuthRetry: true,
    keepalive: true,
  });
}
