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
  meta?: unknown;
}

export interface PartnerApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  meta?: unknown;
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

async function requestPartnerIdentityApi<T>(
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
        meta: envelope?.meta,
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

// --- Partner Marketplace & Bidding typed transport (v2.0) ---

export type PartnerApiErrorKind =
  | 'apiUnavailable'
  | 'conflict'
  | 'forbidden'
  | 'unauthorized'
  | 'notFound'
  | 'validation'
  | 'serverError';

export class PartnerApiError extends Error {
  readonly kind: PartnerApiErrorKind;
  readonly code?: string;
  readonly httpStatus?: number;

  constructor(
    kind: PartnerApiErrorKind,
    message?: string,
    code?: string,
    httpStatus?: number,
  ) {
    super(message ?? kind);
    this.kind = kind;
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface ApiAuthBridge {
  getAccessToken: () => string | null;
  refreshSession?: () => Promise<string | null>;
}

export interface PaginationMeta {
  totalCount: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  meta?: PaginationMeta | null;
  code?: string | null;
  message?: string | null;
}

export interface PartnerActorHeadersContext {
  actorUserId: string;
  partnerAccountId: string;
  accountType: 'TransportPartner' | 'TRANSPORT_PARTNER';
  actorRole: 'PartnerDispatcher';
}

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/$/, '') ?? '';

let authBridge: ApiAuthBridge | null = null;

/** Registers an optional in-memory Bearer token and single-flight refresh provider. */
export function configurePartnerAuthBridge(bridge: ApiAuthBridge | null): void {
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

function buildDevHeaders(
  actor?: PartnerActorHeadersContext,
): Record<string, string> {
  return import.meta.env.DEV && actor
    ? {
        'X-Dev-Actor-Id': actor.actorUserId,
        'X-Dev-Account-Id': actor.partnerAccountId,
        'X-Dev-Account-Type': 'TRANSPORT_PARTNER',
        'X-Dev-Actor-Role': actor.actorRole,
      }
    : {};
}

function cloneFormData(formData: FormData): FormData {
  const cloned = new FormData();
  formData.forEach((value, key) => {
    cloned.append(key, value);
  });
  return cloned;
}

function normalizeToken(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

function buildRequestHeaders(
  initHeaders: HeadersInit | undefined,
  isMultipart: boolean,
  accessToken: string | null,
  actor?: PartnerActorHeadersContext,
): Headers {
  const headers = new Headers();
  if (!isMultipart) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept-Language', resolveLanguageHeader());

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  } else {
    for (const [key, value] of Object.entries(buildDevHeaders(actor))) {
      headers.set(key, value);
    }
  }

  if (initHeaders) {
    new Headers(initHeaders).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

async function executePartnerFetch<T>(
  url: string,
  init: RequestInit,
  actor?: PartnerActorHeadersContext,
): Promise<ApiEnvelope<T> | T> {
  const targetUrl = resolveApiUrl(url);
  const isMultipart =
    typeof FormData !== 'undefined' && init.body instanceof FormData;
  const originalFormData = isMultipart ? (init.body as FormData) : null;

  const performFetch = async (accessToken: string | null): Promise<Response> => {
    try {
      return await fetch(targetUrl, {
        ...init,
        credentials: 'include',
        body: originalFormData ? cloneFormData(originalFormData) : init.body,
        headers: buildRequestHeaders(init.headers, isMultipart, accessToken, actor),
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        throw err;
      }
      throw new PartnerApiError('apiUnavailable');
    }
  };

  let response = await performFetch(normalizeToken(authBridge?.getAccessToken()));

  if (response.status === 401 && authBridge?.refreshSession) {
    const refreshedToken = normalizeToken(await authBridge.refreshSession());
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new PartnerApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new PartnerApiError('apiUnavailable');
  }

  if (!response.ok) {
    const serverCode =
      typeof body === 'object' && body && 'code' in body && body.code
        ? String(body.code)
        : undefined;
    const serverMsg =
      typeof body === 'object' && body && 'message' in body && body.message
        ? String(body.message)
        : undefined;

    if (response.status === 401) {
      throw new PartnerApiError('unauthorized', serverMsg, serverCode, response.status);
    }
    if (response.status === 403) {
      throw new PartnerApiError('forbidden', serverMsg, serverCode, response.status);
    }
    if (response.status === 404) {
      throw new PartnerApiError('notFound', serverMsg, serverCode, response.status);
    }
    if (response.status === 408) {
      throw new PartnerApiError('apiUnavailable', serverMsg, serverCode, response.status);
    }
    if (response.status === 409) {
      throw new PartnerApiError('conflict', serverMsg, serverCode, response.status);
    }
    if (response.status === 400 || response.status === 422) {
      throw new PartnerApiError('validation', serverMsg, serverCode, response.status);
    }
    throw new PartnerApiError('serverError', serverMsg, serverCode, response.status);
  }

  return body;
}

/**
 * Isolated JSON/Multipart request transport for PartnerWeb APIs.
 * Sends credentials for HttpOnly refresh cookies, prefers Bearer auth over DEV headers,
 * and replays once after an auth-bridge refresh on HTTP 401.
 */
async function requestPartnerMarketplaceApi<T>(
  url: string,
  init: RequestInit = {},
  actor?: PartnerActorHeadersContext,
): Promise<T> {
  const body = await executePartnerFetch<T>(url, init, actor);

  if (
    typeof body === 'object' &&
    body !== null &&
    'success' in body &&
    'data' in body
  ) {
    return (body as ApiEnvelope<T>).data as T;
  }

  return body as T;
}

/**
 * Paginated JSON request transport preserving ApiResponse<T>.meta alongside data.
 */
export async function requestPartnerPaginatedApi<T>(
  url: string,
  init: RequestInit = {},
  actor?: PartnerActorHeadersContext,
): Promise<{ data: T; meta: PaginationMeta | null }> {
  const body = await executePartnerFetch<T>(url, init, actor);

  if (
    typeof body === 'object' &&
    body !== null &&
    'success' in body &&
    'data' in body
  ) {
    const envelope = body as ApiEnvelope<T>;
    return {
      data: envelope.data as T,
      meta: envelope.meta ?? null,
    };
  }

  return { data: body as T, meta: null };
}

export interface PartnerIdentityRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  language: string;
  token?: string | null;
  body?: unknown;
  skipAuthRetry?: boolean;
}

export function requestPartnerApi<T>(path: string, options: PartnerIdentityRequestOptions): Promise<PartnerApiResult<T>>;
export function requestPartnerApi<T>(url: string, init?: RequestInit, actor?: PartnerActorHeadersContext): Promise<T>;
export function requestPartnerApi<T>(
  urlOrPath: string,
  initOrOptions?: RequestInit | PartnerIdentityRequestOptions,
  actor?: PartnerActorHeadersContext,
): Promise<PartnerApiResult<T> | T> {
  if (initOrOptions && 'language' in initOrOptions) {
    return requestPartnerIdentityApi<T>(urlOrPath, initOrOptions);
  }
  return requestPartnerMarketplaceApi<T>(urlOrPath, initOrOptions as RequestInit | undefined, actor);
}

/**
 * Fetches an authenticated binary attachment (CargoPhoto / SupportingDocument) as a Blob.
 * Sends credentials, prefers Bearer token, and retries once after 401 refresh.
 */
export async function fetchPartnerBlob(
  url: string,
  actor?: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<Blob> {
  const targetUrl = resolveApiUrl(url);
  const performFetch = async (accessToken: string | null): Promise<Response> => {
    try {
      return await fetch(targetUrl, {
        method: 'GET',
        credentials: 'include',
        signal,
        headers: buildRequestHeaders(undefined, false, accessToken, actor),
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      throw new PartnerApiError('apiUnavailable');
    }
  };

  let response = await performFetch(normalizeToken(authBridge?.getAccessToken()));
  if (response.status === 401 && authBridge?.refreshSession) {
    const refreshedToken = normalizeToken(await authBridge.refreshSession());
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    }
  }

  if (!response.ok) {
    if (response.status === 401) throw new PartnerApiError('unauthorized', undefined, undefined, 401);
    if (response.status === 403) throw new PartnerApiError('forbidden', undefined, undefined, 403);
    if (response.status === 404) throw new PartnerApiError('notFound', undefined, undefined, 404);
    throw new PartnerApiError('serverError', undefined, undefined, response.status);
  }

  return await response.blob();
}
