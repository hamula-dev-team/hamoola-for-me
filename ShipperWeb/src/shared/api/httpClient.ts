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
export async function requestShipperApi<T>(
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
