import type {
  LocalDraftItemPayload,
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
    suggestPublicLocation: false,
    publicSuggestionLandmark: null,
    publicSuggestionLatitude: null,
    publicSuggestionLongitude: null,
    citySuggestionLandmark: null,
    citySuggestionLatitude: null,
    citySuggestionLongitude: null,
    citySuggestionRequestId: null,
    citySuggestionSent: false,
    districtSuggestionLandmark: null,
    districtSuggestionLatitude: null,
    districtSuggestionLongitude: null,
    districtSuggestionRequestId: null,
    districtSuggestionSent: false,
    facilityName: null,
    addressLine: null,
    locationLandmarkNotes: null,
    windowStartUtc: null,
    windowEndUtc: null,
    contactName: null,
    contactPhone: null,
  };
}

export function createDefaultLoadItem(
  itemOrder: number,
  defaultPackagingUnitId: string | null = null,
): LocalDraftItemPayload {
  return {
    itemOrder,
    cargoItemTypeId: null,
    pickupLocationId: null,
    dropoffLocationId: null,
    itemDescription: null,
    quantity: null,
    packagingUnitId: defaultPackagingUnitId,
    customPackagingUnitName: null,
    unitWeightKg: null,
    lengthCm: null,
    widthCm: null,
    heightCm: null,
    unitVolumeCbm: null,
    isStackable: true,
    notes: null,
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
    items: [],
    handlingRequirements: [],
  };
}

export const CLEAR_DISTRICT_SUGGESTION_PATCH = {
  districtId: null,
  customDistrictName: null,
  districtSuggestionLandmark: null,
  districtSuggestionLatitude: null,
  districtSuggestionLongitude: null,
  districtSuggestionRequestId: null,
  districtSuggestionSent: false,
} as const;

export function clearDependentDistrictSuggestion(
  stop: LocalDraftStopPayload,
  nextHasPendingCity: boolean,
): LocalDraftStopPayload {
  return {
    ...stop,
    ...CLEAR_DISTRICT_SUGGESTION_PATCH,
    ...(nextHasPendingCity
      ? {}
      : {
          publicSuggestionLandmark: null,
          publicSuggestionLatitude: null,
          publicSuggestionLongitude: null,
        }),
    suggestPublicLocation: nextHasPendingCity,
  };
}

export function normalizeSuggestionScopeName(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function buildSuggestionScopeKey(params: {
  stopIndex: number;
  countryId: string;
  regionId: string;
  target: 'City' | 'District';
  name: string;
  parentCityId?: string | null;
  pendingParentCityName?: string | null;
}): string {
  const normName = normalizeSuggestionScopeName(params.name);
  const effCityId = params.target === 'District' ? (params.parentCityId ?? '') : '';
  const effPendingCity =
    params.target === 'District' && !params.parentCityId
      ? normalizeSuggestionScopeName(params.pendingParentCityName)
      : '';
  return [
    params.stopIndex,
    params.countryId || '',
    params.regionId || '',
    effCityId,
    effPendingCity,
    params.target,
    normName,
  ].join('|');
}

export function payloadFromLoadDetail(detail: LoadDetailDto): LocalDraftPayload {
  const mappedStops: LocalDraftStopPayload[] = [...detail.locations]
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .map((s) => ({
      locationType: s.locationType,
      sequenceOrder: s.sequenceOrder,
      regionId: s.regionId ?? '',
      cityId: s.cityId,
      logisticsHubId: s.logisticsHubId,
      logisticsHubAccessPointId: (s as { logisticsHubAccessPointId?: string | null }).logisticsHubAccessPointId ?? null,
      districtId: s.districtId,
      customCityName: s.customCityName,
      customDistrictName: s.customDistrictName,
      latitude: s.latitude,
      longitude: s.longitude,
      coordinatePrecision: s.coordinatePrecision,
      suggestPublicLocation: s.suggestPublicLocation ?? false,
      publicSuggestionLandmark: s.publicSuggestionLandmark ?? null,
      publicSuggestionLatitude: s.publicSuggestionLatitude ?? null,
      publicSuggestionLongitude: s.publicSuggestionLongitude ?? null,
      citySuggestionLandmark: s.citySuggestionLandmark ?? null,
      citySuggestionLatitude: s.citySuggestionLatitude ?? null,
      citySuggestionLongitude: s.citySuggestionLongitude ?? null,
      citySuggestionRequestId: s.citySuggestionRequestId ?? null,
      citySuggestionSent: s.citySuggestionSent ?? false,
      districtSuggestionLandmark: s.districtSuggestionLandmark ?? null,
      districtSuggestionLatitude: s.districtSuggestionLatitude ?? null,
      districtSuggestionLongitude: s.districtSuggestionLongitude ?? null,
      districtSuggestionRequestId: s.districtSuggestionRequestId ?? null,
      districtSuggestionSent: s.districtSuggestionSent ?? false,
      facilityName: s.facilityName,
      addressLine: s.addressLine,
      locationLandmarkNotes: s.locationLandmarkNotes,
      windowStartUtc: s.windowStartUtc,
      windowEndUtc: s.windowEndUtc,
      contactName: s.contactName,
      contactPhone: s.contactPhone,
    }));

  let stops: LocalDraftStopPayload[];
  if (mappedStops.length === 0) {
    stops = [createDefaultStop('Pickup', 1), createDefaultStop('Dropoff', 2)];
  } else if (mappedStops.length === 1) {
    const only = mappedStops[0];
    if (only.locationType === 'Pickup') {
      stops = [
        only,
        createDefaultStop('Dropoff', Math.max(only.sequenceOrder + 1, 2)),
      ];
    } else {
      const normalizedDropoff =
        only.sequenceOrder === 1 ? { ...only, sequenceOrder: 2 } : only;
      stops = [createDefaultStop('Pickup', 1), normalizedDropoff];
    }
  } else {
    stops = mappedStops;
  }

  const items: LocalDraftItemPayload[] = (detail.items ?? []).map((item) => ({
    itemOrder: item.itemOrder,
    cargoItemTypeId: item.cargoItemTypeId ?? null,
    pickupLocationId: item.pickupLocationId,
    dropoffLocationId: item.dropoffLocationId,
    itemDescription: item.itemDescription,
    quantity: item.quantity,
    packagingUnitId: item.packagingUnitId,
    customPackagingUnitName: item.customPackagingUnitName,
    unitWeightKg: item.unitWeightKg,
    lengthCm: item.lengthCm,
    widthCm: item.widthCm,
    heightCm: item.heightCm,
    unitVolumeCbm: item.unitVolumeCbm,
    isStackable: item.isStackable,
    notes: item.notes,
  }));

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
    draftAudience: detail.draftAudience ?? null,
    loadCurrency: detail.loadCurrency ?? 'YER',
    locations: stops,
    items,
    handlingRequirements: (detail.handlingRequirements ?? []).map((h) => ({
      requirementId: h.requirementId,
      isMandatory: h.isMandatory,
      customDescription: h.customDescription ?? null,
    })),
  };
}

export function payloadToUpsertRequest(
  payload: LocalDraftPayload,
  idempotencyKey: string | null,
  rowVersion: string | null,
  draftAudience: LocalDraftPayload['draftAudience'] = payload.draftAudience,
): UpsertLoadDraftRequest {
  const validLocations = payload.locations.filter((s) => {
    const hasExactPin = s.latitude !== null && s.longitude !== null;
    if (hasExactPin && !s.cityId && !s.logisticsHubId) return true;
    return (
      Boolean(s.cityId) ||
      Boolean(s.logisticsHubId) ||
      hasExactPin ||
      Boolean(s.customCityName?.trim()) ||
      Boolean(s.customDistrictName?.trim()) ||
      Boolean(s.regionId)
    );
  });

  const normalizedItems = (payload.items ?? [])
    .filter(
      (item) =>
        Boolean(item.itemDescription?.trim()) ||
        item.quantity !== null ||
        Boolean(item.packagingUnitId) ||
        item.unitWeightKg !== null ||
        item.lengthCm !== null ||
        item.widthCm !== null ||
        item.heightCm !== null ||
        Boolean(item.notes?.trim()),
    )
    .map((item, idx) => ({
      itemOrder: idx + 1,
      cargoItemTypeId: item.cargoItemTypeId ?? null,
      pickupLocationId: item.pickupLocationId,
      dropoffLocationId: item.dropoffLocationId,
      itemDescription: item.itemDescription?.trim() || null,
      quantity: item.quantity,
      packagingUnitId: item.packagingUnitId,
      customPackagingUnitName: item.customPackagingUnitName?.trim() || null,
      unitWeightKg: item.unitWeightKg,
      lengthCm: item.lengthCm,
      widthCm: item.widthCm,
      heightCm: item.heightCm,
      unitVolumeCbm: item.unitVolumeCbm,
      isStackable: item.isStackable,
      notes: item.notes?.trim() || null,
    }));

  const itemizedTotalWeight = normalizedItems.reduce((acc, item) => {
    if (item.quantity && item.quantity > 0 && item.unitWeightKg && item.unitWeightKg > 0) {
      return acc + item.quantity * item.unitWeightKg;
    }
    return acc;
  }, 0);

  const isItemizedMode = payload.weightInputMode === 'ItemizedWeightRequired';

  return {
    loadSource: 'ShipperLoad',
    bookingModel: payload.bookingModel,
    idempotencyKey,
    shipperReferenceNumber: payload.shipperReferenceNumber,
    primaryCargoCategoryId: payload.primaryCargoCategoryId,
    customCargoCategoryName: payload.customCargoCategoryName,
    weightInputMode: payload.weightInputMode,
    enteredWeightValue: isItemizedMode ? null : payload.enteredWeightValue,
    preferredWeightUnitId: isItemizedMode ? null : payload.preferredWeightUnitId,
    estimatedTotalWeightKg: isItemizedMode
      ? itemizedTotalWeight > 0
        ? Number(itemizedTotalWeight.toFixed(2))
        : null
      : payload.estimatedTotalWeightKg,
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
    draftAudience,
    loadCurrency: payload.loadCurrency,
    locations: validLocations.length > 0 ? validLocations : null,
    items: normalizedItems,
    handlingRequirements: (payload.handlingRequirements ?? []).map((h) => ({
      requirementId: h.requirementId,
      isMandatory: h.isMandatory,
      customDescription: h.customDescription?.trim() || null,
    })),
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
