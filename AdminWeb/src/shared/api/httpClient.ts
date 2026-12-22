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

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/$/, '') ?? '';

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

function resolveDevRoleHeaders(): Record<string, string> {
  if (!import.meta.env.DEV) return {};
  try {
    const role = window.localStorage.getItem('hamoola.adminweb.activeRole');
    if (role === 'SuperAdmin' || role === 'Admin' || role === 'FinanceAdmin') {
      return { 'X-Dev-Actor-Role': role };
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return { 'X-Dev-Actor-Role': 'Admin' };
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
  } else {
    for (const [key, value] of Object.entries(resolveDevRoleHeaders())) {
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

function normalizeToken(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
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

  const performFetch = async (accessToken: string | null): Promise<Response> => {
    try {
      return await fetch(targetUrl, {
        ...init,
        credentials: 'include',
        body: originalFormData ? cloneFormData(originalFormData) : init.body,
        headers: buildRequestHeaders(init.headers, isMultipart, accessToken),
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        throw err;
      }
      throw new CatalogApiError('apiUnavailable');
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
