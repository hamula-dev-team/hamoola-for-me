import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  configureShipperAuthBridge,
  fetchShipperBlob,
  requestShipperApi,
  type RequestActorContext,
} from '../httpClient.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const sampleActor: RequestActorContext = {
  actorUserId: '00000000-0000-0000-0000-000000000010',
  ownerAccountId: '00000000-0000-0000-0000-000000000020',
  profileType: 'SHIPPER_BUSINESS',
};

describe('ShipperWeb httpClient auth bridge', () => {
  afterEach(() => {
    configureShipperAuthBridge(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends credentials: include and suppresses X-Dev-* headers when Bearer token is active', async () => {
    configureShipperAuthBridge({
      getAccessToken: () => 'jwt-shipper-1',
    });

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ success: true, data: { items: [] } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await requestShipperApi('/api/v1/transport-requests/loads', { method: 'GET' }, sampleActor);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(init?.credentials).toBe('include');
    expect(headers.get('Authorization')).toBe('Bearer jwt-shipper-1');
    expect(headers.get('X-Dev-Actor-Id')).toBeNull();
    expect(headers.get('X-Dev-Account-Id')).toBeNull();
    expect(headers.get('X-Dev-Account-Type')).toBeNull();
    expect(headers.get('X-Dev-Actor-Role')).toBeNull();
  });

  it('clones multipart FormData safely when retrying after HTTP 401 refresh', async () => {
    const refreshSession = vi.fn<() => Promise<string | null>>().mockResolvedValue('jwt-shipper-2');
    configureShipperAuthBridge({
      getAccessToken: () => 'jwt-shipper-expired',
      refreshSession,
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ success: false, code: 'Common.Auth.Unauthorized', message: 'Expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { uploaded: true } }, 200));
    vi.stubGlobal('fetch', fetchMock);

    const payload = new FormData();
    payload.append('title', 'Invoice PDF');
    payload.append('category', 'COMMERCIAL');

    const result = await requestShipperApi<{ uploaded: boolean }>(
      '/api/v1/transport-requests/loads/1/attachments',
      { method: 'POST', body: payload },
      sampleActor,
    );

    expect(result).toEqual({ uploaded: true });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstBody = fetchMock.mock.calls[0][1]?.body as FormData;
    const secondBody = fetchMock.mock.calls[1][1]?.body as FormData;
    expect(firstBody).toBeInstanceOf(FormData);
    expect(secondBody).toBeInstanceOf(FormData);
    expect(secondBody).not.toBe(firstBody);
    expect(secondBody.get('title')).toBe('Invoice PDF');
    expect(secondBody.get('category')).toBe('COMMERCIAL');

    const secondHeaders = new Headers(fetchMock.mock.calls[1][1]?.headers);
    expect(secondHeaders.get('Authorization')).toBe('Bearer jwt-shipper-2');
    expect(secondHeaders.get('Content-Type')).toBeNull();
  });

  it('sends credentials: include and Bearer token on fetchShipperBlob', async () => {
    configureShipperAuthBridge({
      getAccessToken: () => 'jwt-blob-token',
    });

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('pdf-content', {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const blob = await fetchShipperBlob('/api/v1/transport-requests/loads/1/attachments/2/content', sampleActor);

    expect(blob.size).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(init?.credentials).toBe('include');
    expect(headers.get('Authorization')).toBe('Bearer jwt-blob-token');
    expect(headers.get('X-Dev-Actor-Id')).toBeNull();
  });

  it('attaches X-Client-Platform: WEB and X-Device-* headers on identity/device requests', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ success: true, data: [] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await requestShipperApi('/api/v1/identity/devices', {
      method: 'GET',
      language: 'ar',
      token: 'jwt-shipper-1',
    });

    expect(res.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(headers.get('X-Client-Platform')).toBe('WEB');
    expect(headers.get('X-Device-Id')).toBeTruthy();
    expect(headers.get('X-Device-Name')).toBeTruthy();
    expect(headers.get('X-Device-Model')).toBeTruthy();
    expect(headers.get('X-Device-Os')).toBeTruthy();
  });
});
