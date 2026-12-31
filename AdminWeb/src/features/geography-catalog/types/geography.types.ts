export type GeographyTabKey =
  | 'hierarchy'
  | 'readiness'
  | 'promotions'
  | 'maps-center';

export type DirectoryScopeKey =
  | 'admin-tree'
  | 'cities-directory'
  | 'hubs-directory';

export type GeographyLevel =
  | 'countries'
  | 'regions'
  | 'cities'
  | 'districts'
  | 'logistics-hubs';

export type BoundaryQuality = 'None' | 'Approximate' | 'Exact';
export type VerificationStatus = 'Verified' | 'NeedsReview' | 'Draft';
export type SettlementKind = 'City' | 'TownOrVillage';
export type LocalUnitKind = 'Neighborhood' | 'UzlahOrSector';
export type LogisticsHubKind = 'Port' | 'BorderCrossing' | 'IndustrialZone';
export type AccessPointKind =
  | 'MainGate'
  | 'CargoGate'
  | 'CustomsGate'
  | 'ReceivingDock'
  | 'Other';
export type CustomSuggestionTargetLevel = 'City' | 'District' | 'LogisticsHub';
export type CustomSuggestionStatus =
  | 'Pending'
  | 'Promoted'
  | 'Merged'
  | 'Archived';
export type CoordBucketKind = 'GEO' | 'NONE';

export interface GeographyVersionsMap {
  COUNTRIES?: number;
  REGIONS?: number;
  CITIES?: number;
  DISTRICTS?: number;
  LOGISTICS_HUBS?: number;
  LOGISTICS_HUB_ACCESS_POINTS?: number;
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
  rowVersion?: string;
  primaryRegionLabelAr: string;
  primaryRegionLabelEn: string;
  secondaryRegionLabelAr?: string | null;
  secondaryRegionLabelEn?: string | null;
  boundaryQuality: BoundaryQuality;
  boundaryImportBatchId?: string | null;
  dataSource: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
}

export interface RegionDto {
  regionId: string;
  countryId: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  activeCitiesCount: number;
  rowVersion?: string;
  parentRegionId?: string | null;
  adminLevel: 1 | 2;
  parentAdminLevel?: number | null;
  boundaryQuality: BoundaryQuality;
  boundaryImportBatchId?: string | null;
  dataSource: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  subRegionsCount: number;
  activeHubsCount: number;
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
  rowVersion?: string;
  settlementKind: SettlementKind;
  timeZoneId: string | null;
  dataSource: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  spatialWarning?: string | null;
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
  rowVersion?: string;
  localUnitKind: LocalUnitKind;
  dataSource: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  spatialWarning?: string | null;
}

export interface LogisticsHubDto {
  hubId: string;
  regionId: string;
  cityId?: string | null;
  hubKind: LogisticsHubKind;
  nameAr: string;
  nameEn: string;
  centerLatitude: number;
  centerLongitude: number;
  geofenceRadiusKm: number;
  sortOrder: number;
  isActive: boolean;
  dataSource: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  timeZoneId?: string | null;
  rowVersion?: string;
  spatialWarning?: string | null;
}

export interface LogisticsHubAccessPointDto {
  accessPointId: string;
  hubId: string;
  accessPointKind: AccessPointKind;
  nameAr: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
  truckAccessNotes?: string | null;
  sortOrder: number;
  isActive: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  rowVersion?: string;
}

export interface LogisticsHubAccessPointFormInput {
  accessPointKind: AccessPointKind;
  nameAr: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
  truckAccessNotes?: string | null;
  sortOrder?: number;
  verificationStatus?: VerificationStatus;
  verificationNotes?: string | null;
  rowVersion?: string;
}

export interface CustomLocationSuggestionDto {
  suggestionId: string;
  countryId: string;
  parentRegionId: string;
  parentCityId?: string | null;
  targetLevel: CustomSuggestionTargetLevel;
  enteredName: string;
  coordBucket: CoordBucketKind;
  sampleLatitude?: number | null;
  sampleLongitude?: number | null;
  occurrenceCount: number;
  status: CustomSuggestionStatus;
  resolutionReason?: string | null;
  resolvedCityId?: string | null;
  resolvedDistrictId?: string | null;
  resolvedHubId?: string | null;
  hasMixedCoordAvailability: boolean;
  lastSeenAtUtc: string;
  createdAtUtc: string;
  rowVersion?: string;
  pendingParentCityName?: string | null;
  sampleLandmark?: string | null;
}

export interface CountryCoverageSummaryDto {
  countryId: string;
  isoAlpha2: string;
  nameAr: string;
  nameEn: string;
  boundaryQuality: BoundaryQuality;
  verificationStatus: VerificationStatus;
  regionsLevel1Count: number;
  regionsLevel2Count: number;
  regionsWithBoundaryCount: number;
  verifiedCitiesCount: number;
  verifiedDistrictsCount: number;
  verifiedHubsCount: number;
  needsReviewTotalCount: number;
  pendingSuggestionsCount: number;
}

export interface GeoImportBatchSummaryDto {
  batchId: string;
  sourceName: string;
  sourceVersion: string;
  licenseCode: string;
  attributionText: string;
  scopeNotes?: string | null;
  recordsAffectedCount: number;
  importedAtUtc: string;
}

export interface GeographyCoverageSummaryDto {
  countries: CountryCoverageSummaryDto[];
  recentBatches: GeoImportBatchSummaryDto[];
}

export interface SpatialValidatePreviewRequest {
  countryId: string;
  regionId: string;
  latitude: number;
  longitude: number;
  targetEntityKind: 'City' | 'District' | 'Port' | 'BorderCrossing' | 'IndustrialZone';
}

export interface SpatialValidatePreviewResponse {
  isHardBlocked: boolean;
  hasWarning: boolean;
  warningMessage?: string | null;
  recommendedVerificationStatus: VerificationStatus;
  matchedCountryId?: string | null;
  matchedCountryIso2?: string | null;
  matchedCountryNameAr?: string | null;
  matchedRegionId?: string | null;
  matchedRegionNameAr?: string | null;
  matchedSubRegionId?: string | null;
  matchedSubRegionNameAr?: string | null;
  distanceToAssignedBoundaryMeters?: number | null;
}

export interface BoundaryImportRequest {
  targetLevel: 'Country' | 'Region';
  targetId: string;
  geoJsonGeometry: string;
  boundaryQuality: Exclude<BoundaryQuality, 'None'>;
  sourceName: string;
  sourceVersion: string;
  licenseCode: string;
  attributionText: string;
  scopeNotes?: string | null;
}

export interface BoundaryPreviewGeoJsonDto {
  targetId: string;
  targetLevel: 'Country' | 'Region';
  geoJsonGeometry?: string | null;
}

export interface PromoteCustomSuggestionRequest {
  targetLevel: CustomSuggestionTargetLevel;
  regionId: string;
  cityId?: string | null;
  hubKind?: LogisticsHubKind | null;
  settlementKind?: SettlementKind | null;
  localUnitKind?: LocalUnitKind | null;
  nameAr: string;
  nameEn: string;
  centerLatitude?: number | null;
  centerLongitude?: number | null;
  geofenceRadiusKm?: number | null;
  resolutionReason?: string | null;
  rowVersion?: string | null;
}

export interface MergeCustomSuggestionRequest {
  targetLevel: CustomSuggestionTargetLevel;
  targetEntityId: string;
  resolutionReason: string;
  rowVersion?: string | null;
}

export interface ArchiveCustomSuggestionRequest {
  resolutionReason: string;
  rowVersion?: string | null;
}

export interface CountryFormInput {
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  primaryRegionLabelAr?: string | null;
  primaryRegionLabelEn?: string | null;
  secondaryRegionLabelAr?: string | null;
  secondaryRegionLabelEn?: string | null;
  dataSource?: string | null;
  verificationStatus?: VerificationStatus | null;
  verificationNotes?: string | null;
}

export interface RegionFormInput {
  countryId: string;
  parentRegionId?: string | null;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  dataSource?: string | null;
  verificationStatus?: VerificationStatus | null;
  verificationNotes?: string | null;
}

export interface CityFormInput {
  regionId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
  settlementKind?: SettlementKind | null;
  timeZoneId?: string | null;
  dataSource?: string | null;
  verificationStatus?: VerificationStatus | null;
  verificationNotes?: string | null;
}

export interface DistrictFormInput {
  cityId: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
  localUnitKind?: LocalUnitKind | null;
  dataSource?: string | null;
  verificationStatus?: VerificationStatus | null;
  verificationNotes?: string | null;
}

export interface LogisticsHubFormInput {
  regionId: string;
  cityId?: string | null;
  hubKind: LogisticsHubKind;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
  timeZoneId?: string | null;
  dataSource?: string | null;
  verificationStatus?: VerificationStatus | null;
  verificationNotes?: string | null;
}

export type AnyGeographyRow =
  | CountryDto
  | RegionDto
  | CityDto
  | DistrictDto
  | LogisticsHubDto;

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
    case 'logistics-hubs':
      return (row as LogisticsHubDto).hubId;
  }
}

export type GeoTargetScope = 'Country' | 'Region_L1' | 'Region_L2';
export type GeoPreferenceRole = 'Primary' | 'SecondaryCompare' | 'Fallback' | 'Blocked';
export type GeoBatchWorkflowStatus =
  | 'Fetching'
  | 'ValidationFailed'
  | 'ReadyForReview'
  | 'Approved'
  | 'PartiallyApproved'
  | 'Rejected';
export type GeoRevisionStatus = 'Draft' | 'Rejected' | 'Approved' | 'Superseded';

export interface GeoSourceDto {
  sourceId: string;
  sourceCode: string;
  nameAr: string;
  nameEn: string;
  producerName: string;
  officialUrl: string;
  adapterKey: string;
  dataCategory: string;
  defaultLicenseCode: string;
  licenseUrl?: string | null;
  allowsCommercialUse: boolean;
  hasShareAlike: boolean;
  attributionTemplate: string;
  trustTier: string;
  isActive: boolean;
}

export interface GeoSourceCoverageRuleDto {
  ruleId: string;
  sourceId: string;
  sourceCode: string;
  sourceNameAr: string;
  sourceNameEn: string;
  countryId: string;
  countryIso2: string;
  countryNameAr: string;
  countryNameEn: string;
  externalLevelCode: string;
  externalLevelRank: number;
  targetScope: GeoTargetScope;
  datasetRef: string;
  preferenceRole: GeoPreferenceRole;
  effectiveLicenseCode: string;
  effectiveAllowsCommercial: boolean;
  effectiveHasShareAlike: boolean;
  effectiveAttribution: string;
  notes?: string | null;
  isActive: boolean;
}

export interface GeoSourcesOverviewDto {
  sources: GeoSourceDto[];
  coverageRules: GeoSourceCoverageRuleDto[];
}

export interface UpdateCoverageRuleRequest {
  preferenceRole: GeoPreferenceRole;
  attributionOverride?: string | null;
  notes?: string | null;
  isActive: boolean;
}

export interface FetchBoundaryDraftRequest {
  countryId: string;
  targetScope: GeoTargetScope;
  sourceId: string;
  compareSourceId?: string | null;
  scopeNotes?: string | null;
}

export interface FetchCountryBoundaryDraftRequest {
  countryId: string;
  sourceId: string;
}

export interface FetchBoundaryDraftResponse {
  batchId: string;
  status: GeoBatchWorkflowStatus;
  stagedCount: number;
  unmatchedFeatures: string[];
  compareBatchId?: string | null;
}

export interface BoundaryDraftBatchSummaryDto {
  batchId: string;
  sourceId?: string | null;
  sourceName: string;
  sourceVersion: string;
  countryId?: string | null;
  targetScope?: string | null;
  status: GeoBatchWorkflowStatus;
  licenseCode: string;
  legalReviewRequired: boolean;
  legalReviewNotes?: string | null;
  packageModifiedAtUtc?: string | null;
  geometryAsOfDate?: string | null;
  recordsAffectedCount: number;
  importedAtUtc: string;
  approvedAtUtc?: string | null;
  rejectionReason?: string | null;
}

export interface BoundaryDraftRevisionItemDto {
  revisionId: string;
  targetLevel: 'Country' | 'Region';
  targetId: string;
  targetNameAr: string;
  targetNameEn: string;
  revisionNo: number;
  status: GeoRevisionStatus;
  boundaryQuality: Exclude<BoundaryQuality, 'None'>;
  externalCode?: string | null;
  externalName?: string | null;
  matchMethod?: string | null;
  matchConfidence?: number | null;
  iouScore?: number | null;
  symDiffAreaKm2?: number | null;
  hausdorffDistanceM?: number | null;
  impactedChildrenCount: number;
  isValidGeom: boolean;
  validationSummary?: string | null;
  targetRowVersion?: string | null;
}

export interface BoundaryDraftDetailDto {
  batch: BoundaryDraftBatchSummaryDto;
  revisions: BoundaryDraftRevisionItemDto[];
}

export interface RevisionCompareGeoJsonDto {
  revisionId: string;
  targetLevel: 'Country' | 'Region';
  targetId: string;
  targetNameAr: string;
  targetNameEn: string;
  currentGeoJson?: string | null;
  draftGeoJson?: string | null;
  addedGeoJson?: string | null;
  removedGeoJson?: string | null;
  iouScore?: number | null;
  symDiffAreaKm2?: number | null;
  hausdorffDistanceM?: number | null;
  impactedChildrenCount: number;
}

export interface BoundaryRevisionHistoryDto {
  revisionId: string;
  batchId: string;
  targetLevel: 'Country' | 'Region';
  targetId: string;
  revisionNo: number;
  status: GeoRevisionStatus;
  boundaryQuality: Exclude<BoundaryQuality, 'None'>;
  sourceName: string;
  sourceVersion: string;
  licenseCode: string;
  geometryAsOfDate?: string | null;
  externalCode?: string | null;
  matchMethod?: string | null;
  iouScore?: number | null;
  symDiffAreaKm2?: number | null;
  restoredFromRevisionId?: string | null;
  isGeometryPruned: boolean;
  canRestore: boolean;
  reviewedAtUtc?: string | null;
  reviewNote?: string | null;
  targetRowVersion: string;
}

export function isGeographyRowProtected(
  level: GeographyLevel,
  row: AnyGeographyRow,
): boolean {
  if (level === 'cities') return (row as CityDto).isOtherOption;
  if (level === 'districts') return (row as DistrictDto).isOtherOption;
  return false;
}
