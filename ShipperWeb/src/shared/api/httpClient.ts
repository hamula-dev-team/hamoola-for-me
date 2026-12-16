import { getApiBaseUrl } from '../config/portalConfig.ts';

export interface ApiResponseEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
}

export interface ShipperApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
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

export async function requestShipperApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH';
    language: string;
    token?: string | null;
    body?: unknown;
  },
): Promise<ShipperApiResult<T>> {
  const baseUrl = getApiBaseUrl();
  const normalizedLang = options.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const headers: Record<string, string> = {
    'Accept-Language': normalizedLang,
    Accept: 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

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
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { ok: false, status: 0, fallbackKey: 'errors.network.timeout' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, status: 0, fallbackKey: 'errors.network.offline' };
    }
    return { ok: false, status: 0, fallbackKey: 'errors.unknown' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
