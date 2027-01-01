import type {
  CityFormInput,
  CountryFormInput,
  DistrictFormInput,
  LogisticsHubFormInput,
  RegionFormInput,
} from '../types/geography.types.ts';

export type GeographyFormField =
  | 'isoAlpha2'
  | 'isoAlpha3'
  | 'dialCode'
  | 'cityId'
  | 'nameAr'
  | 'nameEn'
  | 'hubKind'
  | 'centerLatitude'
  | 'centerLongitude'
  | 'geofenceRadiusKm'
  | 'sortOrder'
  | 'targetEntityId'
  | 'resolutionReason';

export interface GeoValidationError {
  field: GeographyFormField;
  messageKey: string;
}

const ISO2_REGEX = /^[A-Z]{2}$/;
const ISO3_REGEX = /^[A-Z]{3}$/;
const DIAL_CODE_REGEX = /^\+\d{1,5}$/;

function validateNamesAndSort(
  nameAr: string,
  nameEn: string,
  sortOrder: number,
): GeoValidationError | null {
  if (!nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

function validateRequiredPointAndRadius(
  centerLatitude: string,
  centerLongitude: string,
  geofenceRadiusKm: string,
  sortOrder: number,
): GeoValidationError | null {
  const lat = Number(centerLatitude);
  if (!centerLatitude.trim() || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { field: 'centerLatitude', messageKey: 'validation.latitudeRange' };
  }
  const lng = Number(centerLongitude);
  if (!centerLongitude.trim() || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { field: 'centerLongitude', messageKey: 'validation.longitudeRange' };
  }
  const radius = Number(geofenceRadiusKm);
  if (!geofenceRadiusKm.trim() || !Number.isFinite(radius) || radius <= 0) {
    return { field: 'geofenceRadiusKm', messageKey: 'validation.radiusPositive' };
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

export function validateCountrySequential(
  input: CountryFormInput,
  isCreate: boolean,
): GeoValidationError | null {
  if (isCreate) {
    if (!ISO2_REGEX.test(input.isoAlpha2.trim())) {
      return { field: 'isoAlpha2', messageKey: 'validation.isoAlpha2Invalid' };
    }
    if (!ISO3_REGEX.test(input.isoAlpha3.trim())) {
      return { field: 'isoAlpha3', messageKey: 'validation.isoAlpha3Invalid' };
    }
  }
  if (!DIAL_CODE_REGEX.test(input.dialCode.trim())) {
    return { field: 'dialCode', messageKey: 'validation.dialCodeInvalid' };
  }
  return validateNamesAndSort(input.nameAr, input.nameEn, input.sortOrder);
}

export function validateRegionSequential(
  input: RegionFormInput,
): GeoValidationError | null {
  return validateNamesAndSort(input.nameAr, input.nameEn, input.sortOrder);
}

export function validateCitySequential(
  input: CityFormInput,
): GeoValidationError | null {
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  return validateRequiredPointAndRadius(
    input.centerLatitude,
    input.centerLongitude,
    input.geofenceRadiusKm,
    input.sortOrder,
  );
}

export function validateLogisticsHubSequential(
  input: LogisticsHubFormInput,
): GeoValidationError | null {
  if (!input.hubKind) {
    return { field: 'hubKind', messageKey: 'validation.hubKindRequired' };
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  return validateRequiredPointAndRadius(
    input.centerLatitude,
    input.centerLongitude,
    input.geofenceRadiusKm,
    input.sortOrder,
  );
}

export function validateDistrictSequential(
  input: DistrictFormInput,
): GeoValidationError | null {
  if (!input.cityId.trim()) {
    return { field: 'cityId', messageKey: 'validation.parentCityRequired' };
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }

  const hasLat = input.centerLatitude.trim() !== '';
  const hasLng = input.centerLongitude.trim() !== '';
  if (hasLat !== hasLng) {
    return {
      field: hasLat ? 'centerLongitude' : 'centerLatitude',
      messageKey: 'validation.coordsPairRequired',
    };
  }

  if (hasLat && hasLng) {
    const lat = Number(input.centerLatitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return {
        field: 'centerLatitude',
        messageKey: 'validation.latitudeRange',
      };
    }
    const lng = Number(input.centerLongitude);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return {
        field: 'centerLongitude',
        messageKey: 'validation.longitudeRange',
      };
    }
  }

  if (input.geofenceRadiusKm.trim() !== '') {
    const radius = Number(input.geofenceRadiusKm);
    if (!Number.isFinite(radius) || radius <= 0) {
      return {
        field: 'geofenceRadiusKm',
        messageKey: 'validation.radiusPositive',
      };
    }
  }

  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}
