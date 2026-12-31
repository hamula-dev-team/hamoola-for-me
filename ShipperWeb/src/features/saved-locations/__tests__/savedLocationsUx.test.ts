import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SHIPPER_NAVIGATION_GROUPS } from '../../../shared/config/navigationMap.ts';
import arSavedLocations from '../../../shared/i18n/locales/ar/savedLocations.json';
import { savedLocationsApi } from '../api/savedLocationsApi.ts';
import {
  createEmptySavedLocationEditor,
  savedLocationEditorFromDto,
} from '../components/SavedLocationEditorModal.tsx';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';
import {
  resolveSavedLocationAccessPointLabel,
  resolveSavedLocationAreaLabel,
  resolveSavedLocationContactParts,
  resolveSavedLocationDistrictLabel,
  type SavedLocationGeoLookups,
} from '../utils/savedLocationDisplay.ts';

describe('savedLocations UX, archive API & copy parity', () => {
  const actor = {
    actorUserId: '00000000-0000-0000-0000-000000000001',
    ownerAccountId: '00000000-0000-0000-0000-000000000002',
    profileType: 'Commercial' as const,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('marks saved-locations nav item as implemented without planned badge', () => {
    const allItems = SHIPPER_NAVIGATION_GROUPS.flatMap((g) => g.items);
    const savedNav = allItems.find((i) => i.id === 'saved-locations');
    expect(savedNav).toBeDefined();
    expect(savedNav?.implemented).toBe(true);
    expect(savedNav?.badge).toBeUndefined();
  });

  it('uses clean Arabic copy with proper plural keys and no raw English enums', () => {
    expect(arSavedLocations.privacyNotice).not.toContain('ExactPin');
    expect(arSavedLocations.appointmentModes.FirstComeFirstServed).toBe('حسب الوصول (بدون موعد)');
    expect(arSavedLocations.actions.viewDetails).toBe('عرض التفاصيل');
    expect(arSavedLocations.actions.setDefaultPickup).toBe('تعيين كافتراضي للتحميل');
    expect(arSavedLocations.actions.setDefaultDropoff).toBe('تعيين كافتراضي للتفريغ');
    expect(arSavedLocations.badges.usageCount_zero).toBe('لم يُستخدم بعد');
    expect(arSavedLocations.badges.usageCount_two).toBe('استُخدم مرتين');
    expect(arSavedLocations.badges.usageCount_few).toBe('استُخدم {{count}} مرات');
    expect(arSavedLocations.filters.archived).toBe('المؤرشفة');
    expect(arSavedLocations.actions.restore).toBe('استعادة');
  });

  it('serializes archivedOnly query parameter and calls restore endpoint', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await savedLocationsApi.list(
      { role: 'Pickup', favoritesOnly: true, archivedOnly: true, search: 'عدن' },
      actor,
    );
    const listUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(listUrl).toContain('archivedOnly=true');
    expect(listUrl).not.toContain('role=');
    expect(listUrl).not.toContain('favoritesOnly=');

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { savedLocationId: 'loc-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await savedLocationsApi.restore('loc-1', actor);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      '/api/v1/transport-requests/saved-locations/loc-1/restore',
    );
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST');
  });

  it('round-trips SavedLocationDto into editor state cleanly', () => {
    const dto: SavedLocationDto = {
      savedLocationId: 'loc-1',
      label: 'مستودع عدن',
      facilityName: 'مجمع الميناء',
      locationRole: 'Both',
      isFavorite: true,
      isDefaultPickup: true,
      isDefaultDropoff: false,
      regionId: 'r-1',
      cityId: 'c-1',
      logisticsHubId: 'hub-1',
      logisticsHubAccessPointId: 'ap-9',
      districtId: 'dist-3',
      customCityName: 'قرية مخصصة',
      customDistrictName: 'حي مخصص',
      latitude: 12.785,
      longitude: 45.018,
      coordinatePrecision: 'ExactPin',
      addressLine: 'كالتكس',
      locationLandmarkNotes: null,
      contactName: 'أحمد',
      contactPhone: '+967733881122',
      operatingHoursSummary: '07:00 - 17:00',
      is24Hours: false,
      appointmentMode: 'AppointmentRequired',
      gateInstructions: 'تصريح مسبق',
      gateTags: ['truck_gate'],
      usageCount: 3,
      lastUsedAtUtc: null,
      isArchived: false,
      concurrencyVersion: 2,
      createdAtUtc: '2026-12-01T00:00:00Z',
      updatedAtUtc: '2026-12-20T00:00:00Z',
    };

    const empty = createEmptySavedLocationEditor();
    expect(empty.editingId).toBeNull();
    const mapped = savedLocationEditorFromDto(dto);
    expect(mapped.editingId).toBe('loc-1');
    expect(mapped.expectedVersion).toBe(2);
    expect(mapped.isFavorite).toBe(true);
    expect(mapped.gateTags).toEqual(['truck_gate']);
    expect(mapped.logisticsHubAccessPointId).toBe('ap-9');
    expect(mapped.districtId).toBe('dist-3');
    expect(mapped.customCityName).toBe('قرية مخصصة');
    expect(mapped.customDistrictName).toBe('حي مخصص');
  });

  it('resolves full area path, district, access point, and phone-only contacts cleanly', () => {
    const lookups: SavedLocationGeoLookups = {
      regionById: new Map([
        [
          'r-adm1',
          {
            regionId: 'r-adm1',
            countryId: 'ye',
            parentRegionId: null,
            adminLevel: 1,
            nameAr: 'حضرموت',
            nameEn: 'Hadhramaut',
            normalizedSearchText: 'حضرموت',
            centerLatitude: 15,
            centerLongitude: 49,
            sortOrder: 1,
          },
        ],
        [
          'r-adm2',
          {
            regionId: 'r-adm2',
            countryId: 'ye',
            parentRegionId: 'r-adm1',
            adminLevel: 2,
            nameAr: 'المكلا',
            nameEn: 'Al Mukalla',
            normalizedSearchText: 'المكلا',
            centerLatitude: 14.5,
            centerLongitude: 49.1,
            sortOrder: 1,
          },
        ],
      ]),
      cityById: new Map([
        [
          'c-1',
          {
            cityId: 'c-1',
            regionId: 'r-adm2',
            nameAr: 'المكلا',
            nameEn: 'Al Mukalla',
            normalizedSearchText: 'المكلا',
            centerLatitude: 14.5,
            centerLongitude: 49.1,
            geofenceRadiusKm: 10,
            isOtherOption: false,
            sortOrder: 1,
            settlementKind: 'City',
          },
        ],
      ]),
      districtById: new Map([
        [
          'd-1',
          {
            districtId: 'd-1',
            cityId: 'c-1',
            nameAr: 'فوة',
            nameEn: 'Fuwwah',
            normalizedSearchText: 'فوة',
            centerLatitude: null,
            centerLongitude: null,
            geofenceRadiusKm: null,
            isOtherOption: false,
            sortOrder: 1,
            localUnitKind: 'District',
          },
        ],
      ]),
      hubById: new Map([
        [
          'h-1',
          {
            hubId: 'h-1',
            regionId: 'r-adm2',
            cityId: 'c-1',
            hubKind: 'SeaPort',
            nameAr: 'ميناء المكلا',
            nameEn: 'Mukalla Port',
            normalizedSearchText: 'ميناء المكلا',
            centerLatitude: 14.53,
            centerLongitude: 49.14,
            geofenceRadiusKm: 3,
            sortOrder: 1,
          },
        ],
      ]),
      accessPointById: new Map([
        [
          'ap-1',
          {
            accessPointId: 'ap-1',
            hubId: 'h-1',
            accessPointKind: 'TruckGate',
            nameAr: 'بوابة الشاحنات الشرقية',
            nameEn: 'East Truck Gate',
            latitude: 14.53,
            longitude: 49.15,
            isPrimary: true,
            sortOrder: 1,
          },
        ],
      ]),
    };

    const baseDto: SavedLocationDto = {
      savedLocationId: 'loc-2',
      label: 'بوابة المكلا',
      facilityName: null,
      locationRole: 'Dropoff',
      isFavorite: false,
      isDefaultPickup: false,
      isDefaultDropoff: false,
      regionId: 'r-adm2',
      cityId: 'c-1',
      logisticsHubId: 'h-1',
      logisticsHubAccessPointId: 'ap-1',
      districtId: 'd-1',
      customCityName: null,
      customDistrictName: null,
      latitude: 14.53,
      longitude: 49.15,
      coordinatePrecision: 'ExactPin',
      addressLine: null,
      locationLandmarkNotes: null,
      contactName: null,
      contactPhone: '+967770099111',
      operatingHoursSummary: null,
      is24Hours: true,
      appointmentMode: 'FirstComeFirstServed',
      gateInstructions: null,
      gateTags: [],
      usageCount: 0,
      lastUsedAtUtc: null,
      concurrencyVersion: 1,
      createdAtUtc: '2026-12-01T00:00:00Z',
      updatedAtUtc: '2026-12-01T00:00:00Z',
    };

    expect(resolveSavedLocationAreaLabel(baseDto, lookups, 'ar')).toBe(
      'حضرموت · المكلا · ميناء المكلا',
    );
    expect(resolveSavedLocationDistrictLabel(baseDto, lookups, 'ar')).toBe('فوة');
    expect(resolveSavedLocationAccessPointLabel(baseDto, lookups, 'ar')).toBe(
      'بوابة الشاحنات الشرقية',
    );

    const contact = resolveSavedLocationContactParts(baseDto);
    expect(contact.hasAny).toBe(true);
    expect(contact.name).toBeNull();
    expect(contact.phone).toBe('+967770099111');
  });
});
