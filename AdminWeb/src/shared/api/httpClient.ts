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

export class AdminSseRateLimitedError extends Error {
  readonly retryAfterMs: number;

  constructor(retryAfterMs: number) {
    super(`SSE HTTP 429 (retry after ${retryAfterMs}ms)`);
    this.name = 'AdminSseRateLimitedError';
    this.retryAfterMs = retryAfterMs;
  }
}

function parseRetryAfterMs(headerValue: string | null): number {
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.ceil(seconds * 1000);
  }
  return 5000;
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
    signal?: AbortSignal;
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
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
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
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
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
    signal?: AbortSignal;
  },
): Promise<Blob | null> {
  if (options.signal?.aborted) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    return null;
  }

  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const fetchOnce = async (bearerToken: string): Promise<Response | null> => {
    if (options.signal?.aborted) {
      return null;
    }
    const controller = new AbortController();
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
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
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };

  const activeToken = (await resolveOutboundToken(options.token, lang, false)) ?? options.token;
  let response = await fetchOnce(activeToken);
  if (response?.status === 401 && !options.signal?.aborted) {
    const refresh = await tryRefreshAdminSession(lang, activeToken);
    if (refresh.outcome === 'refreshed' && !options.signal?.aborted) {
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

  if (response.status === 429) {
    throw new AdminSseRateLimitedError(
      parseRetryAfterMs(response.headers.get('Retry-After')),
    );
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
    // Non-blocking cancel ensures aborted/stalled dev-proxy streams never deadlock caller locks.
    void reader.cancel().catch(() => {
      // Ignore cancel errors on already closed stream.
    });
  }
}

// --- Catalog, Operations, Finance & Governance typed transport (v2.0) ---

export type CatalogApiErrorKind =
  | 'apiUnavailable'
  | 'conflict'
  | 'forbidden'
  | 'unauthorized'
  | 'validation'
  | 'serverError'
  | 'network';

export class CatalogApiError extends Error {
  readonly kind: CatalogApiErrorKind;

  constructor(kind: CatalogApiErrorKind, message?: string) {
    super(message ?? kind);
    this.kind = kind;
  }
}

export { CatalogApiError as ApiClientError };

export interface ApiAuthBridge {
  getAccessToken: () => string | null;
  refreshSession?: () => Promise<string | null>;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  code?: string | null;
  message?: string | null;
}

let authBridge: ApiAuthBridge | null = null;

/** Registers an optional in-memory Bearer token and single-flight refresh provider. */
export function configureAdminAuthBridge(bridge: ApiAuthBridge | null): void {
  authBridge = bridge;
}

function resolveLanguageHeader(): string {
  const lang = document.documentElement.lang?.toLowerCase();
  return lang === 'en' ? 'en' : 'ar';
}

function resolveApiUrl(url: string): string {
  if (!API_BASE_URL || /^https?:\/\//i.test(url)) {
    return url;
  }
  return `${API_BASE_URL}${url}`;
}

function cloneFormData(formData: FormData): FormData {
  const cloned = new FormData();
  formData.forEach((value, key) => {
    cloned.append(key, value);
  });
  return cloned;
}

function buildRequestHeaders(
  initHeaders: HeadersInit | undefined,
  isMultipart: boolean,
  accessToken: string | null,
): Headers {
  const headers = new Headers();
  if (!isMultipart) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept-Language', resolveLanguageHeader());

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (initHeaders) {
    new Headers(initHeaders).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

function normalizeToken(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

const DEFAULT_JSON_TIMEOUT_MS = 30_000;

async function fetchJsonWithTimeout(
  targetUrl: string,
  init: RequestInit,
  body: BodyInit | null | undefined,
  headers: Headers,
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_JSON_TIMEOUT_MS);

  try {
    return await fetch(targetUrl, {
      ...init,
      credentials: 'include',
      body,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new CatalogApiError('apiUnavailable');
    }
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    throw new CatalogApiError('apiUnavailable');
  } finally {
    globalThis.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Shared JSON/Multipart request transport for all AdminWeb API modules.
 * Sends credentials for HttpOnly refresh cookies, prefers Bearer auth over DEV headers,
 * and replays once after an auth-bridge refresh on HTTP 401.
 */
export async function requestApiJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const targetUrl = resolveApiUrl(url);
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const originalFormData = isMultipart ? (init.body as FormData) : null;

  const performFetch = (accessToken: string | null): Promise<Response> =>
    fetchJsonWithTimeout(
      targetUrl,
      init,
      originalFormData ? cloneFormData(originalFormData) : init.body,
      buildRequestHeaders(init.headers, isMultipart, accessToken),
    );

  let response = await performFetch(normalizeToken(authBridge?.getAccessToken()));

  if (response.status === 401 && authBridge?.refreshSession) {
    const refreshedToken = normalizeToken(await authBridge.refreshSession());
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    const serverMsg =
      typeof body === 'object' && body && 'message' in body && body.message
        ? body.message
        : undefined;
    if (response.status === 401) throw new CatalogApiError('unauthorized', serverMsg);
    if (response.status === 403) throw new CatalogApiError('forbidden', serverMsg);
    if (response.status === 409) throw new CatalogApiError('conflict', serverMsg);
    if (response.status === 400 || response.status === 422) {
      throw new CatalogApiError('validation', serverMsg);
    }
    throw new CatalogApiError('serverError', serverMsg);
  }

  if (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    body.data !== undefined
  ) {
    return body.data;
  }
  return body as T;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface PagedApiEnvelope<T> {
  success?: boolean;
  code?: string;
  message?: string;
  data?: T;
  meta?: PaginationMeta | null;
}

/** Executes an authenticated JSON request preserving both `data` and `meta` pagination info. */
export async function requestApiEnvelope<T>(
  url: string,
  init: RequestInit = {},
): Promise<{ data: T; meta: PaginationMeta | null }> {
  const targetUrl = resolveApiUrl(url);
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const originalFormData = isMultipart ? (init.body as FormData) : null;

  const performFetch = (accessToken: string | null): Promise<Response> =>
    fetchJsonWithTimeout(
      targetUrl,
      init,
      originalFormData ? cloneFormData(originalFormData) : init.body,
      buildRequestHeaders(init.headers, isMultipart, accessToken),
    );

  let response = await performFetch(normalizeToken(authBridge?.getAccessToken()));

  if (response.status === 401 && authBridge?.refreshSession) {
    const refreshedToken = normalizeToken(await authBridge.refreshSession());
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: PagedApiEnvelope<T>;
  try {
    body = (await response.json()) as PagedApiEnvelope<T>;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    const serverMsg = body?.message ?? undefined;
    if (response.status === 401) throw new CatalogApiError('unauthorized', serverMsg);
    if (response.status === 403) throw new CatalogApiError('forbidden', serverMsg);
    if (response.status === 409) throw new CatalogApiError('conflict', serverMsg);
    if (response.status === 400 || response.status === 422) {
      throw new CatalogApiError('validation', serverMsg);
    }
    throw new CatalogApiError('serverError', serverMsg);
  }

  return {
    data: (body.data !== undefined ? body.data : (body as unknown as T)),
    meta: body.meta ?? null,
  };
}

/** Creates a base-path-scoped request helper for a feature API module. */
export function createApiClient(basePath: string) {
  return function requestScopedJson<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    return requestApiJson<T>(`${basePath}${path}`, init);
  };
}

/** Translates structured API errors to unified common localization keys. */
export function mapApiErrorMessage(
  err: unknown,
  t: (key: string) => string,
): string {
  if (err instanceof CatalogApiError) {
    if (err.kind === 'apiUnavailable') return t('common:errors.network.apiUnavailable');
    if (err.kind === 'conflict') return t('common:errors.http.conflict');
    if (err.kind === 'forbidden') return t('common:errors.http.forbidden');
    if (err.kind === 'unauthorized') return t('common:errors.http.unauthorized');
    if (err.kind === 'validation' && err.message) return err.message;
    return t('common:errors.http.serverError');
  }
  return t('common:errors.unknown');
}
