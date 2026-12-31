import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdminSseRateLimitedError,
  CatalogApiError,
  configureAdminAuthBridge,
  consumeAdminSseStream,
  requestApiJson,
} from '../httpClient.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AdminWeb httpClient auth bridge', () => {
  afterEach(() => {
    configureAdminAuthBridge(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends credentials: include on every request', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ success: true, data: { ok: true } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestApiJson<{ ok: boolean }>('/api/v1/admin/health');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.credentials).toBe('include');
  });

  it('sends Authorization Bearer token and suppresses X-Dev-Actor-Role when bridge provides a token', async () => {
    configureAdminAuthBridge({
      getAccessToken: () => 'jwt-admin-token-1',
    });

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ success: true, data: { ok: true } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await requestApiJson('/api/v1/admin/health');

    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer jwt-admin-token-1');
    expect(headers.get('X-Dev-Actor-Role')).toBeNull();
  });

  it('refreshes once on HTTP 401 and replays with the new Bearer token', async () => {
    const refreshSession = vi.fn<() => Promise<string | null>>().mockResolvedValue('jwt-admin-token-2');
    configureAdminAuthBridge({
      getAccessToken: () => 'jwt-expired',
      refreshSession,
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ success: false, code: 'Common.Auth.Unauthorized', message: 'Expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { refreshed: true } }, 200));
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestApiJson<{ refreshed: boolean }>('/api/v1/admin/catalogs/versions');

    expect(result).toEqual({ refreshed: true });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstHeaders = new Headers(fetchMock.mock.calls[0][1]?.headers);
    const secondHeaders = new Headers(fetchMock.mock.calls[1][1]?.headers);
    expect(firstHeaders.get('Authorization')).toBe('Bearer jwt-expired');
    expect(secondHeaders.get('Authorization')).toBe('Bearer jwt-admin-token-2');
  });

  it('throws AdminSseRateLimitedError with Retry-After ms on SSE HTTP 429', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ success: false }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': '7',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    await expect(
      consumeAdminSseStream('/api/v1/admin/operations/stream', {
        language: 'ar',
        token: 'jwt-valid',
        signal: controller.signal,
        onEvent: () => {},
      }),
    ).rejects.toMatchObject({
      name: AdminSseRateLimitedError.name,
      retryAfterMs: 7000,
    });
  });

  it('maps requestApiJson timeout abort to CatalogApiError(apiUnavailable)', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const promise = requestApiJson('/api/v1/admin/catalogs/geography/countries');
    const assertion = expect(promise).rejects.toBeInstanceOf(CatalogApiError);
    await vi.advanceTimersByTimeAsync(30_000);
    await assertion;
    await expect(promise).rejects.toMatchObject({ kind: 'apiUnavailable' });
    vi.useRealTimers();
  });
});
