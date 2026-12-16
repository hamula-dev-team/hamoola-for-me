export type GeographyTabKey = 'hierarchy' | 'promotions';

export type GeographyLevel = 'countries' | 'regions' | 'cities' | 'districts';

export interface GeographyVersionsMap {
  COUNTRIES?: number;
  REGIONS?: number;
  CITIES?: number;
  DISTRICTS?: number;
}

export interface CountryDto {
  countryId: string;
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  regionsCount: number;
  activeCitiesCount: number;
  xmin?: string;
}

export interface RegionDto {
  regionId: string;
  countryId: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  activeCitiesCount: number;
  xmin?: string;
}

export interface CityDto {
  cityId: string;
  regionId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: number;
  centerLongitude: number;
  geofenceRadiusKm: number;
  isOtherOption: boolean;
  sortOrder: number;
  isActive: boolean;
  districtsCount: number;
  xmin?: string;
}

export interface DistrictDto {
  districtId: string;
  cityId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: number | null;
  centerLongitude: number | null;
  geofenceRadiusKm: number | null;
  isOtherOption: boolean;
  sortOrder: number;
  isActive: boolean;
  xmin?: string;
}

export interface CustomLocationSuggestionDto {
  suggestionId: string;
  enteredName: string;
  targetLevel: 'City' | 'District';
  countryId: string;
  countryNameAr: string;
  countryNameEn: string;
  regionId: string;
  regionNameAr: string;
  regionNameEn: string;
  cityId?: string | null;
  cityNameAr?: string | null;
  cityNameEn?: string | null;
  occurrenceCount: number;
  lastSeenAtUtc: string;
  status: 'Pending' | 'Promoted' | 'Archived';
}

export interface CountryFormInput {
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
}

export interface RegionFormInput {
  countryId: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
}

export interface CityFormInput {
  regionId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
}

export interface DistrictFormInput {
  cityId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
}

export type AnyGeographyRow = CountryDto | RegionDto | CityDto | DistrictDto;

export function getGeographyRowId(
  level: GeographyLevel,
  row: AnyGeographyRow,
): string {
  switch (level) {
    case 'countries':
      return (row as CountryDto).countryId;
    case 'regions':
      return (row as RegionDto).regionId;
    case 'cities':
      return (row as CityDto).cityId;
    case 'districts':
      return (row as DistrictDto).districtId;
  }
}

export function isGeographyRowProtected(
  level: GeographyLevel,
  row: AnyGeographyRow,
): boolean {
  if (level === 'cities') return (row as CityDto).isOtherOption;
  if (level === 'districts') return (row as DistrictDto).isOtherOption;
  return false;
}
