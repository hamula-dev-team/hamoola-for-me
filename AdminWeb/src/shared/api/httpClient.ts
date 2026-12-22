import {
  getActiveAdminToken,
  isAccessTokenExpiringSoon,
  tryRefreshAdminSession,
} from '../auth/sessionManager.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';

export interface ApiResponseEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
}

export interface AdminApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  code?: string;
  message?: string;
  fallbackKey?: string;
}

export class AdminSseUnauthorizedError extends Error {
  constructor() {
    super('SSE HTTP 401');
    this.name = 'AdminSseUnauthorizedError';
  }
}

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

/**
 * Clones a FormData payload prior to retry so 401 token refresh replays
 * never submit a previously consumed multipart stream.
 */
export function cloneMultipartBody(formData: FormData): FormData {
  const cloned = new FormData();
  formData.forEach((value, key) => {
    cloned.append(key, value);
  });
  return cloned;
}

async function resolveOutboundToken(
  explicitToken: string | null | undefined,
  language: string,
  skipAuthRetry: boolean,
): Promise<string | null> {
  const token = explicitToken ?? getActiveAdminToken();
  if (!token || skipAuthRetry) {
    return token ?? null;
  }

  if (isAccessTokenExpiringSoon(token)) {
    const refreshed = await tryRefreshAdminSession(language, token);
    if (refreshed.outcome === 'refreshed') {
      return refreshed.accessToken;
    }
  }

  return getActiveAdminToken() ?? token;
}

export async function requestAdminApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    language: string;
    token?: string | null;
    body?: unknown;
    skipAuthRetry?: boolean;
  },
): Promise<AdminApiResult<T>> {
  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline(true);
    return { ok: false, status: 0, fallbackKey: 'common:errors.network.offline' };
  }

  const skipAuthRetry =
    Boolean(options.skipAuthRetry) ||
    path.startsWith('/api/v1/staff/auth/login') ||
    path.startsWith('/api/v1/staff/auth/refresh') ||
    path.startsWith('/api/v1/staff/auth/logout');

  const performFetch = async (bearerToken: string | null): Promise<AdminApiResult<T>> => {
    const headers: Record<string, string> = {
      'Accept-Language': lang,
      Accept: 'application/json',
    };

    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }

    const bodyIsFormData = isFormDataBody(options.body);
    let requestBody: BodyInit | undefined;
    if (bodyIsFormData) {
      requestBody = cloneMultipartBody(options.body as FormData);
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method,
        credentials: 'include',
        headers,
        body: requestBody,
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
        message: parsed?.message,
        fallbackKey: mapHttpFallbackKey(response.status),
      };
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reportConnectivityOffline(true);
        return { ok: false, status: 0, fallbackKey: 'common:errors.network.offline' };
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, status: 0, fallbackKey: 'common:errors.network.timeout' };
      }
      return { ok: false, status: 0, fallbackKey: 'common:errors.unknown' };
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  };

  const token = await resolveOutboundToken(options.token, lang, skipAuthRetry);
  const firstResult = await performFetch(token);

  if (firstResult.status === 401 && !skipAuthRetry && token) {
    const refresh = await tryRefreshAdminSession(lang, token);
    if (refresh.outcome === 'refreshed') {
      return performFetch(refresh.accessToken);
    }
    if (refresh.outcome === 'network_error') {
      return { ok: false, status: 0, fallbackKey: 'common:errors.network.offline' };
    }
  }

  return firstResult;
}

/**
 * Fires a best-effort keepalive POST (e.g., voluntary drawer queue lease release) without
 * blocking UI close/navigation if the session expired or the network is unavailable.
 */
export function sendAdminKeepalivePost(
  path: string,
  options: {
    language: string;
    token?: string | null;
    body?: unknown;
  },
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const bearer = options.token ?? getActiveAdminToken();
  const headers: Record<string, string> = {
    'Accept-Language': lang,
    Accept: 'application/json',
  };
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
    .then((res) => res.ok)
    .catch(() => false);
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

export async function fetchAdminBlobApi(
  path: string,
  options: {
    language: string;
    token: string;
  },
): Promise<Blob | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    return null;
  }

  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const fetchOnce = async (bearerToken: string): Promise<Response | null> => {
    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept-Language': lang,
          Authorization: `Bearer ${bearerToken}`,
        },
        signal: controller.signal,
      });
      reportConnectivityOnline();
      return response;
    } catch {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reportConnectivityOffline(true);
      }
      return null;
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  };

  const activeToken = (await resolveOutboundToken(options.token, lang, false)) ?? options.token;
  let response = await fetchOnce(activeToken);
  if (response?.status === 401) {
    const refresh = await tryRefreshAdminSession(lang, activeToken);
    if (refresh.outcome === 'refreshed') {
      response = await fetchOnce(refresh.accessToken);
    }
  }

  if (!response || !response.ok) {
    return null;
  }
  return await response.blob();
}

export interface AdminSseEventMessage {
  event: string;
  data: string;
}

export async function consumeAdminSseStream(
  path: string,
  options: {
    language: string;
    token: string;
    signal: AbortSignal;
    onEvent: (msg: AdminSseEventMessage) => void;
    onConnected?: () => void;
  },
): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    throw new Error('SSE offline');
  }

  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  let activeToken = (await resolveOutboundToken(options.token, lang, false)) ?? options.token;

  const openStream = (bearer: string) =>
    fetch(`${API_BASE_URL}${path}`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
        'Accept-Language': lang,
        Authorization: `Bearer ${bearer}`,
        'Cache-Control': 'no-cache',
      },
      signal: options.signal,
    });

  let response = await openStream(activeToken);
  if (response.status === 401) {
    const refresh = await tryRefreshAdminSession(lang, activeToken);
    if (refresh.outcome === 'refreshed') {
      activeToken = refresh.accessToken;
      response = await openStream(activeToken);
    } else if (refresh.outcome === 'unauthorized') {
      throw new AdminSseUnauthorizedError();
    }
  }

  if (response.status === 401) {
    throw new AdminSseUnauthorizedError();
  }

  if (!response.ok || !response.body) {
    throw new Error(`SSE HTTP ${response.status}`);
  }

  reportConnectivityOnline();
  options.onConnected?.();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (!options.signal.aborted) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const normalized = buffer.replace(/\r\n/g, '\n');
      const frames = normalized.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        if (!frame.trim()) continue;
        let eventName = 'message';
        const dataLines: string[] = [];

        for (const rawLine of frame.split('\n')) {
          if (rawLine.startsWith(':')) continue;
          if (rawLine.startsWith('event:')) {
            eventName = rawLine.slice(6).trim();
          } else if (rawLine.startsWith('data:')) {
            dataLines.push(rawLine.slice(5).trimStart());
          }
        }

        if (dataLines.length > 0 || eventName !== 'message') {
          options.onEvent({
            event: eventName,
            data: dataLines.join('\n'),
          });
        }
      }
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancel errors on already closed stream.
    }
  }
}
