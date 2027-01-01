import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPartnerBootstrapRefreshCache,
  refreshPartnerTokenApi,
} from '../../../shared/api/identityAuthApi.ts';
import {
  clearPartnerCatalogCache,
  fetchPartnerCatalogBundle,
} from '../api/publicCatalogsApi.ts';
import { formatMoneyAmount } from '../utils/marketplaceFormatting.ts';

describe('Wave 2A PartnerWeb Hardening', () => {
  afterEach(() => {
    clearPartnerBootstrapRefreshCache();
    clearPartnerCatalogCache();
    vi.restoreAllMocks();
  });

  it('deduplicates concurrent StrictMode bootstrap refresh calls into a single HTTP POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            accessToken: 'fresh-jwt-token',
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
            user: {
              userId: 'u-1',
              accountId: 'acc-1',
              accountType: 'TransportPartner',
              firstName: 'Test',
              lastName: 'Partner',
              countryCode: '+967',
              phoneNumber: '770000001',
              verificationStatus: 'VERIFIED',
              roles: ['PartnerOwner'],
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([
      refreshPartnerTokenApi('ar'),
      refreshPartnerTokenApi('ar'),
    ]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(first.data?.accessToken).toBe('fresh-jwt-token');
    expect(second.data?.accessToken).toBe('fresh-jwt-token');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Immediate StrictMode remount within reuse window also reuses the settled response
    const third = await refreshPartnerTokenApi('ar');
    expect(third.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('caches public catalog bundle in memory across route navigations', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              countries: [],
              regions: [],
              cities: [{ cityId: 'c-1', nameAr: 'صنعاء', nameEn: 'Sanaa' }],
              districts: [],
              logisticsHubs: [],
              cargoCategories: [],
              trucks: [],
              bodies: [],
              trailers: [],
              currencies: [{ currencyCode: 'YER', isActive: true, isAllowedForFreight: true }],
              commissionRates: [{ actorRoleCode: 'TransportPartner', providerCommissionRate: 0.05 }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const first = await fetchPartnerCatalogBundle();
    const callsAfterFirst = fetchMock.mock.calls.length;
    expect(callsAfterFirst).toBe(5);
    expect(first.providerCommissionRate).toBe(0.05);

    // Second navigation hits session cache with 0 network calls
    const second = await fetchPartnerCatalogBundle();
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst);
    expect(second.cities.length).toBe(1);
  });

  it('formats monetary amounts consistently with thousands separators', () => {
    expect(formatMoneyAmount(450000, 'YER', 'ar')).toContain('450,000');
    expect(formatMoneyAmount(450000, 'YER', 'ar')).toContain('ريال يمني');
    expect(formatMoneyAmount(450000, 'YER', 'en')).toContain('YER');
  });

  it('returns null providerCommissionRate when governance sync fails (never silently defaults to 0)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/governance/sync')) {
        return Promise.resolve(
          new Response(JSON.stringify({ success: false, error: { code: 'ERR', message: 'down' } }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              countries: [],
              regions: [],
              cities: [],
              districts: [],
              logisticsHubs: [],
              cargoCategories: [],
              trucks: [],
              bodies: [],
              trailers: [],
              currencies: [{ currencyCode: 'YER', isActive: true, isAllowedForFreight: true }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const bundle = await fetchPartnerCatalogBundle(undefined, undefined, true);
    expect(bundle.providerCommissionRate).toBeNull();
  });
});
