import type {
  LocalDraftPayload,
  LocalDraftStopPayload,
} from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  LoadDetailDto,
  ShipperCatalogBundle,
  UpsertLoadDraftRequest,
} from '../types/loads.types.ts';

export function createDefaultStop(
  locationType: 'Pickup' | 'Dropoff',
  sequenceOrder: number,
): LocalDraftStopPayload {
  return {
    locationType,
    sequenceOrder,
    regionId: '',
    cityId: null,
    logisticsHubId: null,
    districtId: null,
    customCityName: null,
    customDistrictName: null,
    latitude: null,
    longitude: null,
    coordinatePrecision: null,
    facilityName: null,
    addressLine: null,
    locationLandmarkNotes: null,
    windowStartUtc: null,
    windowEndUtc: null,
    contactName: null,
    contactPhone: null,
  };
}

export function createEmptyDraftPayload(
  defaultCurrency = 'YER',
  defaultWeightUnitId: string | null = null,
): LocalDraftPayload {
  return {
    bookingModel: 'Spot',
    shipperReferenceNumber: null,
    primaryCargoCategoryId: null,
    customCargoCategoryName: null,
    weightInputMode: 'EstimatedTotalWeightAllowed',
    enteredWeightValue: null,
    preferredWeightUnitId: defaultWeightUnitId,
    estimatedTotalWeightKg: null,
    estimatedTotalVolumeCbm: null,
    pickupWindowStartUtc: null,
    pickupWindowEndUtc: null,
    deliveryDeadlineUtc: null,
    truckTypeSelectionMode: 'Standard',
    selectedPresetId: null,
    truckTypeId: null,
    customTruckSpecification: null,
    bodyTypeId: null,
    trailerTypeId: null,
    requiredTempMinC: null,
    requiredTempMaxC: null,
    tempControlMode: null,
    requiresSpecialPermit: false,
    handlingInstructions: null,
    declaredCargoValue: null,
    declaredCargoCurrencyCode: null,
    isNegotiable: true,
    freightPriceAmount: null,
    loadCurrency: defaultCurrency,
    locations: [createDefaultStop('Pickup', 1), createDefaultStop('Dropoff', 2)],
  };
}

export function payloadFromLoadDetail(detail: LoadDetailDto): LocalDraftPayload {
  const stops: LocalDraftStopPayload[] =
    detail.locations.length >= 2
      ? detail.locations.map((s) => ({
          locationType: s.locationType,
          sequenceOrder: s.sequenceOrder,
          regionId: s.regionId ?? '',
          cityId: s.cityId,
          logisticsHubId: s.logisticsHubId,
          districtId: s.districtId,
          customCityName: s.customCityName,
          customDistrictName: s.customDistrictName,
          latitude: s.latitude,
          longitude: s.longitude,
          coordinatePrecision: s.coordinatePrecision,
          facilityName: s.facilityName,
          addressLine: s.addressLine,
          locationLandmarkNotes: s.locationLandmarkNotes,
          windowStartUtc: s.windowStartUtc,
          windowEndUtc: s.windowEndUtc,
          contactName: s.contactName,
          contactPhone: s.contactPhone,
        }))
      : [createDefaultStop('Pickup', 1), createDefaultStop('Dropoff', 2)];

  return {
    bookingModel: detail.bookingModel || 'Spot',
    shipperReferenceNumber: detail.shipperReferenceNumber,
    primaryCargoCategoryId: detail.primaryCargoCategoryId,
    customCargoCategoryName: detail.customCargoCategoryName,
    weightInputMode: detail.weightInputMode ?? 'EstimatedTotalWeightAllowed',
    enteredWeightValue: detail.enteredWeightValue,
    preferredWeightUnitId: detail.preferredWeightUnitId,
    estimatedTotalWeightKg: detail.estimatedTotalWeightKg,
    estimatedTotalVolumeCbm: detail.estimatedTotalVolumeCbm,
    pickupWindowStartUtc: detail.pickupWindowStartUtc,
    pickupWindowEndUtc: detail.pickupWindowEndUtc,
    deliveryDeadlineUtc: detail.deliveryDeadlineUtc,
    truckTypeSelectionMode: detail.truckTypeSelectionMode || 'Standard',
    selectedPresetId: detail.selectedPresetId,
    truckTypeId: detail.truckTypeId,
    customTruckSpecification: detail.customTruckSpecification,
    bodyTypeId: detail.bodyTypeId,
    trailerTypeId: detail.trailerTypeId,
    requiredTempMinC: detail.requiredTempMinC,
    requiredTempMaxC: detail.requiredTempMaxC,
    tempControlMode: detail.tempControlMode,
    requiresSpecialPermit: detail.requiresSpecialPermit,
    handlingInstructions: detail.handlingInstructions,
    declaredCargoValue: detail.declaredCargoValue,
    declaredCargoCurrencyCode: detail.declaredCargoCurrencyCode,
    isNegotiable: detail.isNegotiable,
    freightPriceAmount: detail.freightPriceAmount,
    loadCurrency: detail.loadCurrency ?? 'YER',
    locations: stops,
  };
}

export function payloadToUpsertRequest(
  payload: LocalDraftPayload,
  idempotencyKey: string | null,
  rowVersion: string | null,
): UpsertLoadDraftRequest {
  const validLocations = payload.locations.filter(
    (s) =>
      Boolean(s.regionId) &&
      (Boolean(s.cityId) ||
        Boolean(s.logisticsHubId) ||
        (s.latitude !== null && s.longitude !== null)),
  );

  return {
    loadSource: 'ShipperLoad',
    bookingModel: payload.bookingModel,
    idempotencyKey,
    shipperReferenceNumber: payload.shipperReferenceNumber,
    primaryCargoCategoryId: payload.primaryCargoCategoryId,
    customCargoCategoryName: payload.customCargoCategoryName,
    weightInputMode: payload.weightInputMode,
    enteredWeightValue: payload.enteredWeightValue,
    preferredWeightUnitId: payload.preferredWeightUnitId,
    estimatedTotalWeightKg: payload.estimatedTotalWeightKg,
    estimatedTotalVolumeCbm: payload.estimatedTotalVolumeCbm,
    pickupWindowStartUtc: payload.pickupWindowStartUtc,
    pickupWindowEndUtc: payload.pickupWindowEndUtc,
    deliveryDeadlineUtc: payload.deliveryDeadlineUtc,
    truckTypeSelectionMode: payload.truckTypeSelectionMode,
    selectedPresetId: payload.selectedPresetId,
    truckTypeId: payload.truckTypeId,
    customTruckSpecification: payload.customTruckSpecification,
    bodyTypeId: payload.bodyTypeId,
    trailerTypeId: payload.trailerTypeId,
    requiredTempMinC: payload.requiredTempMinC,
    requiredTempMaxC: payload.requiredTempMaxC,
    tempControlMode: payload.tempControlMode,
    requiresSpecialPermit: payload.requiresSpecialPermit,
    handlingInstructions: payload.handlingInstructions,
    declaredCargoValue: payload.declaredCargoValue,
    declaredCargoCurrencyCode: payload.declaredCargoCurrencyCode,
    isNegotiable: payload.isNegotiable,
    freightPriceAmount: payload.freightPriceAmount,
    loadCurrency: payload.loadCurrency,
    locations: validLocations.length >= 2 ? validLocations : null,
    rowVersion,
  };
}

export function resolveStopDisplayLabel(
  stop: {
    regionId: string | null;
    cityId: string | null;
    hubId?: string | null;
    logisticsHubId?: string | null;
    customCityName: string | null;
  },
  catalogs: ShipperCatalogBundle | null,
  lang: 'ar' | 'en',
): string {
  const hubId = stop.logisticsHubId ?? stop.hubId ?? null;
  if (hubId && catalogs) {
    const hub = catalogs.geography.logisticsHubs.find((h) => h.hubId === hubId);
    if (hub) return lang === 'en' ? hub.nameEn : hub.nameAr;
  }
  if (stop.customCityName?.trim()) {
    return stop.customCityName.trim();
  }
  if (stop.cityId && catalogs) {
    const city = catalogs.geography.cities.find((c) => c.cityId === stop.cityId);
    if (city && !city.isOtherOption) {
      return lang === 'en' ? city.nameEn : city.nameAr;
    }
  }
  if (stop.regionId && catalogs) {
    const region = catalogs.geography.regions.find(
      (r) => r.regionId === stop.regionId,
    );
    if (region) return lang === 'en' ? region.nameEn : region.nameAr;
  }
  return '—';
}
