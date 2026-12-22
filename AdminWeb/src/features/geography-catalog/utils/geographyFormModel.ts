import {
  type GeoValidationError,
  type GeographyFormField,
  validateCitySequential,
  validateCountrySequential,
  validateDistrictSequential,
  validateLogisticsHubSequential,
  validateRegionSequential,
} from '../schemas/geographyValidation.ts';
import type { GeographySubmitPayload } from '../services/geographyMutationService.ts';
import type {
  AnyGeographyRow,
  CityDto,
  CityFormInput,
  CountryDto,
  CountryFormInput,
  DistrictDto,
  DistrictFormInput,
  GeographyLevel,
  LocalUnitKind,
  LogisticsHubDto,
  LogisticsHubFormInput,
  LogisticsHubKind,
  RegionDto,
  RegionFormInput,
  SettlementKind,
} from '../types/geography.types.ts';

export interface UnifiedGeoFieldsState {
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  primaryRegionLabelAr: string;
  primaryRegionLabelEn: string;
  secondaryRegionLabelAr: string;
  secondaryRegionLabelEn: string;
  settlementKind: SettlementKind;
  timeZoneId: string;
  localUnitKind: LocalUnitKind;
  hubKind: LogisticsHubKind;
  hubCityId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
}

export type FieldUpdater = <K extends keyof UnifiedGeoFieldsState>(
  key: K,
  val: UnifiedGeoFieldsState[K],
) => void;

export type FieldErrorLookup = (field: GeographyFormField) => string | null;

/** Initializes Create/Edit field values cleanly for every level of the geography hierarchy. */
export function buildInitialGeoFields(
  level: GeographyLevel,
  editingItem: AnyGeographyRow | null,
  prefillName: string | null,
  prefillLat: number | null,
  prefillLng: number | null,
  nextSortOrder: number,
): UnifiedGeoFieldsState {
  const defaults: UnifiedGeoFieldsState = {
    isoAlpha2: '',
    isoAlpha3: '',
    dialCode: level === 'countries' && !editingItem ? '+' : '',
    primaryRegionLabelAr: level === 'countries' && !editingItem ? 'المحافظة' : '',
    primaryRegionLabelEn: level === 'countries' && !editingItem ? 'Governorate' : '',
    secondaryRegionLabelAr: '',
    secondaryRegionLabelEn: '',
    settlementKind: 'City',
    timeZoneId: '',
    localUnitKind: 'Neighborhood',
    hubKind: 'Port',
    hubCityId: '',
    nameAr: prefillName ?? '',
    nameEn: '',
    centerLatitude: prefillLat !== null ? String(prefillLat) : '',
    centerLongitude: prefillLng !== null ? String(prefillLng) : '',
    geofenceRadiusKm:
      level === 'cities' ? '15' : level === 'logistics-hubs' ? '8' : '',
    sortOrder: nextSortOrder,
  };

  if (!editingItem) return defaults;

  if (level === 'countries') {
    const c = editingItem as CountryDto;
    return {
      ...defaults,
      isoAlpha2: c.isoAlpha2,
      isoAlpha3: c.isoAlpha3,
      dialCode: c.dialCode,
      primaryRegionLabelAr: c.primaryRegionLabelAr ?? '',
      primaryRegionLabelEn: c.primaryRegionLabelEn ?? '',
      secondaryRegionLabelAr: c.secondaryRegionLabelAr ?? '',
      secondaryRegionLabelEn: c.secondaryRegionLabelEn ?? '',
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      sortOrder: c.sortOrder,
    };
  }

  if (level === 'regions') {
    const r = editingItem as RegionDto;
    return { ...defaults, nameAr: r.nameAr, nameEn: r.nameEn, sortOrder: r.sortOrder };
  }

  if (level === 'cities') {
    const city = editingItem as CityDto;
    return {
      ...defaults,
      settlementKind: city.settlementKind ?? 'City',
      timeZoneId: city.timeZoneId ?? '',
      nameAr: city.nameAr,
      nameEn: city.nameEn,
      centerLatitude: String(city.centerLatitude),
      centerLongitude: String(city.centerLongitude),
      geofenceRadiusKm: String(city.geofenceRadiusKm),
      sortOrder: city.sortOrder,
    };
  }

  if (level === 'logistics-hubs') {
    const hub = editingItem as LogisticsHubDto;
    return {
      ...defaults,
      hubKind: hub.hubKind,
      timeZoneId: hub.timeZoneId ?? '',
      hubCityId: hub.cityId ?? '',
      nameAr: hub.nameAr,
      nameEn: hub.nameEn,
      centerLatitude: String(hub.centerLatitude),
      centerLongitude: String(hub.centerLongitude),
      geofenceRadiusKm: String(hub.geofenceRadiusKm),
      sortOrder: hub.sortOrder,
    };
  }

  const dist = editingItem as DistrictDto;
  return {
    ...defaults,
    localUnitKind: dist.localUnitKind ?? 'Neighborhood',
    nameAr: dist.nameAr,
    nameEn: dist.nameEn,
    centerLatitude: dist.centerLatitude !== null ? String(dist.centerLatitude) : '',
    centerLongitude: dist.centerLongitude !== null ? String(dist.centerLongitude) : '',
    geofenceRadiusKm:
      dist.geofenceRadiusKm !== null ? String(dist.geofenceRadiusKm) : '',
    sortOrder: dist.sortOrder,
  };
}

/** Validates fields sequentially and builds a typed submission payload for the active geography level. */
export function buildValidatedGeoPayload(params: {
  level: GeographyLevel;
  form: UnifiedGeoFieldsState;
  isCreate: boolean;
  editingItem: AnyGeographyRow | null;
  parentCountryId: string | null;
  parentRegionId: string | null;
  parentL1Region?: RegionDto | null;
  parentCity: CityDto | null;
  spatialHardBlocked: boolean;
}): { payload?: GeographySubmitPayload; error?: GeoValidationError } {
  const {
    level,
    form,
    isCreate,
    editingItem,
    parentCountryId,
    parentRegionId,
    parentL1Region,
    parentCity,
    spatialHardBlocked,
  } = params;

  if (level === 'countries') {
    const payload: CountryFormInput = {
      isoAlpha2: form.isoAlpha2.trim().toUpperCase(),
      isoAlpha3: form.isoAlpha3.trim().toUpperCase(),
      dialCode: form.dialCode.trim(),
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      sortOrder: form.sortOrder,
      primaryRegionLabelAr: form.primaryRegionLabelAr.trim() || null,
      primaryRegionLabelEn: form.primaryRegionLabelEn.trim() || null,
      secondaryRegionLabelAr: form.secondaryRegionLabelAr.trim() || null,
      secondaryRegionLabelEn: form.secondaryRegionLabelEn.trim() || null,
    };
    const error = validateCountrySequential(payload, isCreate);
    return error ? { error } : { payload: { level: 'countries', payload } };
  }

  if (level === 'regions') {
    const payload: RegionFormInput = {
      countryId: parentCountryId ?? '',
      parentRegionId: isCreate
        ? (parentL1Region?.regionId ?? null)
        : ((editingItem as RegionDto | null)?.parentRegionId ?? null),
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      sortOrder: form.sortOrder,
    };
    const error = validateRegionSequential(payload);
    return error ? { error } : { payload: { level: 'regions', payload } };
  }

  if (level === 'cities') {
    const payload: CityFormInput = {
      regionId: parentRegionId ?? '',
      settlementKind: form.settlementKind,
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      centerLatitude: form.centerLatitude.trim(),
      centerLongitude: form.centerLongitude.trim(),
      geofenceRadiusKm: form.geofenceRadiusKm.trim(),
      sortOrder: form.sortOrder,
      timeZoneId: form.timeZoneId.trim() || null,
    };
    const error = validateCitySequential(payload);
    if (error) return { error };
    if (spatialHardBlocked) {
      return {
        error: { field: 'centerLatitude', messageKey: 'spatial.hardBlockedFallback' },
      };
    }
    return { payload: { level: 'cities', payload } };
  }

  if (level === 'logistics-hubs') {
    const payload: LogisticsHubFormInput = {
      regionId: parentRegionId ?? '',
      cityId: form.hubCityId.trim() || null,
      hubKind: form.hubKind,
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      centerLatitude: form.centerLatitude.trim(),
      centerLongitude: form.centerLongitude.trim(),
      geofenceRadiusKm: form.geofenceRadiusKm.trim(),
      sortOrder: form.sortOrder,
      timeZoneId: form.timeZoneId.trim() || null,
    };
    const error = validateLogisticsHubSequential(payload);
    if (error) return { error };
    if (spatialHardBlocked) {
      return {
        error: { field: 'centerLatitude', messageKey: 'spatial.hardBlockedFallback' },
      };
    }
    return { payload: { level: 'logistics-hubs', payload } };
  }

  const payload: DistrictFormInput = {
    cityId: parentCity?.cityId ?? '',
    localUnitKind: form.localUnitKind,
    nameAr: form.nameAr.trim(),
    nameEn: form.nameEn.trim(),
    centerLatitude: form.centerLatitude.trim(),
    centerLongitude: form.centerLongitude.trim(),
    geofenceRadiusKm: form.geofenceRadiusKm.trim(),
    sortOrder: form.sortOrder,
  };
  const error = validateDistrictSequential(payload);
  if (error) return { error };
  if (spatialHardBlocked) {
    return {
      error: { field: 'centerLatitude', messageKey: 'spatial.hardBlockedFallback' },
    };
  }
  return { payload: { level: 'districts', payload } };
}
