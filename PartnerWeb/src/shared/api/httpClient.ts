import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';
import {
  getActivePartnerToken,
  handleTerminalPartnerUnauthorized,
  isAccessTokenExpiringSoon,
  tryRefreshPartnerSession,
} from '../session/sessionManager.ts';

const DEVICE_ID_STORAGE_KEY = 'hamoola_partnerweb_device_id';

export function getOrCreatePartnerDeviceId(): string {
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

export interface PartnerApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  code?: string;
  message?: string;
  fallbackKey?: string;
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function cloneMultipartBody(formData: FormData): FormData {
  const cloned = new FormData();
  formData.forEach((value, key) => {
    cloned.append(key, value);
  });
  return cloned;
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
  const token = explicitToken ?? getActivePartnerToken();
  if (!token || skipAuthRetry) {
    return token ?? null;
  }

  if (isAccessTokenExpiringSoon(token)) {
    const refreshed = await tryRefreshPartnerSession(language, token);
    if (refreshed.outcome === 'refreshed') {
      return refreshed.accessToken;
    }
  }

  return getActivePartnerToken() ?? token;
}

export async function requestPartnerApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    language: string;
    token?: string | null;
    body?: unknown;
    skipAuthRetry?: boolean;
  },
): Promise<PartnerApiResult<T>> {
  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    return {
      ok: false,
      status: 0,
      fallbackKey: 'errors.network.offline',
    };
  }

  const performRequest = async (authToken: string | null): Promise<Response> => {
    const multipart = isFormDataBody(options.body);
    const headers: Record<string, string> = {
      'Accept-Language': lang,
      'X-Device-Id': getOrCreatePartnerDeviceId(),
    };
    if (!multipart && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const requestBody = multipart
      ? cloneMultipartBody(options.body as FormData)
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined;

    return fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method,
      credentials: 'include',
      headers,
      body: requestBody,
    });
  };

  try {
    const initialToken = await resolveOutboundToken(
      options.token,
      lang,
      Boolean(options.skipAuthRetry),
    );
    let response = await performRequest(initialToken);
    reportConnectivityOnline();

    if (response.status === 401 && !options.skipAuthRetry && initialToken) {
      const refreshed = await tryRefreshPartnerSession(lang, initialToken);
      if (refreshed.outcome === 'refreshed') {
        response = await performRequest(refreshed.accessToken);
      } else if (refreshed.outcome === 'unauthorized') {
        handleTerminalPartnerUnauthorized();
      } else {
        return {
          ok: false,
          status: 503,
          fallbackKey: 'errors.network.timeout',
        };
      }
    }

    const contentType = response.headers.get('content-type') ?? '';
    let envelope: Partial<ApiResponseEnvelope<T>> | null = null;
    if (contentType.includes('application/json')) {
      try {
        envelope = (await response.json()) as Partial<ApiResponseEnvelope<T>>;
      } catch {
        envelope = null;
      }
    }

    if (!response.ok || envelope?.success === false) {
      return {
        ok: false,
        status: response.status,
        code: envelope?.code ?? undefined,
        message: envelope?.message ?? undefined,
        fallbackKey: mapHttpFallbackKey(response.status),
      };
    }

    return {
      ok: true,
      status: response.status,
      data: envelope?.data,
      code: envelope?.code,
      message: envelope?.message,
    };
  } catch {
    reportConnectivityOffline();
    return {
      ok: false,
      status: 0,
      fallbackKey: 'errors.network.offline',
    };
  }
}
