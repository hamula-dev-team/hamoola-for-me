export interface GeographyVersionsDto {
  countries: number;
  regions: number;
  cities: number;
  districts: number;
  logisticsHubs: number;
}

export interface SyncCountryItemDto {
  countryId: string;
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  primaryRegionLabelAr: string;
  primaryRegionLabelEn: string;
  secondaryRegionLabelAr: string | null;
  secondaryRegionLabelEn: string | null;
}

export interface SyncRegionItemDto {
  regionId: string;
  countryId: string;
  nameAr: string;
  nameEn: string;
  normalizedSearchText: string;
  sortOrder: number;
  parentRegionId: string | null;
  adminLevel: number;
}

export interface SyncCityItemDto {
  cityId: string;
  regionId: string;
  nameAr: string;
  nameEn: string;
  normalizedSearchText: string;
  centerLatitude: number;
  centerLongitude: number;
  geofenceRadiusKm: number;
  isOtherOption: boolean;
  sortOrder: number;
  settlementKind: string;
  timeZoneId?: string | null;
}

export interface SyncDistrictItemDto {
  districtId: string;
  cityId: string;
  nameAr: string;
  nameEn: string;
  normalizedSearchText: string;
  centerLatitude: number | null;
  centerLongitude: number | null;
  geofenceRadiusKm: number | null;
  isOtherOption: boolean;
  sortOrder: number;
  localUnitKind: string;
}

export interface SyncLogisticsHubItemDto {
  hubId: string;
  regionId: string;
  cityId: string | null;
  hubKind: string;
  nameAr: string;
  nameEn: string;
  normalizedSearchText: string;
  centerLatitude: number;
  centerLongitude: number;
  geofenceRadiusKm: number;
  sortOrder: number;
  timeZoneId?: string | null;
}

export interface GeographySyncResponseDto {
  upToDate: boolean;
  versions: GeographyVersionsDto;
  countries: SyncCountryItemDto[] | null;
  regions: SyncRegionItemDto[] | null;
  cities: SyncCityItemDto[] | null;
  districts: SyncDistrictItemDto[] | null;
  logisticsHubs: SyncLogisticsHubItemDto[] | null;
}

export interface VehicleVersionsDto {
  presets: number;
  trucks: number;
  bodies: number;
  trailers: number;
  handling: number;
}

export interface TruckTypeDto {
  truckTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: string;
  requiresCustomDescription: boolean;
  defaultMinPayloadTons: number;
  defaultMaxPayloadTons: number;
  axleCount: number | null;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface BodyTypeDto {
  bodyTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface TrailerTypeDto {
  trailerTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  equivalentBodyTypeId: string | null;
  requiresTemperatureControl?: boolean;
  standardLengthFeet: number | null;
  maxPayloadTons: number;
  iconKey: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface HandlingRequirementDto {
  requirementId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  appliesToAllVehicles: boolean;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  compatibleBodyTypeIds: string[];
  compatibleTrailerTypeIds?: string[];
  mandatoryBodyTypeIds?: string[];
  mandatoryTrailerTypeIds?: string[];
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface VehiclePresetDto {
  presetId: string;
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: string;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  visibleToIndividualShipper: boolean;
  iconKey: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface PublicVehicleCatalogSyncResponse {
  versions: VehicleVersionsDto;
  fullSyncRequired: boolean;
  presets: VehiclePresetDto[] | null;
  trucks: TruckTypeDto[] | null;
  bodies: BodyTypeDto[] | null;
  trailers: TrailerTypeDto[] | null;
  handling: HandlingRequirementDto[] | null;
}

export interface CurrencyDto {
  currencyCode: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  decimalPlaces: number;
  minFreightAmount: number;
  minTopupAmount: number;
  isAllowedForFreight: boolean;
  isAllowedForCargoValue: boolean;
  sortOrder: number;
  isActive: boolean;
  rowVersion: string;
}

export interface PublicCurrenciesSyncResponse {
  version: number;
  fullSyncRequired: boolean;
  currencies: CurrencyDto[] | null;
}

export interface PublicCommissionRateDto {
  actorRoleCode: string;
  ownerCommissionRate: number;
  /** Null when governance commission policy could not be fetched (never silently default to 0). */
  providerCommissionRate: number | null;
}

export interface PublicGovernanceLimitsDto {
  maxCargoPhotosPerLoad: number;
  maxSupportingDocsPerLoad: number;
  maxCargoPhotoSizeMb: number;
  maxSupportingDocSizeMb: number;
}

export interface PublicAudiencePolicyDto {
  code: string;
  nameAr: string;
  nameEn: string;
  allowedForOutboundPartner: boolean;
  isDefaultForOutboundPartner: boolean;
  isActive: boolean;
}

export interface PublicGovernanceSyncResponse {
  settingsVersion: number;
  commissionRates?: PublicCommissionRateDto[] | null;
  limits?: PublicGovernanceLimitsDto | null;
  audiencePolicies?: PublicAudiencePolicyDto[] | null;
}

export interface CargoCategoryDto {
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  isRestrictedOrHazardous: boolean;
  isPhotoRequired: boolean;
  sortOrder: number;
  isActive: boolean;
  visibleToTransportPartner?: boolean;
}

export interface PackagingUnitDto {
  packagingUnitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface DocumentTypeDto {
  documentTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface MeasurementUnitDto {
  unitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  unitCategory: string;
  conversionFactorToBase: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PublicCargoCatalogSyncResponse {
  fullSyncRequired: boolean;
  cargoCategories: CargoCategoryDto[] | null;
  packagingUnits?: PackagingUnitDto[] | null;
  measurementUnits?: MeasurementUnitDto[] | null;
  documentTypes?: DocumentTypeDto[] | null;
}

export interface PartnerCatalogBundle {
  countries: SyncCountryItemDto[];
  regions: SyncRegionItemDto[];
  cities: SyncCityItemDto[];
  districts: SyncDistrictItemDto[];
  logisticsHubs: SyncLogisticsHubItemDto[];
  cargoCategories: CargoCategoryDto[];
  packagingUnits?: PackagingUnitDto[];
  measurementUnits?: MeasurementUnitDto[];
  documentTypes?: DocumentTypeDto[];
  presets?: VehiclePresetDto[];
  trucks: TruckTypeDto[];
  bodies: BodyTypeDto[];
  trailers: TrailerTypeDto[];
  handling?: HandlingRequirementDto[];
  currencies: CurrencyDto[];
  audiencePolicies?: PublicAudiencePolicyDto[];
  /** Null when governance commission policy could not be fetched (never silently default to 0). */
  providerCommissionRate?: number | null;
  attachmentLimits?: {
    maxPhotos: number;
    maxDocs: number;
    maxPhotoSizeMb: number;
    maxDocSizeMb: number;
  };
}
