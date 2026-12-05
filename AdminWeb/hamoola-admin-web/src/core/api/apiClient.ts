const DEVICE_ID_KEY = 'hamoola_admin_device_id';
const DEVICE_SECRET_TOKEN_KEY = 'hamoola_admin_device_secret_token';
const DEVICE_NAME_KEY = 'hamoola_admin_device_name';

export const deviceStorage = {
  getDeviceId: (): string => {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'admin-dev-' + Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  },
  getDeviceSecretToken: (): string | null => localStorage.getItem(DEVICE_SECRET_TOKEN_KEY),
  setDeviceSecretToken: (token: string) => localStorage.setItem(DEVICE_SECRET_TOKEN_KEY, token),
  clearDeviceSecretToken: () => localStorage.removeItem(DEVICE_SECRET_TOKEN_KEY),
  getDeviceName: (): string => localStorage.getItem(DEVICE_NAME_KEY) || 'Hamoola Admin Web',
  getHttpSafeDeviceName: (): string => {
    const raw = (localStorage.getItem(DEVICE_NAME_KEY) || 'Hamoola Admin Web').trim();
    const ascii = raw.replace(/[^\x20-\x7E]/g, '').trim();
    return ascii.length >= 2 ? ascii : 'Hamoola Admin Web';
  },
};
/**
 * Centralized API Client with Bearer Token & Auto Refresh
 */

import { tokenService } from '../auth/tokenService';
import { API_ENDPOINTS } from './endpoints';

export interface ApiResponse<T> {
  succeeded: boolean;
  message: string;
  data: T;
  errors: string[];
}

export interface ApiErrorResponse {
  code?: string;
  message: string;
  errors?: string[];
  succeeded?: boolean;
}

export class ApiError extends Error {
  statusCode: number;
  errors: string[];
  code?: string;

  constructor(statusCode: number, message: string, errors: string[] = [], code?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
  }
}

let inFlightRefreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    const refreshToken = tokenService.getRefreshToken();
    if (!refreshToken) {
      tokenService.clearTokens();
      return null;
    }

    try {
      const res = await fetch(API_ENDPOINTS.IDENTITY.REFRESH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Id': deviceStorage.getDeviceId(),
          'X-Device-Name': deviceStorage.getHttpSafeDeviceName(),
          'X-Device-Platform': 'WebAdmin',
          'X-Hamoola-Client-Channel': 'AdminWeb',
          ...(deviceStorage.getDeviceSecretToken()
            ? { 'X-Device-Token': deviceStorage.getDeviceSecretToken()! }
            : {}),
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        let refreshJson: any = null;
        try {
          refreshJson = await res.json();
        } catch (_) {}

        const errCode = refreshJson?.data?.errorCode || refreshJson?.errors?.[0];
        if (
          errCode === 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
          errCode === 'SESSION_REVOKED_BY_ADMIN' ||
          errCode === 'SESSION_EXPIRED'
        ) {
          tokenService.clearTokens();
          window.dispatchEvent(
            new CustomEvent('hamoola:session:evicted', {
              detail: {
                errorCode: errCode,
                reason: refreshJson?.data?.reason || errCode,
                message: refreshJson?.message || 'تم إنهاء الجلسة.',
                replacementDeviceName: refreshJson?.data?.replacementDeviceName,
                replacedAtUtc: refreshJson?.data?.replacedAtUtc,
              },
            })
          );
          return null;
        }

        tokenService.clearTokens();
        return null;
      }

      const data = (await res.json()) as ApiResponse<{
        accessToken: string;
        refreshToken: string;
      }>;

      if (data.succeeded && data.data) {
        tokenService.setTokens(data.data.accessToken, data.data.refreshToken);
        return data.data.accessToken;
      }

      tokenService.clearTokens();
      return null;
    } catch {
      tokenService.clearTokens();
      return null;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  isRetry = false
): Promise<T> {
  const headers = new Headers(options.headers || {});

  // Add JSON Content-Type if body exists and not FormData
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  // Attach Bearer token if available
  const accessToken = tokenService.getAccessToken();
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  try {
    headers.set('X-Device-Id', deviceStorage.getDeviceId());
    headers.set('X-Device-Name', deviceStorage.getHttpSafeDeviceName());
    headers.set('X-Device-Platform', 'WebAdmin');
    headers.set('X-Hamoola-Client-Channel', 'AdminWeb');
    const devToken = deviceStorage.getDeviceSecretToken();
    if (devToken) {
      headers.set('X-Device-Token', devToken);
    }
  } catch {
    // Non-browser safe
  }

  const response = await fetch(url, { ...options, headers });

  // 401 Unauthorized handling & Token Refresh (only for authenticated calls where a token existed)
  if (response.status === 401 && !isRetry && accessToken) {
    let evictionData: any = null;
    try {
      const cloned = response.clone();
      evictionData = await cloned.json();
    } catch (_) {}

    const errCode = evictionData?.data?.errorCode || evictionData?.errors?.[0];
    if (
      errCode === 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
      errCode === 'SESSION_REVOKED_BY_ADMIN' ||
      errCode === 'SESSION_EXPIRED'
    ) {
      tokenService.clearTokens();
      window.dispatchEvent(
        new CustomEvent('hamoola:session:evicted', {
          detail: {
            errorCode: errCode,
            reason: evictionData?.data?.reason || errCode,
            message: evictionData?.message || 'تم إنهاء الجلسة.',
            replacementDeviceName: evictionData?.data?.replacementDeviceName,
            replacedAtUtc: evictionData?.data?.replacedAtUtc,
          },
        })
      );
      throw new ApiError(401, evictionData?.message || 'تم إنهاء الجلسة.', [errCode], errCode);
    }

    const newToken = await refreshAccessToken();
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      return request<T>(url, { ...options, headers }, true);
    }

    tokenService.clearTokens();
    window.dispatchEvent(new CustomEvent('hamoola-auth-expired'));
    throw new ApiError(401, 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.');
  }

  // Handle No Content response
  if (response.status === 204) {
    return null as unknown as T;
  }

  // Parse JSON response
  let responseData: unknown;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    responseData = await response.json();
  } else {
    responseData = await response.text();
  }

  if (!response.ok) {
    const errorBody = responseData as ApiErrorResponse | undefined;
    const message =
      errorBody?.message ||
      (Array.isArray(errorBody?.errors) && errorBody.errors.length > 0
        ? errorBody.errors[0]
        : `حدث خطأ أثناء الاتصال بالخادم (${response.status})`);

    const errors = Array.isArray(errorBody?.errors) ? errorBody.errors : [];
    throw new ApiError(response.status, message, errors, errorBody?.code);
  }

  return responseData as T;
}

export const apiClient = {
  get<T>(url: string, options?: RequestInit): Promise<T> {
    return request<T>(url, { ...options, method: 'GET' });
  },

  post<T>(url: string, body?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(url, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  put<T>(url: string, body?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(url, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  delete<T>(url: string, options?: RequestInit): Promise<T> {
    return request<T>(url, { ...options, method: 'DELETE' });
  },

  /**
   * Fetch binary document content with Authorization Bearer header and optional custom headers (e.g. X-Claim-Id)
   */
  async getDocumentBlob(
    url: string,
    extraHeaders?: HeadersInit
  ): Promise<{ blob: Blob; objectUrl: string; contentType: string }> {
    const buildHeaders = (bearer?: string | null) => {
      const headers = new Headers(extraHeaders || {});
      const token = bearer ?? tokenService.getAccessToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      try {
        headers.set('X-Device-Id', deviceStorage.getDeviceId());
        headers.set('X-Device-Name', deviceStorage.getHttpSafeDeviceName());
        headers.set('X-Device-Platform', 'WebAdmin');
        headers.set('X-Hamoola-Client-Channel', 'AdminWeb');
      } catch {
        // Ignore
      }
      return headers;
    };

    let response = await fetch(url, { headers: buildHeaders() });
    if (response.status === 401 && tokenService.hasRefreshToken()) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        response = await fetch(url, { headers: buildHeaders(newToken) });
      }
    }

    if (!response.ok) {
      let message = 'فشل في تحميل مستند التحقق';
      let errors: string[] = [];
      try {
        const errBody = (await response.json()) as ApiErrorResponse;
        if (errBody?.message) message = errBody.message;
        if (Array.isArray(errBody?.errors)) errors = errBody.errors;
      } catch {
        // Ignore non-JSON error body
      }
      throw new ApiError(response.status, message, errors);
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    return { blob, objectUrl, contentType };
  },
};
