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

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  code?: string | null;
  message?: string | null;
}

function resolveLanguageHeader(): string {
  const lang = document.documentElement.lang?.toLowerCase();
  return lang === 'en' ? 'en' : 'ar';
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

/**
 * Shared JSON request transport for all AdminWeb API modules.
 * Injects Accept-Language + DEV actor role headers and normalizes ApiResponse<T> envelopes and errors.
 */
export async function requestApiJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': resolveLanguageHeader(),
        ...resolveDevRoleHeaders(),
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    throw new CatalogApiError('apiUnavailable');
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
