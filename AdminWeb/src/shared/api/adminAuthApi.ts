import type { DepartmentCode, EmploymentStatus, PermissionCode, RoleCode } from '../admin/types.ts';

export interface ApiResponseEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
}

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

export interface AdminApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  code?: string;
  message?: string;
  fallbackKey?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

async function requestJson<T>(
  path: string,
  options: {
    method: 'GET' | 'POST';
    language: string;
    token?: string | null;
    body?: unknown;
  },
): Promise<AdminApiResult<T>> {
  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const headers: Record<string, string> = {
    'Accept-Language': lang,
    Accept: 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    let parsed: Partial<ApiResponseEnvelope<T>> | null = null;
    try {
      parsed = (await response.json()) as Partial<ApiResponseEnvelope<T>>;
    } catch {
      parsed = null;
    }

    if (response.ok && parsed?.success && parsed.data !== undefined) {
      return {
        ok: true,
        status: response.status,
        data: parsed.data,
        code: parsed.code,
        message: parsed.message,
      };
    }

    return {
      ok: false,
      status: response.status,
      code: parsed?.code,
      message: parsed?.message,
      fallbackKey: mapHttpFallbackKey(response.status),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, status: 0, fallbackKey: 'common:errors.network.timeout' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, status: 0, fallbackKey: 'common:errors.network.offline' };
    }
    return { ok: false, status: 0, fallbackKey: 'common:errors.unknown' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function mapHttpFallbackKey(status: number): string {
  switch (status) {
    case 401:
      return 'common:errors.http.unauthorized';
    case 403:
      return 'common:errors.http.forbidden';
    case 404:
      return 'common:errors.http.notFound';
    case 409:
      return 'common:errors.http.conflict';
    default:
      return status >= 500 ? 'common:errors.http.serverError' : 'common:errors.unknown';
  }
}

export function loginAdminStaffApi(
  email: string,
  password: string,
  language: string,
): Promise<AdminApiResult<ServerAdminLoginPayload>> {
  return requestJson<ServerAdminLoginPayload>('/api/v1/administration/auth/login', {
    method: 'POST',
    language,
    body: { email, password },
  });
}

export function fetchCurrentAdminStaffApi(
  token: string,
  language: string,
): Promise<AdminApiResult<ServerAdminStaffProfile>> {
  return requestJson<ServerAdminStaffProfile>('/api/v1/administration/auth/me', {
    method: 'GET',
    language,
    token,
  });
}
