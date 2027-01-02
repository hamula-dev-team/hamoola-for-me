import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';
import {
  getActivePartnerToken,
  handlePartnerSecurityBlock,
  handleTerminalPartnerUnauthorized,
  isAccessTokenExpiringSoon,
  tryRefreshPartnerSession,
} from '../session/sessionManager.ts';
import {
  getOrCreatePartnerDeviceId,
  getPartnerDeviceHeaders,
} from './deviceMetadata.ts';

export { getOrCreatePartnerDeviceId, getPartnerDeviceHeaders };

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

export interface PartnerIdentityRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  language: string;
  token?: string | null;
  body?: unknown;
  skipAuthRetry?: boolean;
  keepalive?: boolean;
}

let authBridge: ApiAuthBridge | null = null;

/** Registers an optional in-memory Bearer token and single-flight refresh provider. */
export function configurePartnerAuthBridge(bridge: ApiAuthBridge | null): void {
  authBridge = bridge;
}

function resolveLanguageHeader(explicitLanguage?: string): string {
  if (explicitLanguage) {
    return explicitLanguage.toLowerCase().startsWith('en') ? 'en' : 'ar';
  }
  if (typeof document !== 'undefined') {
    const lang = document.documentElement.lang?.toLowerCase();
    return lang === 'en' ? 'en' : 'ar';
  }
  return 'ar';
}

function resolveApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  return `${getApiBaseUrl()}${url}`;
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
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
  if (!isMultipart) headers.set('Content-Type', 'application/json');
  headers.set('Accept-Language', resolveLanguageHeader());
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  } else {
    for (const [key, value] of Object.entries(buildDevHeaders(actor))) {
      headers.set(key, value);
    }
  }
  if (initHeaders) {
    new Headers(initHeaders).forEach((value, key) => headers.set(key, value));
  }
  return headers;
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

function mapErrorKind(status: number): PartnerApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  return 'serverError';
}

function handleAuthSecurityMachineCode(status: number, code?: string | null): void {
  if (!code) return;
  if (status === 401 && code === 'SESSION_REVOKED') {
    handleTerminalPartnerUnauthorized('SESSION_REVOKED');
    return;
  }
  if (status === 403) {
    if (code === 'DEVICE_UNTRUSTED') {
      handleTerminalPartnerUnauthorized('DEVICE_UNTRUSTED');
      return;
    }
    if (code === 'ACCOUNT_LOCKED') {
      handlePartnerSecurityBlock('locked');
      return;
    }
    if (code === 'PORTAL_SUSPENDED') {
      handlePartnerSecurityBlock('suspended');
    }
  }
}

async function resolveOutboundToken(
  explicitToken: string | null | undefined,
  language: string,
  skipAuthRetry: boolean,
): Promise<string | null> {
  const token =
    normalizeToken(explicitToken) ??
    normalizeToken(authBridge?.getAccessToken()) ??
    normalizeToken(getActivePartnerToken());

  if (!token || skipAuthRetry) {
    return token;
  }

  if (isAccessTokenExpiringSoon(token)) {
    const refreshed = await tryRefreshPartnerSession(language, token);
    if (refreshed.outcome === 'refreshed') {
      return refreshed.accessToken;
    }
  }

  return (
    normalizeToken(authBridge?.getAccessToken()) ??
    normalizeToken(getActivePartnerToken()) ??
    token
  );
}

interface UnifiedFetchOptions {
  url: string;
  method: string;
  language: string;
  headers?: HeadersInit;
  rawBody?: BodyInit | null;
  jsonBody?: unknown;
  signal?: AbortSignal | null;
  keepalive?: boolean;
  explicitToken?: string | null;
  skipAuthRetry?: boolean;
  actor?: PartnerActorHeadersContext;
}

interface UnifiedFetchResponse<T> {
  ok: boolean;
  status: number;
  isNetworkError: boolean;
  isNonJsonError: boolean;
  envelope: ApiEnvelope<T> | null;
  rawJson: unknown;
  code?: string;
  message?: string;
}

async function parseJsonSafe<T>(
  response: Response,
): Promise<{ isJson: boolean; rawJson: unknown; envelope: ApiEnvelope<T> | null }> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return { isJson: false, rawJson: null, envelope: null };
  }
  try {
    const rawJson = (await response.json()) as unknown;
    const envelope =
      typeof rawJson === 'object' && rawJson !== null
        ? (rawJson as ApiEnvelope<T>)
        : null;
    return { isJson: true, rawJson, envelope };
  } catch {
    return { isJson: false, rawJson: null, envelope: null };
  }
}

/**
 * Single-Flight unified HTTP transport core for PartnerWeb.
 * Handles proactive token refresh, navigator.locks refresh deduplication,
 * reactive 401 retry, Rule 19 machine-code interception, device metadata headers,
 * and connectivity state tracking.
 */
async function executeUnifiedPartnerRequest<T>(
  opts: UnifiedFetchOptions,
): Promise<UnifiedFetchResponse<T>> {
  const lang = resolveLanguageHeader(opts.language);
  const targetUrl = resolveApiUrl(opts.url);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    return {
      ok: false,
      status: 0,
      isNetworkError: true,
      isNonJsonError: false,
      envelope: null,
      rawJson: null,
    };
  }

  const isMultipart = isFormDataBody(opts.rawBody) || isFormDataBody(opts.jsonBody);
  const originalFormData = isFormDataBody(opts.rawBody)
    ? opts.rawBody
    : isFormDataBody(opts.jsonBody)
      ? opts.jsonBody
      : null;

  const performFetch = async (accessToken: string | null): Promise<Response> => {
    const headers = new Headers();
    headers.set('Accept-Language', lang);

    const deviceHeaders = getPartnerDeviceHeaders();
    headers.set('X-Client-Platform', deviceHeaders['X-Client-Platform']);
    headers.set('X-Device-Id', deviceHeaders['X-Device-Id']);
    headers.set('X-Device-Name', deviceHeaders['X-Device-Name']);
    headers.set('X-Device-Model', deviceHeaders['X-Device-Model']);
    headers.set('X-Device-Os', deviceHeaders['X-Device-Os']);

    if (!isMultipart && (opts.rawBody !== undefined || opts.jsonBody !== undefined)) {
      headers.set('Content-Type', 'application/json');
    }

    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    } else if (opts.actor) {
      for (const [key, value] of Object.entries(buildDevHeaders(opts.actor))) {
        headers.set(key, value);
      }
    }

    if (opts.headers) {
      new Headers(opts.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    const bodyToSend: BodyInit | undefined = originalFormData
      ? cloneFormData(originalFormData)
      : opts.rawBody !== undefined
        ? (opts.rawBody ?? undefined)
        : opts.jsonBody !== undefined
          ? JSON.stringify(opts.jsonBody)
          : undefined;

    return fetch(targetUrl, {
      method: opts.method,
      credentials: 'include',
      headers,
      body: bodyToSend,
      signal: opts.signal ?? undefined,
      keepalive: opts.keepalive,
    });
  };

  try {
    const skipAuthRetry = Boolean(opts.skipAuthRetry);
    const initialToken = await resolveOutboundToken(
      opts.explicitToken,
      lang,
      skipAuthRetry,
    );

    let response = await performFetch(initialToken);
    reportConnectivityOnline();

    let parsed = await parseJsonSafe<T>(response);
    let serverCode = parsed.envelope?.code ? String(parsed.envelope.code) : undefined;

    if (response.status === 401 && !skipAuthRetry) {
      if (serverCode === 'SESSION_REVOKED') {
        handleTerminalPartnerUnauthorized('SESSION_REVOKED');
        return {
          ok: false,
          status: 401,
          isNetworkError: false,
          isNonJsonError: !parsed.isJson,
          envelope: parsed.envelope,
          rawJson: parsed.rawJson,
          code: serverCode,
          message: parsed.envelope?.message ?? undefined,
        };
      }

      if (initialToken || authBridge?.refreshSession) {
        const refreshed = await tryRefreshPartnerSession(lang, initialToken);
        if (refreshed.outcome === 'refreshed') {
          response = await performFetch(refreshed.accessToken);
          parsed = await parseJsonSafe<T>(response);
          serverCode = parsed.envelope?.code ? String(parsed.envelope.code) : undefined;
        } else if (refreshed.outcome === 'unauthorized') {
          handleTerminalPartnerUnauthorized('TOKEN_EXPIRED');
        } else {
          // Never drop session on network_error / 5xx
          return {
            ok: false,
            status: 503,
            isNetworkError: true,
            isNonJsonError: false,
            envelope: null,
            rawJson: null,
          };
        }
      }
    }

    if (response.status === 401 && !skipAuthRetry) {
      handleTerminalPartnerUnauthorized(
        serverCode === 'SESSION_REVOKED' ? 'SESSION_REVOKED' : 'TOKEN_EXPIRED',
      );
    } else if (response.status === 403 && !skipAuthRetry) {
      handleAuthSecurityMachineCode(403, serverCode);
    }

    const ok = response.ok && parsed.envelope?.success !== false;
    return {
      ok,
      status: response.status,
      isNetworkError: false,
      isNonJsonError: !parsed.isJson,
      envelope: parsed.envelope,
      rawJson: parsed.rawJson,
      code: serverCode,
      message: parsed.envelope?.message ?? undefined,
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    reportConnectivityOffline();
    return {
      ok: false,
      status: 0,
      isNetworkError: true,
      isNonJsonError: false,
      envelope: null,
      rawJson: null,
    };
  }
}

async function requestPartnerIdentityApi<T>(
  path: string,
  options: PartnerIdentityRequestOptions,
): Promise<PartnerApiResult<T>> {
  const result = await executeUnifiedPartnerRequest<T>({
    url: path,
    method: options.method,
    language: options.language,
    explicitToken: options.token,
    jsonBody: options.body,
    skipAuthRetry: options.skipAuthRetry,
    keepalive: options.keepalive,
  });

  if (result.isNetworkError) {
    return {
      ok: false,
      status: result.status,
      fallbackKey:
        result.status === 503 ? 'errors.network.timeout' : 'errors.network.offline',
    };
  }

  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      code: result.code,
      message: result.message,
      meta: result.envelope?.meta,
      fallbackKey: mapHttpFallbackKey(result.status),
    };
  }

  return {
    ok: true,
    status: result.status,
    data: result.envelope?.data,
    code: result.code,
    message: result.message,
  };
}

async function executePartnerFetch<T>(
  url: string,
  init: RequestInit,
  actor?: PartnerActorHeadersContext,
): Promise<ApiEnvelope<T> | T> {
  const result = await executeUnifiedPartnerRequest<T>({
    url,
    method: init.method ?? 'GET',
    language: resolveLanguageHeader(),
    headers: init.headers,
    rawBody: init.body,
    signal: init.signal,
    keepalive: init.keepalive,
    actor,
  });

  if (result.isNetworkError || result.isNonJsonError) {
    throw new PartnerApiError('apiUnavailable');
  }

  if (!result.ok) {
    throw new PartnerApiError(
      mapErrorKind(result.status),
      result.message,
      result.code,
    );
  }

  return (result.envelope ?? result.rawJson) as ApiEnvelope<T> | T;
}

/**
 * Isolated JSON/Multipart request transport for PartnerWeb APIs.
 * Sends credentials for HttpOnly refresh cookies, prefers Bearer auth over DEV headers,
 * and replays once after a Single-Flight refresh on HTTP 401.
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

export function requestPartnerApi<T>(
  path: string,
  options: PartnerIdentityRequestOptions,
): Promise<PartnerApiResult<T>>;
export function requestPartnerApi<T>(
  url: string,
  init?: RequestInit,
  actor?: PartnerActorHeadersContext,
): Promise<T>;
export function requestPartnerApi<T>(
  urlOrPath: string,
  initOrOptions?: RequestInit | PartnerIdentityRequestOptions,
  actor?: PartnerActorHeadersContext,
): Promise<PartnerApiResult<T> | T> {
  if (initOrOptions && 'language' in initOrOptions) {
    return requestPartnerIdentityApi<T>(urlOrPath, initOrOptions);
  }
  return requestPartnerMarketplaceApi<T>(
    urlOrPath,
    initOrOptions as RequestInit | undefined,
    actor,
  );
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
