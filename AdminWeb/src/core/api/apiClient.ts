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
  getDeviceName: (): string => localStorage.getItem(DEVICE_NAME_KEY) || 'إدارة النظام (متصفح الويب)',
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

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

function addRefreshSubscriber(cb: (token: string) => void) {
  refreshSubscribers.push(cb);
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenService.getRefreshToken();
  if (!refreshToken) {
    tokenService.clearTokens();
    return null;
  }

  try {
    const res = await fetch(API_ENDPOINTS.IDENTITY.REFRESH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
  }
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
    headers.set('X-Device-Name', deviceStorage.getDeviceName());
    headers.set('X-Device-Platform', 'WebAdmin');
    const devToken = deviceStorage.getDeviceSecretToken();
    if (devToken) {
      headers.set('X-Device-Token', devToken);
    }
  } catch {
    // Non-browser safe
  }

  const response = await fetch(url, { ...options, headers });

  // 401 Unauthorized handling & Token Refresh
  if (response.status === 401 && !isRetry) {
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

    if (!isRefreshing) {
      isRefreshing = true;
      const newToken = await refreshAccessToken();
      isRefreshing = false;

      if (newToken) {
        onRefreshed(newToken);
        headers.set('Authorization', `Bearer ${newToken}`);
        return request<T>(url, { ...options, headers }, true);
      } else {
        // Refresh failed, clear session and dispatch auth change
        tokenService.clearTokens();
        window.dispatchEvent(new CustomEvent('hamoola-auth-expired'));
        throw new ApiError(401, 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.');
      }
    } else {
      // Wait for existing refresh to complete
      return new Promise((resolve, reject) => {
        addRefreshSubscriber(async (newToken) => {
          headers.set('Authorization', `Bearer ${newToken}`);
          try {
            const retryRes = await request<T>(url, { ...options, headers }, true);
            resolve(retryRes);
          } catch (err) {
            reject(err);
          }
        });
      });
    }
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
   * Fetch binary document content with Authorization Bearer header
   */
  async getDocumentBlob(url: string): Promise<{ blob: Blob; objectUrl: string; contentType: string }> {
    const headers = new Headers();
    const token = tokenService.getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new ApiError(response.status, 'فشل في تحميل مستند التحقق');
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    return { blob, objectUrl, contentType };
  },
};
