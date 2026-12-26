import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CUSTOM_HIERARCHY_PRESET_ID,
  findMatchingPrimaryPresetId,
  findMatchingSecondaryPresetId,
  resolveCountryAdminLabelDefaults,
} from '../data/adminHierarchyPresets.ts';
import {
  validateCitySequential,
  validateCountrySequential,
  validateDistrictSequential,
  validateLogisticsHubSequential,
} from '../schemas/geographyValidation.ts';
import { searchLocations } from '../services/geocodingService.ts';
import type { CountryDto } from '../types/geography.types.ts';
import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import { filterHierarchyRows } from '../utils/geographyFilters.ts';

describe('Geography Catalog Core Logic', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes Arabic hamza, diacritics, taa marbuta, and Latin accents consistently', () => {
    expect(normalizeSearchText('  عُمَان  ')).toBe('عمان');
    expect(normalizeSearchText('أمانة العاصمة')).toBe('امانه العاصمه');
    expect(normalizeSearchText('إبراهيم مُحَمَّد')).toBe('ابراهيم محمد');
    expect(normalizeSearchText('Türkiye')).toBe('turkiye');
  });

  it('validates sequential entity rules cleanly across Country, City, Hub, and District', () => {
    expect(
      validateCountrySequential(
        {
          isoAlpha2: 'YE',
          isoAlpha3: 'YEM',
          dialCode: '+967',
          nameAr: 'اليمن',
          nameEn: 'Yemen',
          primaryRegionLabelAr: 'المحافظة',
          primaryRegionLabelEn: 'Governorate',
          secondaryRegionLabelAr: 'المديرية',
          secondaryRegionLabelEn: 'District',
          sortOrder: 1,
        },
        true,
      ),
    ).toBeNull();

    expect(
      validateCitySequential({
        regionId: 'r-1',
        nameAr: 'عدن',
        nameEn: 'Aden',
        centerLatitude: '95',
        centerLongitude: '45',
        geofenceRadiusKm: '12',
        sortOrder: 1,
      }),
    ).toEqual({ field: 'centerLatitude', messageKey: 'validation.latitudeRange' });

    expect(
      validateLogisticsHubSequential({
        regionId: 'r-1',
        cityId: null,
        hubKind: 'Port',
        nameAr: 'ميناء عدن',
        nameEn: 'Port of Aden',
        centerLatitude: '12.7855',
        centerLongitude: '45.0187',
        geofenceRadiusKm: '0',
        sortOrder: 1,
      }),
    ).toEqual({ field: 'geofenceRadiusKm', messageKey: 'validation.radiusPositive' });

    expect(
      validateDistrictSequential({
        cityId: 'c-1',
        nameAr: 'المعلا',
        nameEn: 'Al Mualla',
        centerLatitude: '12.78',
        centerLongitude: '',
        geofenceRadiusKm: '',
        sortOrder: 1,
      }),
    ).toEqual({ field: 'centerLongitude', messageKey: 'validation.coordsPairRequired' });
  });

  it('filters country hierarchy rows by ISO code, Arabic name, and zero-city chip', () => {
    const rows: CountryDto[] = [
      {
        countryId: '1',
        isoAlpha2: 'YE',
        isoAlpha3: 'YEM',
        dialCode: '+967',
        nameAr: 'اليمن',
        nameEn: 'Yemen',
        primaryRegionLabelAr: 'المحافظة',
        primaryRegionLabelEn: 'Governorate',
        secondaryRegionLabelAr: 'المديرية',
        secondaryRegionLabelEn: 'District',
        boundaryQuality: 'Exact',
        dataSource: 'OfficialIso',
        verificationStatus: 'Verified',
        isActive: true,
        sortOrder: 1,
        regionsCount: 22,
        activeCitiesCount: 8,
        rowVersion: '1',
      },
      {
        countryId: '2',
        isoAlpha2: 'SA',
        isoAlpha3: 'SAU',
        dialCode: '+966',
        nameAr: 'السعودية',
        nameEn: 'Saudi Arabia',
        primaryRegionLabelAr: 'المنطقة',
        primaryRegionLabelEn: 'Region',
        secondaryRegionLabelAr: null,
        secondaryRegionLabelEn: null,
        boundaryQuality: 'Exact',
        dataSource: 'OfficialIso',
        verificationStatus: 'Verified',
        isActive: true,
        sortOrder: 2,
        regionsCount: 13,
        activeCitiesCount: 0,
        rowVersion: '1',
      },
    ];

    expect(filterHierarchyRows(rows, 'countries', 'SAU', 'all')).toHaveLength(1);
    expect(filterHierarchyRows(rows, 'countries', '', 'noActiveCities').map((r) => (r as CountryDto).isoAlpha2)).toEqual(['SA']);
  });

  it('scopes geocoding requests by countrycodes and retries with normalized Arabic spelling', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('nominatim') && url.includes('%D8%A7%D9%85%D8%A7%D9%86%D9%87')) {
        return new Response(
          JSON.stringify([
            {
              place_id: 901,
              lat: '15.3694',
              lon: '44.1910',
              display_name: 'أمانة العاصمة، اليمن',
              name: 'أمانة العاصمة',
              address: { city: 'صنعاء', state: 'أمانة العاصمة', country_code: 'ye' },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const results = await searchLocations('أَمَانَة', 'ar', { countryIso2: 'YE', limit: 6 });

    expect(fetchSpy).toHaveBeenCalled();
    const calledUrls = fetchSpy.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.includes('countrycodes=ye'))).toBe(true);
    expect(results).toHaveLength(1);
    expect(results[0]?.nameAr).toBe('أمانة العاصمة');
  });

  it('resolves country admin hierarchy presets and falls back cleanly to custom option', () => {
    expect(resolveCountryAdminLabelDefaults('YE')).toEqual({
      primaryAr: 'المحافظة',
      primaryEn: 'Governorate',
      secondaryAr: 'المديرية',
      secondaryEn: 'District',
    });
    expect(resolveCountryAdminLabelDefaults('OM')).toEqual({
      primaryAr: 'المحافظة',
      primaryEn: 'Governorate',
      secondaryAr: 'الولاية',
      secondaryEn: 'Wilayat',
    });
    expect(resolveCountryAdminLabelDefaults('SA')).toEqual({
      primaryAr: 'المنطقة',
      primaryEn: 'Region',
      secondaryAr: 'المحافظة',
      secondaryEn: 'Governorate',
    });

    expect(findMatchingPrimaryPresetId('الإمارة', 'Emirate')).toBe('emirate');
    expect(findMatchingPrimaryPresetId('مقاطعة خاصة', 'Special Zone')).toBe(CUSTOM_HIERARCHY_PRESET_ID);
    expect(findMatchingSecondaryPresetId('', '')).toBe('none');
    expect(findMatchingSecondaryPresetId('قضاء خاص', 'Special Qadaa')).toBe(CUSTOM_HIERARCHY_PRESET_ID);
  });
});
