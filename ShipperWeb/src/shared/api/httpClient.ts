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
  meta?: unknown;
}

export interface ShipperApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  meta?: unknown;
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

async function requestShipperIdentityApi<T>(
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
        meta: parsed?.meta,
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

// --- Shipper Loads & Catalogs typed transport (v2.0) ---

export type ShipperApiErrorKind =
  | 'apiUnavailable'
  | 'conflict'
  | 'draftUnavailable'
  | 'forbidden'
  | 'unauthorized'
  | 'notFound'
  | 'validation'
  | 'serverError';

export class ShipperApiError extends Error {
  readonly kind: ShipperApiErrorKind;
  readonly code?: string;
  readonly httpStatus?: number;

  constructor(
    kind: ShipperApiErrorKind,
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

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  code?: string | null;
  message?: string | null;
}

export interface RequestActorContext {
  actorUserId: string;
  ownerAccountId: string;
  profileType?:
    | 'Individual'
    | 'Commercial'
    | 'SHIPPER_INDIVIDUAL'
    | 'SHIPPER_BUSINESS';
}

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/$/, '') ?? '';

let authBridge: ApiAuthBridge | null = null;

/** Registers an optional in-memory Bearer token and single-flight refresh provider. */
export function configureShipperAuthBridge(bridge: ApiAuthBridge | null): void {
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

function normalizeAccountTypeHeader(
  profileType: NonNullable<RequestActorContext['profileType']>,
): 'SHIPPER_INDIVIDUAL' | 'SHIPPER_BUSINESS' {
  return profileType === 'Individual' || profileType === 'SHIPPER_INDIVIDUAL'
    ? 'SHIPPER_INDIVIDUAL'
    : 'SHIPPER_BUSINESS';
}

function buildDevHeaders(actor?: RequestActorContext): Record<string, string> {
  return import.meta.env.DEV && actor
    ? {
        'X-Dev-Actor-Id': actor.actorUserId,
        'X-Dev-Account-Id': actor.ownerAccountId,
        'X-Dev-Actor-Role': 'ShipperOwner',
        ...(actor.profileType
          ? {
              'X-Dev-Account-Type': normalizeAccountTypeHeader(
                actor.profileType,
              ),
            }
          : {}),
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
  actor?: RequestActorContext,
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

/**
 * Shared JSON/Multipart request transport for ShipperWeb APIs.
 * Sends credentials for HttpOnly refresh cookies, prefers Bearer auth over DEV headers,
 * and replays once after an auth-bridge refresh on HTTP 401 (cloning FormData bodies safely).
 */
async function requestShipperLoadsApi<T>(
  url: string,
  init: RequestInit = {},
  actor?: RequestActorContext,
): Promise<T> {
  const targetUrl = resolveApiUrl(url);
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData;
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
      throw new ShipperApiError('apiUnavailable');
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
    throw new ShipperApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new ShipperApiError('apiUnavailable');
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

    if (response.status === 401) throw new ShipperApiError('unauthorized', serverMsg, serverCode, response.status);
    if (response.status === 403) throw new ShipperApiError('forbidden', serverMsg, serverCode, response.status);
    if (response.status === 404) throw new ShipperApiError('notFound', serverMsg, serverCode, response.status);
    if (response.status === 408) throw new ShipperApiError('apiUnavailable', serverMsg, serverCode, response.status);
    if (response.status === 409) {
      if (serverCode === 'TransportRequests.Loads.DraftNotAvailable') {
        throw new ShipperApiError('draftUnavailable', serverMsg, serverCode, response.status);
      }
      throw new ShipperApiError('conflict', serverMsg, serverCode, response.status);
    }
    if (response.status === 400 || response.status === 422) {
      throw new ShipperApiError('validation', serverMsg, serverCode, response.status);
    }
    throw new ShipperApiError('serverError', serverMsg, serverCode, response.status);
  }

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

export async function fetchShipperBlob(
  url: string,
  actor?: RequestActorContext,
  signal?: AbortSignal,
): Promise<Blob> {
  const targetUrl = resolveApiUrl(url);

  const performFetch = async (accessToken: string | null): Promise<Response> => {
    const headers: Record<string, string> = {
      'Accept-Language': resolveLanguageHeader(),
      ...(accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : buildDevHeaders(actor)),
    };

    return await fetch(targetUrl, {
      method: 'GET',
      credentials: 'include',
      headers,
      signal,
    });
  };

  let response = await performFetch(normalizeToken(authBridge?.getAccessToken()));

  if (response.status === 401 && authBridge?.refreshSession) {
    const refreshedToken = normalizeToken(await authBridge.refreshSession());
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    }
  }

  if (!response.ok) {
    throw new ShipperApiError(
      response.status === 403 ? 'forbidden' : response.status === 404 ? 'notFound' : 'serverError',
    );
  }
  return await response.blob();
}

export interface ShipperIdentityRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  language: string;
  token?: string | null;
  body?: unknown;
  skipAuthRetry?: boolean;
}

export function requestShipperApi<T>(path: string, options: ShipperIdentityRequestOptions): Promise<ShipperApiResult<T>>;
export function requestShipperApi<T>(url: string, init?: RequestInit, actor?: RequestActorContext): Promise<T>;
export function requestShipperApi<T>(
  urlOrPath: string,
  initOrOptions?: RequestInit | ShipperIdentityRequestOptions,
  actor?: RequestActorContext,
): Promise<ShipperApiResult<T> | T> {
  if (initOrOptions && 'language' in initOrOptions) {
    return requestShipperIdentityApi<T>(urlOrPath, initOrOptions);
  }
  return requestShipperLoadsApi<T>(urlOrPath, initOrOptions as RequestInit | undefined, actor);
}
