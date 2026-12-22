import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';
import {
  getActiveShipperToken,
  isAccessTokenExpiringSoon,
  tryRefreshShipperSession,
} from '../session/sessionManager.ts';

const DEVICE_ID_STORAGE_KEY = 'hamoola_shipperweb_device_id';

export function getOrCreateShipperDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'web-browser';
  }
}

export interface ApiResponseEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
}

export interface ShipperApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  code?: string;
  message?: string;
  fallbackKey?: string;
}

function mapHttpFallbackKey(status: number): string {
  switch (status) {
    case 401:
      return 'errors.http.unauthorized';
    case 403:
      return 'errors.http.forbidden';
    case 404:
      return 'errors.http.notFound';
    case 409:
      return 'errors.http.conflict';
    default:
      return status >= 500 ? 'errors.http.serverError' : 'errors.unknown';
  }
}

async function resolveOutboundToken(
  explicitToken: string | null | undefined,
  language: string,
  skipAuthRetry: boolean,
): Promise<string | null> {
  const token = explicitToken ?? getActiveShipperToken();
  if (!token || skipAuthRetry) {
    return token ?? null;
  }

  if (isAccessTokenExpiringSoon(token)) {
    const refreshed = await tryRefreshShipperSession(language, token);
    if (refreshed.outcome === 'refreshed') {
      return refreshed.accessToken;
    }
  }

  return getActiveShipperToken() ?? token;
}

export async function requestShipperApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    language: string;
    token?: string | null;
    body?: unknown;
    skipAuthRetry?: boolean;
  },
): Promise<ShipperApiResult<T>> {
  const baseUrl = getApiBaseUrl();
  const normalizedLang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reportConnectivityOffline();
    return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
  }

  const skipAuthRetry =
    Boolean(options.skipAuthRetry) ||
    path.startsWith('/api/v1/identity/auth/login') ||
    path.startsWith('/api/v1/identity/auth/refresh') ||
    path.startsWith('/api/v1/identity/auth/logout') ||
    path.startsWith('/api/v1/identity/auth/register') ||
    path.startsWith('/api/v1/identity/auth/resend-otp') ||
    path.startsWith('/api/v1/identity/auth/verify-otp') ||
    path.startsWith('/api/v1/identity/auth/set-password') ||
    path.startsWith('/api/v1/identity/auth/verify-device-otp');

  const performFetch = async (bearerToken: string | null): Promise<ShipperApiResult<T>> => {
    const headers: Record<string, string> = {
      'Accept-Language': normalizedLang,
      'X-Client-Platform': 'WEB',
      'X-Device-Id': getOrCreateShipperDeviceId(),
      Accept: 'application/json',
    };

    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: options.method,
        credentials: 'include',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      reportConnectivityOnline();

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
        message: parsed?.message?.trim() || undefined,
        fallbackKey: mapHttpFallbackKey(response.status),
      };
    } catch (error) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportConnectivityOffline();
        return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { ok: false, status: 0, fallbackKey: 'errors.network.timeout' };
      }
      return { ok: false, status: 0, fallbackKey: 'errors.unknown' };
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const token = await resolveOutboundToken(options.token, normalizedLang, skipAuthRetry);
  const firstResult = await performFetch(token);

  if (firstResult.status === 401 && !skipAuthRetry && token) {
    const refresh = await tryRefreshShipperSession(normalizedLang, token);
    if (refresh.outcome === 'refreshed') {
      return performFetch(refresh.accessToken);
    }
    if (refresh.outcome === 'network_error') {
      return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
    }
  }

  return firstResult;
}

export async function requestShipperFormApi<T>(
  path: string,
  options: {
    language: string;
    token: string;
    formData: FormData;
  },
): Promise<ShipperApiResult<T>> {
  const baseUrl = getApiBaseUrl();
  const normalizedLang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reportConnectivityOffline();
    return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
  }

  const sendForm = async (bearerToken: string): Promise<ShipperApiResult<T>> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept-Language': normalizedLang,
          Accept: 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: options.formData,
        signal: controller.signal,
      });

      reportConnectivityOnline();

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
        message: parsed?.message?.trim() || undefined,
        fallbackKey: mapHttpFallbackKey(response.status),
      };
    } catch (error) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportConnectivityOffline();
        return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { ok: false, status: 0, fallbackKey: 'errors.network.timeout' };
      }
      return { ok: false, status: 0, fallbackKey: 'errors.unknown' };
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const activeToken =
    (await resolveOutboundToken(options.token, normalizedLang, false)) ?? options.token;
  const firstResult = await sendForm(activeToken);

  if (firstResult.status === 401) {
    const refresh = await tryRefreshShipperSession(normalizedLang, activeToken);
    if (refresh.outcome === 'refreshed') {
      return sendForm(refresh.accessToken);
    }
    if (refresh.outcome === 'network_error') {
      return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
    }
  }

  return firstResult;
}

export async function fetchShipperBlobApi(
  path: string,
  options: {
    language: string;
    token: string;
  },
): Promise<Blob | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reportConnectivityOffline();
    return null;
  }

  const baseUrl = getApiBaseUrl();
  const normalizedLang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const fetchOnce = async (bearerToken: string): Promise<Response | null> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept-Language': normalizedLang,
          Authorization: `Bearer ${bearerToken}`,
        },
        signal: controller.signal,
      });
      reportConnectivityOnline();
      return response;
    } catch {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportConnectivityOffline();
      }
      return null;
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const activeToken =
    (await resolveOutboundToken(options.token, normalizedLang, false)) ?? options.token;
  let response = await fetchOnce(activeToken);
  if (response?.status === 401) {
    const refresh = await tryRefreshShipperSession(normalizedLang, activeToken);
    if (refresh.outcome === 'refreshed') {
      response = await fetchOnce(refresh.accessToken);
    }
  }

  if (!response || !response.ok) {
    return null;
  }
  return await response.blob();
}
