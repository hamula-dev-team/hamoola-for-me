import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SHIPPER_NAVIGATION_GROUPS } from '../../../shared/config/navigationMap.ts';
import arSavedLocations from '../../../shared/i18n/locales/ar/savedLocations.json';
import { savedLocationsApi } from '../api/savedLocationsApi.ts';
import {
  createEmptySavedLocationEditor,
  savedLocationEditorFromDto,
} from '../components/SavedLocationEditorModal.tsx';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';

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
    expect(arSavedLocations.appointmentModes.FirstComeFirstServed).not.toContain('FCFS');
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
});
