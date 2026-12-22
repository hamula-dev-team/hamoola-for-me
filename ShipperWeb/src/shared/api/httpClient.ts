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

  constructor(kind: ShipperApiErrorKind, message?: string, code?: string) {
    super(message ?? kind);
    this.kind = kind;
    this.code = code;
  }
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

function resolveLanguageHeader(): string {
  const lang = document.documentElement.lang?.toLowerCase();
  return lang === 'en' ? 'en' : 'ar';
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

/**
 * Shared JSON/Multipart request transport for ShipperWeb APIs.
 * Sends Accept-Language and DEV shipper owner actor/account headers while normalizing ApiResponse<T>.
 */
export async function requestShipperApi<T>(
  url: string,
  init: RequestInit = {},
  actor?: RequestActorContext,
): Promise<T> {
  const devHeaders = buildDevHeaders(actor);
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData;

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
    throw new ShipperApiError('apiUnavailable');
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

    if (response.status === 401) throw new ShipperApiError('unauthorized', serverMsg, serverCode);
    if (response.status === 403) throw new ShipperApiError('forbidden', serverMsg, serverCode);
    if (response.status === 404) throw new ShipperApiError('notFound', serverMsg, serverCode);
    if (response.status === 409) {
      if (serverCode === 'TransportRequests.Loads.DraftNotAvailable') {
        throw new ShipperApiError('draftUnavailable', serverMsg, serverCode);
      }
      throw new ShipperApiError('conflict', serverMsg, serverCode);
    }
    if (response.status === 400 || response.status === 422) {
      throw new ShipperApiError('validation', serverMsg, serverCode);
    }
    throw new ShipperApiError('serverError', serverMsg, serverCode);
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
): Promise<Blob> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept-Language': resolveLanguageHeader(),
      ...buildDevHeaders(actor),
    },
  });
  if (!response.ok) {
    throw new ShipperApiError(
      response.status === 403 ? 'forbidden' : response.status === 404 ? 'notFound' : 'serverError',
    );
  }
  return await response.blob();
}
