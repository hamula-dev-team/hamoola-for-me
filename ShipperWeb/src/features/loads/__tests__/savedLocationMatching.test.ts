import { describe, expect, it } from 'vitest';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import arSavedLocations from '../../../shared/i18n/locales/ar/savedLocations.json';
import enSavedLocations from '../../../shared/i18n/locales/en/savedLocations.json';
import type { SavedLocationDto } from '../../saved-locations/types/savedLocations.types.ts';
import { createDefaultStop } from '../utils/draftMappers.ts';
import {
  findMatchingSavedLocation,
  hasDuplicatePickupDropoff,
} from '../utils/savedLocationMatching.ts';

function makeSaved(overrides: Partial<SavedLocationDto> = {}): SavedLocationDto {
  return {
    savedLocationId: 'saved-1',
    label: 'مستودع صنعاء الرئيسي — خط المطار',
    facilityName: 'مجمع الشرعبي اللوجستي للتوزيع',
    locationRole: 'Both',
    isFavorite: true,
    isDefaultPickup: true,
    isDefaultDropoff: false,
    regionId: 'r-1',
    cityId: 'c-sanaa',
    logisticsHubId: 'h-sanaa',
    logisticsHubAccessPointId: null,
    districtId: null,
    customCityName: null,
    customDistrictName: null,
    latitude: 15.4215,
    longitude: 44.2191,
    coordinatePrecision: 'ExactPin',
    addressLine: 'خط المطار',
    locationLandmarkNotes: null,
    contactName: 'خالد',
    contactPhone: '+9677771204455',
    operatingHoursSummary: '07:00 - 17:00',
    is24Hours: false,
    appointmentMode: 'FirstComeFirstServed',
    gateInstructions: null,
    gateTags: [],
    usageCount: 5,
    lastUsedAtUtc: null,
    isArchived: false,
    concurrencyVersion: 1,
    createdAtUtc: '2026-12-01T00:00:00Z',
    updatedAtUtc: '2026-12-20T00:00:00Z',
    ...overrides,
  };
}

function makeStop(overrides: Partial<LocalDraftStopPayload> = {}): LocalDraftStopPayload {
  return {
    ...createDefaultStop('Pickup', 1),
    regionId: 'r-1',
    cityId: 'c-sanaa',
    logisticsHubId: 'h-sanaa',
    latitude: 15.4215,
    longitude: 44.2191,
    coordinatePrecision: 'ExactPin',
    facilityName: 'مجمع الشرعبي اللوجستي للتوزيع',
    ...overrides,
  };
}

describe('savedLocationMatching', () => {
  const pickupSaved = makeSaved();
  const dropoffSaved = makeSaved({
    savedLocationId: 'saved-2',
    label: 'ساحة ميناء عدن — المنطقة الحرة',
    facilityName: 'مستودعات الشحن البحري',
    isDefaultPickup: false,
    isDefaultDropoff: true,
    cityId: 'c-aden',
    logisticsHubId: 'h-aden',
    latitude: 12.7855,
    longitude: 45.0187,
  });
  const list = [pickupSaved, dropoffSaved];

  it('matches an unmodified saved stop by exact coordinates and facility name', () => {
    expect(findMatchingSavedLocation(makeStop(), list)?.savedLocationId).toBe('saved-1');
    expect(
      findMatchingSavedLocation(
        makeStop({ facilityName: 'مستودع صنعاء الرئيسي — خط المطار' }),
        list,
      )?.savedLocationId,
    ).toBe('saved-1');
  });

  it('does not match when the pin moves or facility name changes to a new site', () => {
    expect(
      findMatchingSavedLocation(makeStop({ latitude: 15.5, longitude: 44.3 }), list),
    ).toBeNull();
    expect(
      findMatchingSavedLocation(makeStop({ facilityName: 'مستودع فرع آخر جديد' }), list),
    ).toBeNull();
  });

  it('matches by city/hub anchor and facility name when coordinates are absent', () => {
    expect(
      findMatchingSavedLocation(
        makeStop({ latitude: null, longitude: null, coordinatePrecision: null }),
        list,
      )?.savedLocationId,
    ).toBe('saved-1');
  });

  it('detects duplicate pickup and dropoff saved sites or coordinates', () => {
    const pickup = makeStop({ locationType: 'Pickup', sequenceOrder: 1 });
    const sameDropoff = makeStop({ locationType: 'Dropoff', sequenceOrder: 2 });
    const diffDropoff = makeStop({
      locationType: 'Dropoff',
      sequenceOrder: 2,
      cityId: 'c-aden',
      logisticsHubId: 'h-aden',
      latitude: 12.7855,
      longitude: 45.0187,
      facilityName: 'مستودعات الشحن البحري',
    });

    expect(hasDuplicatePickupDropoff([pickup, sameDropoff], list)).toBe(true);
    expect(hasDuplicatePickupDropoff([pickup, diffDropoff], list)).toBe(false);
  });

  it('ships labeled AR and EN default route banner strings', () => {
    expect(arSavedLocations.picker.defaultRouteTitle).toBe('المسار الافتراضي');
    expect(arSavedLocations.picker.defaultRoutePickupLabel).toBe('التحميل:');
    expect(arSavedLocations.picker.defaultRouteDropoffLabel).toBe('التفريغ:');
    expect(arSavedLocations.picker.sameLocationWarning.length).toBeGreaterThan(0);

    expect(enSavedLocations.picker.defaultRouteTitle).toBe('Default route');
    expect(enSavedLocations.picker.defaultRoutePickupLabel).toBe('Pickup:');
    expect(enSavedLocations.picker.defaultRouteDropoffLabel).toBe('Dropoff:');
    expect(enSavedLocations.picker.sameLocationWarning.length).toBeGreaterThan(0);
  });
});
