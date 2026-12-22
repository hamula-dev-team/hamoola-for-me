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

function resolveLanguageHeader(): string {
  const lang = document.documentElement.lang?.toLowerCase();
  return lang === 'en' ? 'en' : 'ar';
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

async function executePartnerFetch<T>(
  url: string,
  init: RequestInit,
  actor?: PartnerActorHeadersContext,
): Promise<ApiEnvelope<T> | T> {
  const devHeaders = buildDevHeaders(actor);
  const isMultipart =
    typeof FormData !== 'undefined' && init.body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
        'Accept-Language': resolveLanguageHeader(),
        ...devHeaders,
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    throw new PartnerApiError('apiUnavailable');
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
 * Isolated JSON request transport for PartnerWeb APIs.
 * Sends Accept-Language and DEV TransportPartner actor headers while normalizing ApiResponse<T>.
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
