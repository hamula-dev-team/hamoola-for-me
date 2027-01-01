import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';
import {
  getOrCreateShipperDeviceId,
  getShipperDeviceMetadataHeaders,
} from '../session/deviceMetadata.ts';
import {
  getActiveShipperToken,
  handleShipperAuthMachineCode,
  isAccessTokenExpiringSoon,
  tryRefreshShipperSession,
} from '../session/sessionManager.ts';

export { getOrCreateShipperDeviceId };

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

export interface ShipperIdentityRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  language: string;
  token?: string | null;
  body?: unknown;
  skipAuthRetry?: boolean;
  keepalive?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

let authBridge: ApiAuthBridge | null = null;

/** Registers an optional in-memory Bearer token and single-flight refresh provider. */
export function configureShipperAuthBridge(bridge: ApiAuthBridge | null): void {
  authBridge = bridge;
}

function normalizeLanguage(language?: string): 'en' | 'ar' {
  if (language) {
    return language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  }
  if (typeof document !== 'undefined') {
    const docLang = document.documentElement.lang?.toLowerCase();
    return docLang === 'en' ? 'en' : 'ar';
  }
  return 'ar';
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

function resolveApiUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath;
  }
  const baseUrl = getApiBaseUrl();
  return baseUrl ? `${baseUrl}${urlOrPath}` : urlOrPath;
}

function normalizeToken(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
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

function shouldAttachDeviceHeaders(urlOrPath: string): boolean {
  return (
    urlOrPath.startsWith('/api/v1/identity/auth') ||
    urlOrPath.startsWith('/api/v1/identity/devices')
  );
}

function isAuthFlowBypassRetry(urlOrPath: string): boolean {
  return (
    urlOrPath.startsWith('/api/v1/identity/auth/login') ||
    urlOrPath.startsWith('/api/v1/identity/auth/refresh') ||
    urlOrPath.startsWith('/api/v1/identity/auth/logout') ||
    urlOrPath.startsWith('/api/v1/identity/auth/register') ||
    urlOrPath.startsWith('/api/v1/identity/auth/resend-otp') ||
    urlOrPath.startsWith('/api/v1/identity/auth/verify-otp') ||
    urlOrPath.startsWith('/api/v1/identity/auth/set-password') ||
    urlOrPath.startsWith('/api/v1/identity/auth/verify-device-otp') ||
    urlOrPath.startsWith('/api/v1/identity/auth/forgot-password')
  );
}

function composeAbortSignal(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void; wasTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const timerId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : undefined;

  const onCallerAbort = () => {
    controller.abort();
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    wasTimeout: () => timedOut,
    cleanup: () => {
      if (timerId !== undefined && typeof window !== 'undefined') {
        window.clearTimeout(timerId);
      }
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }
    },
  };
}

async function resolveProactiveToken(
  explicitToken: string | null | undefined,
  language: string,
  skipAuthRetry: boolean,
): Promise<string | null> {
  const token = normalizeToken(
    explicitToken ?? authBridge?.getAccessToken() ?? getActiveShipperToken(),
  );
  if (!token || skipAuthRetry) {
    return token;
  }

  if (isAccessTokenExpiringSoon(token)) {
    if (authBridge?.refreshSession) {
      const refreshed = normalizeToken(await authBridge.refreshSession());
      if (refreshed) return refreshed;
    } else {
      const refreshed = await tryRefreshShipperSession(language, token);
      if (refreshed.outcome === 'refreshed') {
        return refreshed.accessToken;
      }
    }
  }

  return normalizeToken(authBridge?.getAccessToken() ?? getActiveShipperToken()) ?? token;
}

async function tryReactiveRefresh(
  language: string,
  expiredToken: string | null,
): Promise<{ refreshedToken: string | null; networkError: boolean }> {
  if (authBridge?.refreshSession) {
    const token = normalizeToken(await authBridge.refreshSession());
    return { refreshedToken: token, networkError: false };
  }
  const result = await tryRefreshShipperSession(language, expiredToken);
  if (result.outcome === 'refreshed') {
    return { refreshedToken: result.accessToken, networkError: false };
  }
  if (result.outcome === 'network_error') {
    return { refreshedToken: null, networkError: true };
  }
  return { refreshedToken: null, networkError: false };
}

interface UnifiedFetchConfig {
  urlOrPath: string;
  init: RequestInit;
  language: string;
  explicitToken?: string | null;
  actor?: RequestActorContext;
  skipAuthRetry?: boolean;
  attachDeviceHeaders?: boolean;
  timeoutMs: number;
}

type UnifiedFetchOutcome =
  | { kind: 'response'; response: Response; parsedJson: unknown | null; isJson: boolean }
  | { kind: 'network'; offline: boolean; timeout: boolean; aborted: boolean };

async function executeUnifiedFetch(config: UnifiedFetchConfig): Promise<UnifiedFetchOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reportConnectivityOffline();
    return { kind: 'network', offline: true, timeout: false, aborted: false };
  }

  const targetUrl = resolveApiUrl(config.urlOrPath);
  const isMultipart =
    typeof FormData !== 'undefined' && config.init.body instanceof FormData;
  const originalFormData = isMultipart ? (config.init.body as FormData) : null;

  const buildHeaders = (bearerToken: string | null): Headers => {
    const headers = new Headers();
    if (!isMultipart && config.init.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    } else if (!isMultipart && !config.attachDeviceHeaders) {
      // Preserve legacy Loads transport default Content-Type for JSON endpoints
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');
    headers.set('Accept-Language', config.language);

    if (config.attachDeviceHeaders) {
      for (const [k, v] of Object.entries(getShipperDeviceMetadataHeaders())) {
        headers.set(k, v);
      }
    }

    if (bearerToken) {
      headers.set('Authorization', `Bearer ${bearerToken}`);
    } else if (config.actor) {
      for (const [k, v] of Object.entries(buildDevHeaders(config.actor))) {
        headers.set(k, v);
      }
    }

    if (config.init.headers) {
      new Headers(config.init.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    return headers;
  };

  const sendAttempt = async (bearerToken: string | null): Promise<UnifiedFetchOutcome> => {
    const { signal, cleanup, wasTimeout } = composeAbortSignal(
      config.init.signal,
      config.timeoutMs,
    );
    try {
      const response = await fetch(targetUrl, {
        ...config.init,
        credentials: 'include',
        body: originalFormData ? cloneFormData(originalFormData) : config.init.body,
        headers: buildHeaders(bearerToken),
        signal,
      });

      reportConnectivityOnline();

      const contentType = response.headers.get('content-type') ?? '';
      const isJson = contentType.includes('application/json');
      let parsedJson: unknown | null = null;
      if (isJson || !response.ok) {
        try {
          parsedJson = await response.clone().json();
        } catch {
          parsedJson = null;
        }
      }

      return { kind: 'response', response, parsedJson, isJson };
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportConnectivityOffline();
        return { kind: 'network', offline: true, timeout: false, aborted: false };
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          kind: 'network',
          offline: false,
          timeout: wasTimeout(),
          aborted: !wasTimeout(),
        };
      }
      return { kind: 'network', offline: false, timeout: false, aborted: false };
    } finally {
      cleanup();
    }
  };

  const skipAuthRetry = Boolean(config.skipAuthRetry);
  const initialToken = await resolveProactiveToken(
    config.explicitToken,
    config.language,
    skipAuthRetry,
  );
  const first = await sendAttempt(initialToken);

  if (first.kind !== 'response') {
    return first;
  }

  const firstEnvelope =
    first.parsedJson && typeof first.parsedJson === 'object'
      ? (first.parsedJson as Partial<ApiResponseEnvelope<unknown>>)
      : null;
  const firstCode = firstEnvelope?.code?.trim();

  // Check terminal 401/403 machine codes before attempting refresh
  if (first.response.status === 403) {
    handleShipperAuthMachineCode(403, firstCode, {
      data: firstEnvelope?.data,
      message: firstEnvelope?.message,
    });
    return first;
  }

  if (first.response.status === 401) {
    const upperCode = firstCode?.toUpperCase();
    if (upperCode === 'SESSION_REVOKED') {
      handleShipperAuthMachineCode(401, upperCode, {
        data: firstEnvelope?.data,
        message: firstEnvelope?.message,
      });
      return first;
    }

    if (!skipAuthRetry && initialToken) {
      const { refreshedToken, networkError } = await tryReactiveRefresh(
        config.language,
        initialToken,
      );
      if (networkError) {
        return { kind: 'network', offline: true, timeout: false, aborted: false };
      }
      if (refreshedToken) {
        const retried = await sendAttempt(refreshedToken);
        if (retried.kind === 'response' && (retried.response.status === 401 || retried.response.status === 403)) {
          const retryEnv =
            retried.parsedJson && typeof retried.parsedJson === 'object'
              ? (retried.parsedJson as Partial<ApiResponseEnvelope<unknown>>)
              : null;
          handleShipperAuthMachineCode(retried.response.status, retryEnv?.code, {
            data: retryEnv?.data,
            message: retryEnv?.message,
          });
        }
        return retried;
      }
    }
  }

  return first;
}

async function requestShipperIdentityApi<T>(
  path: string,
  options: ShipperIdentityRequestOptions,
): Promise<ShipperApiResult<T>> {
  const normalizedLang = normalizeLanguage(options.language);
  const skipAuthRetry = Boolean(options.skipAuthRetry) || isAuthFlowBypassRetry(path);

  const outcome = await executeUnifiedFetch({
    urlOrPath: path,
    init: {
      method: options.method,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      keepalive: options.keepalive,
      signal: options.signal,
    },
    language: normalizedLang,
    explicitToken: options.token,
    skipAuthRetry,
    attachDeviceHeaders: shouldAttachDeviceHeaders(path),
    timeoutMs: options.timeoutMs ?? 15_000,
  });

  if (outcome.kind === 'network') {
    if (outcome.offline) {
      return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
    }
    if (outcome.timeout) {
      return { ok: false, status: 0, fallbackKey: 'errors.network.timeout' };
    }
    return { ok: false, status: 0, fallbackKey: 'errors.unknown' };
  }

  const parsed = outcome.parsedJson as Partial<ApiResponseEnvelope<T>> | null;
  if (outcome.response.ok && parsed?.success && parsed.data !== undefined) {
    return {
      ok: true,
      status: outcome.response.status,
      data: parsed.data,
      code: parsed.code,
      message: parsed.message,
    };
  }

  return {
    ok: false,
    status: outcome.response.status,
    code: parsed?.code,
    message: parsed?.message?.trim() || undefined,
    fallbackKey: mapHttpFallbackKey(outcome.response.status),
  };
}

export async function requestShipperFormApi<T>(
  path: string,
  options: {
    language: string;
    token: string;
    formData: FormData;
  },
): Promise<ShipperApiResult<T>> {
  const normalizedLang = normalizeLanguage(options.language);
  const outcome = await executeUnifiedFetch({
    urlOrPath: path,
    init: {
      method: 'POST',
      body: options.formData,
    },
    language: normalizedLang,
    explicitToken: options.token,
    skipAuthRetry: false,
    attachDeviceHeaders: shouldAttachDeviceHeaders(path),
    timeoutMs: 60_000,
  });

  if (outcome.kind === 'network') {
    if (outcome.offline) {
      return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
    }
    if (outcome.timeout) {
      return { ok: false, status: 0, fallbackKey: 'errors.network.timeout' };
    }
    return { ok: false, status: 0, fallbackKey: 'errors.unknown' };
  }

  const parsed = outcome.parsedJson as Partial<ApiResponseEnvelope<T>> | null;
  if (outcome.response.ok && parsed?.success && parsed.data !== undefined) {
    return {
      ok: true,
      status: outcome.response.status,
      data: parsed.data,
      code: parsed.code,
      message: parsed.message,
    };
  }

  return {
    ok: false,
    status: outcome.response.status,
    code: parsed?.code,
    message: parsed?.message?.trim() || undefined,
    fallbackKey: mapHttpFallbackKey(outcome.response.status),
  };
}

export async function fetchShipperBlobApi(
  path: string,
  options: {
    language: string;
    token: string;
  },
): Promise<Blob | null> {
  const normalizedLang = normalizeLanguage(options.language);
  const outcome = await executeUnifiedFetch({
    urlOrPath: path,
    init: { method: 'GET' },
    language: normalizedLang,
    explicitToken: options.token,
    skipAuthRetry: false,
    timeoutMs: 20_000,
  });

  if (outcome.kind !== 'response' || !outcome.response.ok) {
    return null;
  }
  return await outcome.response.blob();
}

async function requestShipperLoadsApi<T>(
  url: string,
  init: RequestInit = {},
  actor?: RequestActorContext,
): Promise<T> {
  const normalizedLang = normalizeLanguage();
  const outcome = await executeUnifiedFetch({
    urlOrPath: url,
    init,
    language: normalizedLang,
    actor,
    skipAuthRetry: false,
    timeoutMs: 20_000,
  });

  if (outcome.kind === 'network') {
    if (outcome.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    throw new ShipperApiError('apiUnavailable');
  }

  const { response, parsedJson, isJson } = outcome;
  if (!isJson || parsedJson === null) {
    throw new ShipperApiError('apiUnavailable');
  }

  const body = parsedJson as ApiEnvelope<T> | T;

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
  const normalizedLang = normalizeLanguage();
  const outcome = await executeUnifiedFetch({
    urlOrPath: url,
    init: { method: 'GET', signal },
    language: normalizedLang,
    actor,
    skipAuthRetry: false,
    timeoutMs: 20_000,
  });

  if (outcome.kind === 'network') {
    throw new ShipperApiError('apiUnavailable');
  }
  if (!outcome.response.ok) {
    throw new ShipperApiError(
      outcome.response.status === 403
        ? 'forbidden'
        : outcome.response.status === 404
          ? 'notFound'
          : 'serverError',
    );
  }
  return await outcome.response.blob();
}

export function requestShipperApi<T>(
  path: string,
  options: ShipperIdentityRequestOptions,
): Promise<ShipperApiResult<T>>;
export function requestShipperApi<T>(
  url: string,
  init?: RequestInit,
  actor?: RequestActorContext,
): Promise<T>;
export function requestShipperApi<T>(
  urlOrPath: string,
  initOrOptions?: RequestInit | ShipperIdentityRequestOptions,
  actor?: RequestActorContext,
): Promise<ShipperApiResult<T> | T> {
  if (initOrOptions && 'language' in initOrOptions) {
    return requestShipperIdentityApi<T>(urlOrPath, initOrOptions);
  }
  return requestShipperLoadsApi<T>(
    urlOrPath,
    initOrOptions as RequestInit | undefined,
    actor,
  );
}
