export interface SyncCountryItem {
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

export interface SyncRegionItem {
  regionId: string;
  countryId: string;
  nameAr: string;
  nameEn: string;
  normalizedSearchText: string;
  sortOrder: number;
  parentRegionId: string | null;
  adminLevel: number;
}

export interface SyncCityItem {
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
}

export interface SyncDistrictItem {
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

export interface SyncLogisticsHubItem {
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
}

export interface SyncLogisticsHubAccessPointItem {
  accessPointId: string;
  hubId: string;
  accessPointKind: string;
  nameAr: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
  sortOrder: number;
}

export interface CachedGeographyCatalog {
  countries: SyncCountryItem[];
  regions: SyncRegionItem[];
  cities: SyncCityItem[];
  districts: SyncDistrictItem[];
  logisticsHubs: SyncLogisticsHubItem[];
  logisticsHubAccessPoints?: SyncLogisticsHubAccessPointItem[];
}

export interface PublicSpatialResolveDto {
  matchedInCatalog: boolean;
  latitude: number;
  longitude: number;
  country: {
    countryId: string;
    isoAlpha2: string;
    nameAr: string;
    nameEn: string;
    primaryRegionLabelAr: string;
    primaryRegionLabelEn: string;
    secondaryRegionLabelAr: string | null;
    secondaryRegionLabelEn: string | null;
  } | null;
  primaryRegion: {
    regionId: string;
    nameAr: string;
    nameEn: string;
    adminLevel: number;
  } | null;
  subRegion: {
    regionId: string;
    nameAr: string;
    nameEn: string;
    adminLevel: number;
  } | null;
  nearestCity: {
    cityId: string;
    regionId: string;
    nameAr: string;
    nameEn: string;
    distanceKm: number;
  } | null;
  nearbyHubs: Array<{
    hubId: string;
    regionId: string;
    cityId: string | null;
    hubKind: string;
    nameAr: string;
    nameEn: string;
    distanceKm: number;
  }>;
}

export interface CargoCategoryItem {
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  visibleToIndividualShipper: boolean;
  requiresCustomDescription: boolean;
  isRestrictedOrHazardous: boolean;
  isPhotoRequired?: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface PackagingUnitItem {
  packagingUnitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
}

export interface DocumentTypeItem {
  documentTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresCustomDescription: boolean;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface LoadDispatchDocumentItemDto {
  documentTypeId: string;
  documentTypeCode: string;
  documentTypeNameAr: string;
  documentTypeNameEn: string;
  requirementStage: 'Recommended' | 'RequiredBeforePublish' | 'RequiredBeforeDispatch';
  triggerKind: string;
  notesAr?: string | null;
  notesEn?: string | null;
  status: 'Satisfied' | 'Missing' | 'Quarantined' | 'PendingScan';
  responsibleParty: string;
  visibleToIndividualShipper: boolean;
  attachmentId?: string | null;
  originalFileName?: string | null;
  customDocumentTypeName?: string | null;
  scanStatus?: string | null;
  legalHoldActive: boolean;
  quarantinedReason?: string | null;
  canUpload: boolean;
  canReplace: boolean;
  requiresCustomDescription?: boolean;
}

export interface LoadDispatchDocumentsDto {
  loadId: string;
  loadStatus: string;
  loadRowVersion: string;
  isReadyForDispatch: boolean;
  evaluationSource: 'PublishSnapshot' | 'LegacyNoSnapshot' | string;
  snapshotCycleNumber?: number | null;
  canUploadOrReplace: boolean;
  items: LoadDispatchDocumentItemDto[];
}

export interface MeasurementUnitItem {
  unitId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  unitCategory: string;
  conversionFactorToBase: number;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface CargoItemTypeItem {
  cargoItemTypeId: string;
  cargoCategoryId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  hsCodePrefix?: string | null;
  advisoryNotesAr?: string | null;
  advisoryNotesEn?: string | null;
  visibleToIndividualShipper: boolean;
  visibleToCommercialShipper: boolean;
  isRestrictedOrHazardous: boolean;
  requiresSpecialHandlingNotice: boolean;
  sortOrder: number;
  isActive: boolean;
  aliases?: string[] | null;
}

export interface CargoItemSuggestionCheckResult {
  duplicateFound: boolean;
  suggestionId: string | null;
  proposedName: string | null;
  status: string | null;
  occurrenceCount: number | null;
  matchKind?: 'ExistingItem' | 'ActiveSuggestion' | 'RejectedSuggestion' | 'AppealSubmitted' | 'Created' | null;
  matchedItemTypeId?: string | null;
  matchedItemNameAr?: string | null;
  matchedItemNameEn?: string | null;
  adminResolutionNote?: string | null;
  lastRejectedAtUtc?: string | null;
  cooldownActive?: boolean;
  cooldownDaysRemaining?: number;
  followedByCaller?: boolean;
}

export interface MyCargoItemSuggestionDto {
  suggestionId: string;
  cargoCategoryId: string;
  proposedName: string;
  shortDescription?: string | null;
  status:
    | 'Pending'
    | 'NeedsClarification'
    | 'Approved'
    | 'MatchedExisting'
    | 'Rejected'
    | 'ReferredToSafety'
    | 'Withdrawn';
  matchedItemTypeId?: string | null;
  matchedItemNameAr?: string | null;
  matchedItemNameEn?: string | null;
  adminResolutionNote?: string | null;
  isFollower: boolean;
  appealCount: number;
  firstSeenAtUtc: string;
  lastSeenAtUtc: string;
  lastRejectedAtUtc?: string | null;
  lastClarificationReply?: string | null;
  lastClarifiedAtUtc?: string | null;
  canWithdraw?: boolean;
  canHide?: boolean;
}

export type DocumentTriggerKind =
  | 'CargoCategory'
  | 'CargoHazardous'
  | 'PortPickup'
  | 'SpecialPermit'
  | 'TemperatureControl'
  | 'BodyType'
  | 'TrailerType';

export type DocumentRequirementStage =
  | 'Recommended'
  | 'RequiredBeforePublish'
  | 'RequiredBeforeDispatch';

export interface DocumentRequirementRuleItem {
  ruleId: string;
  documentTypeId: string;
  documentTypeCode: string;
  documentTypeNameAr: string;
  documentTypeNameEn: string;
  triggerKind: DocumentTriggerKind;
  triggerRefId?: string | null;
  requirementStage: DocumentRequirementStage;
  notesAr?: string | null;
  notesEn?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CachedCargoCatalog {
  cargoCategories: CargoCategoryItem[];
  itemTypes?: CargoItemTypeItem[];
  measurementUnits: MeasurementUnitItem[];
  packagingUnits?: PackagingUnitItem[];
  documentTypes?: DocumentTypeItem[];
  documentRequirementRules?: DocumentRequirementRuleItem[];
}

export interface VehiclePresetItem {
  presetId: string;
  displayNameAr: string;
  displayNameEn: string;
  truckTypeId: string;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  visibleToIndividualShipper: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface TruckTypeItem {
  truckTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  structuralCategory: string;
  defaultMinPayloadTons: number;
  defaultMaxPayloadTons: number;
  sortOrder: number;
  isActive: boolean;
}

export interface BodyTypeItem {
  bodyTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface TrailerTypeItem {
  trailerTypeId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  requiresTemperatureControl?: boolean;
  maxPayloadTons: number;
  sortOrder: number;
  isActive: boolean;
}

export interface HandlingRequirementItem {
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
  iconKey?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CachedVehiclesCatalog {
  presets: VehiclePresetItem[];
  trucks: TruckTypeItem[];
  bodies: BodyTypeItem[];
  trailers: TrailerTypeItem[];
  handling?: HandlingRequirementItem[];
}

export interface CurrencyItem {
  currencyCode: string;
  nameAr: string;
  nameEn: string;
  symbolAr: string;
  symbolEn: string;
  decimalPlaces: number;
  minFreightAmount: number;
  isAllowedForFreight: boolean;
  isAllowedForCargoValue: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface PublicGovernancePolicyItem {
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  allowedForIndividualShipper: boolean;
  isDefaultForIndividualShipper: boolean;
  allowedForCommercialShipper: boolean;
  isDefaultForCommercialShipper: boolean;
  allowedForOutboundPartner: boolean;
  isDefaultForOutboundPartner: boolean;
  iconKey?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface PublicGovernanceLimits {
  minPickupLeadMinutes: number;
  defaultIndividualPickupWindowMinutes: number;
  maxPickupAdvanceDays: number;
  prePickupCutoffMinutes: number;
  maxActiveDraftsPerOwner: number;
  maxActivePublishedLoadsPerOwner: number;
  maxStopsPerLoad: number;
  allowMultistopForIndividual: boolean;
  maxItemsPerLoad: number;
  maxCargoPhotosPerLoad: number;
  maxSupportingDocsPerLoad: number;
  maxCargoPhotoSizeMb: number;
  maxSupportingDocSizeMb: number;
  minNetworkPhaseMinutes: number;
  maxNetworkPhaseMinutes: number;
  defaultNetworkPhaseMinutes: number;
  minBiddingWindowMinutes: number;
  maxBiddingWindowMinutes: number;
  maxPublishingCyclesPerLoad: number;
  defaultDriverSearchRadiusKm: number;
  maxDriverSearchRadiusKm: number;
  requirePreHoldOnInstantBookPublish: boolean;
  allowOpenBiddingWithZeroBalance: boolean;
  maxBulkLoadsPerBatch?: number;
}

export interface PublicCommissionRateDto {
  actorRoleCode: string;
  ownerCommissionRate: number;
  providerCommissionRate: number;
}

export interface PublicGovernanceSync {
  settingsVersion: number;
  catalogVersions: Record<string, number>;
  audiencePolicies: PublicGovernancePolicyItem[];
  distributionPolicies: PublicGovernancePolicyItem[];
  pricingModePolicies: PublicGovernancePolicyItem[];
  limits: PublicGovernanceLimits;
  commissionRates?: PublicCommissionRateDto[] | null;
}

export interface ShipperCatalogBundle {
  geography: CachedGeographyCatalog;
  cargo: CachedCargoCatalog;
  vehicles: CachedVehiclesCatalog;
  currencies: CurrencyItem[];
  governance?: PublicGovernanceSync | null;
}

export interface UpsertLoadLocationItem {
  locationType: 'Pickup' | 'Dropoff';
  sequenceOrder: number;
  regionId: string | null;
  cityId: string | null;
  logisticsHubId: string | null;
  logisticsHubAccessPointId?: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: 'ExactPin' | 'HubCenter' | 'CityCenterApprox' | null;
  suggestPublicLocation?: boolean;
  publicSuggestionLandmark?: string | null;
  publicSuggestionLatitude?: number | null;
  publicSuggestionLongitude?: number | null;
  citySuggestionLandmark?: string | null;
  citySuggestionLatitude?: number | null;
  citySuggestionLongitude?: number | null;
  citySuggestionRequestId?: string | null;
  citySuggestionSent?: boolean;
  districtSuggestionLandmark?: string | null;
  districtSuggestionLatitude?: number | null;
  districtSuggestionLongitude?: number | null;
  districtSuggestionRequestId?: string | null;
  districtSuggestionSent?: boolean;
  facilityName: string | null;
  addressLine: string | null;
  locationLandmarkNotes: string | null;
  windowStartUtc: string | null;
  windowEndUtc: string | null;
  contactName: string | null;
  contactPhone: string | null;
}

export interface UpsertLoadDraftRequest {
  loadSource: 'ShipperLoad';
  bookingModel: string;
  idempotencyKey: string | null;
  shipperReferenceNumber: string | null;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  weightInputMode: 'EstimatedTotalWeightAllowed' | 'ItemizedWeightRequired';
  enteredWeightValue: number | null;
  preferredWeightUnitId: string | null;
  estimatedTotalWeightKg: number | null;
  estimatedTotalVolumeCbm: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: 'Standard' | 'CustomCombination';
  selectedPresetId: string | null;
  truckTypeId: string | null;
  customTruckSpecification: string | null;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  requiredTempMinC: number | null;
  requiredTempMaxC: number | null;
  tempControlMode: 'Continuous' | 'StartStop' | null;
  requiresSpecialPermit: boolean;
  handlingInstructions: string | null;
  declaredCargoValue: number | null;
  declaredCargoCurrencyCode: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  draftAudience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  locations: UpsertLoadLocationItem[] | null;
  items?: UpsertLoadItemRequest[] | null;
  handlingRequirements?: UpsertLoadHandlingRequirementItem[] | null;
  rowVersion: string | null;
}

export interface UpsertLoadHandlingRequirementItem {
  requirementId: string;
  isMandatory: boolean;
  customDescription?: string | null;
}

export interface UpsertLoadItemRequest {
  itemOrder: number;
  cargoItemTypeId?: string | null;
  pickupLocationId: string | null;
  dropoffLocationId: string | null;
  itemDescription: string | null;
  quantity: number | null;
  packagingUnitId: string | null;
  customPackagingUnitName: string | null;
  unitWeightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  unitVolumeCbm: number | null;
  isStackable: boolean;
  notes: string | null;
}

export interface LoadItemDto extends UpsertLoadItemRequest {
  loadItemId: string;
  totalItemWeightKg: number | null;
}

export interface LoadLocationDto extends UpsertLoadLocationItem {
  loadLocationId: string;
}

export interface LoadDetailDto {
  loadId: string;
  publicLoadNumber: string;
  ownerAccountId: string;
  loadSource: string;
  bookingModel: string;
  loadStatus: string;
  draftVersion: number;
  estimatedDistanceKm: number | null;
  firstPublishedAtUtc: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  rowVersion: string;
  creationBatchId?: string | null;
  batchSequenceNumber?: number | null;
  locations: LoadLocationDto[];
  shipperReferenceNumber: string | null;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  weightInputMode: 'EstimatedTotalWeightAllowed' | 'ItemizedWeightRequired' | null;
  enteredWeightValue: number | null;
  preferredWeightUnitId: string | null;
  estimatedTotalWeightKg: number | null;
  estimatedTotalVolumeCbm: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: 'Standard' | 'CustomCombination';
  selectedPresetId: string | null;
  truckTypeId: string | null;
  customTruckSpecification: string | null;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  requiredTempMinC: number | null;
  requiredTempMaxC: number | null;
  tempControlMode: 'Continuous' | 'StartStop' | null;
  requiresSpecialPermit: boolean;
  handlingInstructions: string | null;
  declaredCargoValue: number | null;
  declaredCargoCurrencyCode: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  draftAudience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  isReadyToPublish: boolean;
  readinessIssues?: string[];
  items?: LoadItemDto[];
  attachments?: LoadAttachmentDto[];
  handlingRequirements?: UpsertLoadHandlingRequirementItem[];
}

export interface LoadAttachmentDto {
  attachmentId: string;
  attachmentCategory: 'CargoPhoto' | 'SupportingDocument';
  documentTypeId: string | null;
  customDocumentTypeName: string | null;
  displayOrder: number;
  originalFileName: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: number;
  uploadStatus: string;
  scanStatus: string;
  createdAtUtc: string;
  contentUrl: string;
  legalHoldActive?: boolean;
  legalHoldReason?: string | null;
  loadRowVersion?: string | null;
  loadDraftVersion?: number | null;
}

export interface AttachmentDeletionResultDto {
  deleted: boolean;
  loadRowVersion: string;
  loadDraftVersion: number;
}

export interface LoadListItemDto {
  loadId: string;
  publicLoadNumber: string;
  ownerAccountId: string;
  loadSource: string;
  bookingModel: string;
  loadStatus: string;
  draftVersion: number;
  shipperReferenceNumber: string | null;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  estimatedTotalWeightKg: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  draftAudience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  estimatedDistanceKm: number | null;
  stopCount: number;
  originRegionId: string | null;
  originCityId: string | null;
  originHubId: string | null;
  originCustomCityName: string | null;
  destinationRegionId: string | null;
  destinationCityId: string | null;
  destinationHubId: string | null;
  destinationCustomCityName: string | null;
  isReadyToPublish: boolean;
  readinessIssues?: string[];
  createdAtUtc: string;
  updatedAtUtc: string;
  rowVersion: string;
  itemsCount?: number;
  creationBatchId?: string | null;
  batchSequenceNumber?: number | null;
}

export interface PagedLoadsDto {
  items: LoadListItemDto[];
  meta: {
    page: number;
    pageSize: number;
    totalCount: number;
    hasNextPage: boolean;
  };
}

export interface PublishLoadRequest {
  pricingMode: 'OpenBidding' | 'FixedPriceInstantBook';
  audience: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly';
  distributionScope: 'OpenMarketplaceOnly';
  biddingDeadlineUtc: string | null;
  idempotencyKey: string | null;
  rowVersion: string | null;
}

export interface PublishLoadResponseDto {
  loadId: string;
  publicLoadNumber: string;
  publishingCycleId: string;
  cycleNumber: number;
  outboxSuggestionsQueued: number;
  publishedAtUtc: string;
}

export interface OwnerPublishingCycleSummaryDto {
  publishingCycleId: string;
  cycleNumber: number;
  cycleVersion: number;
  cycleStatus: string;
  pricingMode: string;
  audience: string;
  distributionScope: string;
  currentDistributionPhase: string;
  originalBiddingDeadlineUtc: string | null;
  biddingDeadlineUtc: string | null;
  biddingExtensionCount: number;
  publishedAtUtc: string;
  closedAtUtc: string | null;
  closeReasonCode: string | null;
  ownerCommissionRateSnapshot?: number;
}

export interface OwnerCycleHoldSummaryDto {
  holdId: string;
  holdCategory: string;
  reasonCode: string;
  reasonNotes: string;
  placedAtUtc: string;
}

export interface CarrierReliabilityBadgeDto {
  providerAccountId: string;
  isSampleSufficient: boolean;
  minimumTripsRequired: number;
  resolvedTripsCount: number;
  completionRatePercent: number | null;
  cleanEpodRatePercent: number | null;
  reliabilityTier: 'NewVerified' | 'HighReliability' | 'SteadyPerformance' | 'UnderMonitoring' | string;
  publishedRatingsCount: number;
  minimumRatingsRequired: number;
  isRatingSampleSufficient: boolean;
  averageRating: number | null;
}

/** Shipper-facing bid DTO: strictly omits BidRevisionHistory (only isEdited & lastRevisedAtUtc). */
export interface OwnerMarketplaceBidDto {
  bidId: string;
  publishingCycleId: string;
  bidderAccountId: string;
  bidderDisplayName: string;
  bidderType: string;
  submittedInPhase: string;
  isNetworkMemberAtSubmission: boolean;
  bidStatus: string;
  bidVersion: number;
  offeredAmount: number;
  currencyCode: string;
  proposedVehicleSummary: string | null;
  driverNotes: string | null;
  isEdited: boolean;
  lastRevisedAtUtc: string | null;
  createdAtUtc: string;
  carrierReliability?: CarrierReliabilityBadgeDto | null;
}

export interface OwnerMarketplaceOverviewDto {
  loadId: string;
  currentCycle: OwnerPublishingCycleSummaryDto;
  activeHolds: OwnerCycleHoldSummaryDto[];
  bids: OwnerMarketplaceBidDto[];
}

export interface CloseLoadBiddingRequest {
  cycleVersion: number;
  reasonNotes?: string | null;
}

export interface OwnerCycleStatusResult {
  publishingCycleId: string;
  cycleNumber: number;
  cycleVersion: number;
  cycleStatus: string;
  closedAtUtc: string;
}

export interface ExternalMapCandidate {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
}

export interface AcceptBidRequest {
  expectedCycleVersion: number;
  expectedBidVersion: number;
  idempotencyKey?: string | null;
}

export interface LoadAwardDto {
  awardId: string;
  loadId: string;
  publishingCycleId: string;
  awardSource: 'BidAcceptance' | 'InstantBook' | string;
  winningBidId: string | null;
  ownerAccountId: string;
  winningProviderAccountId: string;
  winningProviderType: string;
  winningVehicleId: string | null;
  awardStatus: string;
  agreedFreightAmount: number;
  loadCurrency: string;
  ownerFeeAmount: number;
  totalOwnerEscrowAmount: number;
  estimatedProviderCommissionAmount: number;
  estimatedNetPayoutAmount: number;
  escrowOperationId: string;
  escrowFundedAtUtc: string;
  awardedAtUtc: string;
  expiredOrCancelledAtUtc: string | null;
  cancellationReason: string | null;
  reversalRequestId: string | null;
  completedAtUtc: string | null;
  awardVersion: number;
  publicLoadNumber?: string | null;
  originDisplayAr?: string | null;
  originDisplayEn?: string | null;
  destinationDisplayAr?: string | null;
  destinationDisplayEn?: string | null;
  cargoCategoryAr?: string | null;
  cargoCategoryEn?: string | null;
  estimatedTotalWeightKg?: number | null;
  pickupWindowStartUtc?: string | null;
  winningProviderDisplayName?: string | null;
  ownerDisplayName?: string | null;
  activeReversalRequestId?: string | null;
  activeReversalStatus?: string | null;
  activeReversalRequestedByRole?: string | null;
  activeReversalReasonCode?: string | null;
  activeReversalReasonDetails?: string | null;
  activeReversalVersion?: number | null;
  activeReversalResponseDeadlineUtc?: string | null;
  activeDisputeId?: string | null;
  activeDisputeCode?: string | null;
  activeDisputeStatus?: string | null;
}

export interface SubmitReversalRequest {
  reasonCode: string;
  reasonDetails: string;
}

export interface RespondReversalRequest {
  expectedVersion: number;
  approve: boolean;
  notes?: string | null;
}

export interface LoadReversalRequestDto {
  reversalRequestId: string;
  awardId: string;
  loadId: string;
  requestedByAccountId: string;
  requestedByRole: string;
  counterpartyAccountId: string;
  reasonCode: string;
  reasonDetails: string;
  requestStatus: string;
  responseDeadlineUtc: string;
  counterpartyRespondedAtUtc: string | null;
  counterpartyResponseNotes: string | null;
  triagedByAdminUserId: string | null;
  adminTriageNotes: string | null;
  reviewedBySuperAdminUserId: string | null;
  adminDecisionNotes: string | null;
  financialDecisionType: string | null;
  compensationAmount: number | null;
  cancellationFeeAmount: number | null;
  decisionCurrency: string | null;
  postReversalLoadOutcome: string | null;
  escrowDispositionOperationId: string | null;
  requestVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface OpenDisputeRequest {
  awardId: string;
  disputeCategory: string;
  claimSummary: string;
  evidenceSnapshotJson?: string | null;
}

export interface LoadDisputeDto {
  disputeId: string;
  disputeCode: string;
  loadId: string;
  awardId: string;
  escrowOperationId: string;
  disputeCategory: string;
  disputeStatus: string;
  raisedByAccountId: string;
  raisedByRole: string;
  claimSummary: string;
  investigatedByAdminUserId: string | null;
  adminInvestigationNotes: string | null;
  recommendedOutcome: string | null;
  recommendedOwnerAmount: number | null;
  recommendedProviderAmount: number | null;
  resolvedBySuperAdminUserId: string | null;
  finalOutcome: string | null;
  finalOwnerRefundAmount: number | null;
  finalProviderReleaseAmount: number | null;
  resolutionCurrency: string;
  resolutionNotes: string | null;
  escrowDispositionOperationId: string | null;
  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface BulkLoadTripSpecDto {
  estimatedTotalWeightKg: number;
  enteredWeightValue?: number | null;
  estimatedTotalVolumeCbm?: number | null;
  pickupWindowStartUtc?: string | null;
  pickupWindowEndUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  freightPriceAmount?: number | null;
  shipperReferenceNumber?: string | null;
  handlingInstructions?: string | null;
  declaredCargoValue?: number | null;
}

export interface BulkCreateDraftsRequest {
  trips: BulkLoadTripSpecDto[];
  totalPlannedWeightKg?: number | null;
  idempotencyKey?: string | null;
  batchLabel?: string | null;
  loadSource?: 'ShipperLoad';
  bookingModel?: string;
  shipperReferenceNumber?: string | null;
  primaryCargoCategoryId?: string | null;
  customCargoCategoryName?: string | null;
  weightInputMode?: 'EstimatedTotalWeightAllowed' | 'ItemizedWeightRequired';
  preferredWeightUnitId?: string | null;
  pickupWindowStartUtc?: string | null;
  pickupWindowEndUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  truckTypeSelectionMode?: 'Standard' | 'CustomCombination';
  truckTypeId?: string | null;
  bodyTypeId?: string | null;
  trailerTypeId?: string | null;
  requiresSpecialPermit?: boolean;
  handlingInstructions?: string | null;
  isNegotiable: boolean;
  freightPriceAmount?: number | null;
  loadCurrency: string;
  draftAudience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  locations: UpsertLoadLocationItem[];
}

export interface BulkCreatedLoadItemDto {
  loadId: string;
  publicLoadNumber: string;
  batchSequenceNumber: number;
  loadStatus: string;
  estimatedTotalWeightKg: number | null;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  pickupWindowStartUtc: string | null;
  rowVersion: string;
}

export interface BulkCreateDraftsResultDto {
  creationBatchId: string;
  batchLabel: string | null;
  requestedCount: number;
  createdCount: number;
  totalPlannedWeightKg: number | null;
  createdAtUtc: string;
  createdLoads: BulkCreatedLoadItemDto[];
}

export interface BulkBatchSummaryDto {
  creationBatchId: string;
  batchLabel: string | null;
  requestedCount: number;
  activeLoadsCount: number;
  draftCount: number;
  publishedCount: number;
  inProgressCount: number;
  completedCount: number;
  totalPlannedWeightKg: number | null;
  createdAtUtc: string;
}

export interface ShipperDashboardRecentLoadDto {
  loadId: string;
  publicLoadNumber: string;
  loadStatus: string;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  estimatedTotalWeightKg: number | null;
  pickupWindowStartUtc: string | null;
  creationBatchId: string | null;
  batchSequenceNumber: number | null;
  updatedAtUtc: string;
}

export interface ShipperDashboardSummaryDto {
  totalLoads: number;
  draftCount: number;
  publishedCount: number;
  escrowFundedCount: number;
  inTransitCount: number;
  disputedCount: number;
  completedCount: number;
  creationBatchesCount: number;
  recentLoads: ShipperDashboardRecentLoadDto[];
}
