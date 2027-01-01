import {
  getActiveAdminToken,
  isAccessTokenExpiringSoon,
  notifyAccountLockedOrSuspended,
  notifyAdminPermissionSync,
  notifyTerminalAdminUnauthorized,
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

export class AdminSseForbiddenError extends Error {
  constructor() {
    super('SSE HTTP 403');
    this.name = 'AdminSseForbiddenError';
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

function parseRetryAfterMs(value: string | null): number {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds * 1000) : 5000;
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

function isAuthBypassPath(pathOrUrl: string): boolean {
  return (
    pathOrUrl.includes('/api/v1/staff/auth/login') ||
    pathOrUrl.includes('/api/v1/staff/auth/refresh') ||
    pathOrUrl.includes('/api/v1/staff/auth/logout')
  );
}

function handleAdminForbiddenCode(code?: string | null): void {
  if (code === 'ACCOUNT_LOCKED' || code === 'PORTAL_SUSPENDED') {
    notifyAccountLockedOrSuspended(code);
    return;
  }
  if (code === 'DEVICE_UNTRUSTED') {
    notifyTerminalAdminUnauthorized();
    return;
  }
  void notifyAdminPermissionSync();
}

async function resolveOutboundToken(
  explicitToken: string | null | undefined,
  language: string,
  skipAuthRetry: boolean,
): Promise<string | null> {
  const token =
    explicitToken !== undefined
      ? normalizeToken(explicitToken)
      : (normalizeToken(authBridge?.getAccessToken()) ?? getActiveAdminToken());

  if (!token || skipAuthRetry) {
    return token ?? null;
  }

  if (isAccessTokenExpiringSoon(token)) {
    if (authBridge?.refreshSession) {
      const refreshed = normalizeToken(await authBridge.refreshSession());
      if (refreshed) {
        return refreshed;
      }
    } else {
      const refreshed = await tryRefreshAdminSession(language, token);
      if (refreshed.outcome === 'refreshed') {
        return refreshed.accessToken;
      }
    }
  }

  return normalizeToken(authBridge?.getAccessToken()) ?? getActiveAdminToken() ?? token;
}

interface UnifiedTransportResponse<T> {
  ok: boolean;
  status: number;
  contentType: string;
  rawBody: unknown;
  envelope: Partial<ApiResponseEnvelope<T>> | null;
  networkError?: 'offline' | 'timeout' | 'abort' | 'unknown';
}

async function executeUnifiedHttpRequest<T>(
  url: string,
  options: {
    method: string;
    language: string;
    token?: string | null;
    body?: BodyInit | unknown;
    headers?: HeadersInit;
    skipAuthRetry?: boolean;
    keepalive?: boolean;
    signal?: AbortSignal;
    defaultJsonContentType?: boolean;
    timeoutMs?: number;
  },
): Promise<UnifiedTransportResponse<T>> {
  const targetUrl = resolveApiUrl(url);
  const lang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline(true);
    return {
      ok: false,
      status: 0,
      contentType: '',
      rawBody: null,
      envelope: null,
      networkError: 'offline',
    };
  }

  const skipAuthRetry = Boolean(options.skipAuthRetry) || isAuthBypassPath(url);
  const bodyIsFormData = isFormDataBody(options.body);
  const originalFormData = bodyIsFormData ? (options.body as FormData) : null;

  const performFetch = async (
    bearerToken: string | null,
  ): Promise<UnifiedTransportResponse<T>> => {
    const headers = new Headers();
    if (!bodyIsFormData && (options.defaultJsonContentType || options.body !== undefined)) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept-Language', lang);
    headers.set('Accept', 'application/json');
    if (bearerToken) {
      headers.set('Authorization', `Bearer ${bearerToken}`);
    }
    if (options.headers) {
      new Headers(options.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    let requestBody: BodyInit | undefined;
    if (originalFormData) {
      requestBody = cloneMultipartBody(originalFormData);
    } else if (
      typeof options.body === 'string' ||
      options.body instanceof Blob ||
      options.body instanceof ArrayBuffer ||
      options.body instanceof URLSearchParams
    ) {
      requestBody = options.body as BodyInit;
    } else if (options.body !== undefined) {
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
    const timeoutId = globalThis.setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 15000,
    );

    try {
      const response = await fetch(targetUrl, {
        method: options.method,
        credentials: 'include',
        keepalive: options.keepalive,
        headers,
        body: requestBody,
        signal: controller.signal,
      });

      reportConnectivityOnline();
      const contentType = response.headers.get('content-type') ?? '';
      let rawBody: unknown = null;
      try {
        rawBody = await response.json();
      } catch {
        rawBody = null;
      }

      const envelope =
        rawBody && typeof rawBody === 'object'
          ? (rawBody as Partial<ApiResponseEnvelope<T>>)
          : null;

      return {
        ok: response.ok,
        status: response.status,
        contentType,
        rawBody,
        envelope,
      };
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reportConnectivityOffline(true);
        return {
          ok: false,
          status: 0,
          contentType: '',
          rawBody: null,
          envelope: null,
          networkError: 'offline',
        };
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          ok: false,
          status: 0,
          contentType: '',
          rawBody: null,
          envelope: null,
          networkError: externalSignal?.aborted ? 'abort' : 'timeout',
        };
      }
      return {
        ok: false,
        status: 0,
        contentType: '',
        rawBody: null,
        envelope: null,
        networkError: 'unknown',
      };
    } finally {
      globalThis.clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };

  const usedToken = await resolveOutboundToken(options.token, lang, skipAuthRetry);
  let result = await performFetch(usedToken);

  if (result.status === 401 && !skipAuthRetry) {
    const serverCode = result.envelope?.code;
    if (serverCode === 'SESSION_REVOKED') {
      notifyTerminalAdminUnauthorized();
      return result;
    }

    if (authBridge?.refreshSession) {
      const nextToken = normalizeToken(await authBridge.refreshSession());
      if (nextToken) {
        result = await performFetch(nextToken);
        if (result.status === 401) {
          notifyTerminalAdminUnauthorized();
        }
      } else {
        notifyTerminalAdminUnauthorized();
      }
    } else if (usedToken) {
      const refresh = await tryRefreshAdminSession(lang, usedToken);
      if (refresh.outcome === 'refreshed') {
        result = await performFetch(refresh.accessToken);
        if (result.status === 401) {
          notifyTerminalAdminUnauthorized();
        }
      } else if (refresh.outcome === 'network_error') {
        return {
          ok: false,
          status: 0,
          contentType: '',
          rawBody: null,
          envelope: null,
          networkError: 'offline',
        };
      }
    } else {
      notifyTerminalAdminUnauthorized();
    }
  }

  if (result.status === 403 && !skipAuthRetry) {
    handleAdminForbiddenCode(result.envelope?.code);
  }

  return result;
}

export async function requestAdminApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    language: string;
    token?: string | null;
    body?: unknown;
    skipAuthRetry?: boolean;
    keepalive?: boolean;
    signal?: AbortSignal;
  },
): Promise<AdminApiResult<T>> {
  const res = await executeUnifiedHttpRequest<T>(path, options);

  if (res.networkError) {
    return {
      ok: false,
      status: 0,
      fallbackKey:
        res.networkError === 'offline'
          ? 'common:errors.network.offline'
          : res.networkError === 'timeout' || res.networkError === 'abort'
            ? 'common:errors.network.timeout'
            : 'common:errors.unknown',
    };
  }

  if (res.ok && res.envelope?.success && res.envelope.data !== undefined) {
    return {
      ok: true,
      status: res.status,
      data: res.envelope.data,
      code: res.envelope.code,
      message: res.envelope.message,
    };
  }

  return {
    ok: false,
    status: res.status,
    code: res.envelope?.code,
    message: res.envelope?.message,
    fallbackKey: mapHttpFallbackKey(res.status),
  };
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
    let serverCode: string | undefined;
    try {
      const errBody = (await response.clone().json()) as { code?: string };
      serverCode = errBody?.code;
    } catch {
      serverCode = undefined;
    }

    if (serverCode === 'SESSION_REVOKED') {
      notifyTerminalAdminUnauthorized();
      throw new AdminSseUnauthorizedError();
    }

    const refresh = await tryRefreshAdminSession(lang, activeToken);
    if (refresh.outcome === 'refreshed') {
      activeToken = refresh.accessToken;
      response = await openStream(activeToken);
    } else if (refresh.outcome === 'unauthorized') {
      throw new AdminSseUnauthorizedError();
    }
  }

  if (response.status === 401) {
    notifyTerminalAdminUnauthorized();
    throw new AdminSseUnauthorizedError();
  }

  if (response.status === 429) {
    throw new AdminSseRateLimitedError(parseRetryAfterMs(response.headers.get('Retry-After')));
  }

  if (response.status === 403) {
    let serverCode: string | undefined;
    try {
      const errBody = (await response.clone().json()) as { code?: string };
      serverCode = errBody?.code;
    } catch {
      serverCode = undefined;
    }
    handleAdminForbiddenCode(serverCode);
    throw new AdminSseForbiddenError();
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
  meta?: PaginationMeta | null;
  code?: string | null;
  message?: string | null;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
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

function normalizeToken(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Shared JSON/Multipart request transport for all AdminWeb API modules.
 * Routes through the unified transport core (`executeUnifiedHttpRequest`),
 * sending credentials for HttpOnly refresh cookies, proactive/reactive refresh,
 * and machine-readable 401/403 enforcement.
 */
export async function requestApiJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await executeUnifiedHttpRequest<T>(url, {
    method: init.method ?? 'GET',
    language: resolveLanguageHeader(),
    body: init.body,
    headers: init.headers,
    keepalive: init.keepalive,
    signal: init.signal ?? undefined,
    defaultJsonContentType: true,
  });

  if (res.networkError === 'abort') {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }
  if (res.networkError) {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!res.contentType.includes('application/json') || res.rawBody === null) {
    throw new CatalogApiError('apiUnavailable');
  }

  const body = res.rawBody as ApiEnvelope<T> | T;

  if (!res.ok) {
    const serverMsg =
      typeof body === 'object' && body && 'message' in body && body.message
        ? body.message
        : undefined;
    if (res.status === 401) throw new CatalogApiError('unauthorized', serverMsg);
    if (res.status === 403) throw new CatalogApiError('forbidden', serverMsg);
    if (res.status === 409) throw new CatalogApiError('conflict', serverMsg);
    if (res.status === 400 || res.status === 422) {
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

/** Executes an authenticated JSON request while preserving pagination metadata. */
export async function requestApiEnvelope<T>(
  url: string,
  init: RequestInit = {},
): Promise<{ data: T; meta: PaginationMeta | null }> {
  const res = await executeUnifiedHttpRequest<ApiEnvelope<T> | T>(url, {
    method: init.method ?? 'GET',
    language: resolveLanguageHeader(),
    body: init.body,
    headers: init.headers,
    keepalive: init.keepalive,
    signal: init.signal ?? undefined,
    defaultJsonContentType: true,
  });

  if (res.networkError === 'abort') {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }
  if (res.networkError || !res.contentType.includes('application/json') || res.rawBody === null) {
    throw new CatalogApiError('apiUnavailable');
  }

  const body = res.rawBody as ApiEnvelope<T> | T;
  if (!res.ok) {
    const message =
      typeof body === 'object' && body && 'message' in body && body.message
        ? body.message
        : undefined;
    if (res.status === 401) throw new CatalogApiError('unauthorized', message);
    if (res.status === 403) throw new CatalogApiError('forbidden', message);
    if (res.status === 409) throw new CatalogApiError('conflict', message);
    if (res.status === 400 || res.status === 422) throw new CatalogApiError('validation', message);
    throw new CatalogApiError('serverError', message);
  }

  if (typeof body === 'object' && body !== null && 'data' in body && body.data !== undefined) {
    return { data: body.data as T, meta: body.meta ?? null };
  }
  return { data: body as T, meta: null };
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
