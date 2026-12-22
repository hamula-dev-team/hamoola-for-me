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

  constructor(kind: PartnerApiErrorKind, message?: string, code?: string) {
    super(message ?? kind);
    this.kind = kind;
    this.code = code;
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
      throw new PartnerApiError('unauthorized', serverMsg, serverCode);
    }
    if (response.status === 403) {
      throw new PartnerApiError('forbidden', serverMsg, serverCode);
    }
    if (response.status === 404) {
      throw new PartnerApiError('notFound', serverMsg, serverCode);
    }
    if (response.status === 409) {
      throw new PartnerApiError('conflict', serverMsg, serverCode);
    }
    if (response.status === 400 || response.status === 422) {
      throw new PartnerApiError('validation', serverMsg, serverCode);
    }
    throw new PartnerApiError('serverError', serverMsg, serverCode);
  }

  return body;
}

/**
 * Isolated JSON/Multipart request transport for PartnerWeb APIs.
 * Sends credentials for HttpOnly refresh cookies, prefers Bearer auth over DEV headers,
 * and replays once after an auth-bridge refresh on HTTP 401.
 */
export async function requestPartnerApi<T>(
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
