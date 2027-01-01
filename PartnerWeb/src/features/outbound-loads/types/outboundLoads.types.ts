export interface OutboundLoadLocationDto {
  loadLocationId: string;
  locationType: 'Pickup' | 'Dropoff' | string;
  sequenceOrder: number;
  regionId: string | null;
  cityId: string | null;
  logisticsHubId: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: string | null;
  facilityName: string | null;
  addressLine: string | null;
  locationLandmarkNotes: string | null;
  windowStartUtc: string | null;
  windowEndUtc: string | null;
  contactName: string | null;
  contactPhone: string | null;
}

export interface OutboundLoadItemDto {
  loadItemId?: string;
  itemOrder: number;
  cargoItemTypeId?: string | null;
  pickupLocationId?: string | null;
  dropoffLocationId?: string | null;
  itemDescription: string | null;
  quantity: number | null;
  packagingUnitId: string | null;
  customPackagingUnitName?: string | null;
  unitWeightKg: number | null;
  totalItemWeightKg?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  unitVolumeCbm?: number | null;
  isStackable: boolean;
  notes?: string | null;
}

export interface OutboundHandlingRequirementInput {
  requirementId: string;
  isMandatory: boolean;
  customDescription?: string | null;
}

export interface OutboundAttachmentDto {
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
  legalHoldActive?: boolean;
  legalHoldReason?: string | null;
  createdAtUtc: string;
  contentUrl: string;
  loadRowVersion?: string | null;
}

export interface PartnerSavedLocationDto {
  savedLocationId: string;
  label: string;
  facilityName: string | null;
  locationRole: string;
  isFavorite: boolean;
  isDefaultPickup: boolean;
  isDefaultDropoff: boolean;
  regionId: string | null;
  cityId: string | null;
  logisticsHubId: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: string | null;
  addressLine: string | null;
  locationLandmarkNotes: string | null;
  contactName: string | null;
  contactPhone: string | null;
  gateInstructions: string | null;
}

export interface OutboundLoadListItemDto {
  loadId: string;
  publicLoadNumber: string;
  ownerAccountId: string;
  loadSource: string;
  bookingModel: string;
  loadStatus: string;
  draftVersion: number;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  estimatedTotalWeightKg: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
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
  createdAtUtc: string;
  updatedAtUtc: string;
  rowVersion: string;
  itemsCount?: number;
  readinessIssues?: string[] | null;
  externalClientName?: string | null;
  externalClientReference?: string | null;
}

export interface PagedOutboundLoadsDto {
  items: OutboundLoadListItemDto[];
  meta: {
    page: number;
    pageSize: number;
    totalCount: number;
    hasNextPage: boolean;
  };
}

export interface OutboundLoadDetailDto {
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
  locations: OutboundLoadLocationDto[];
  items?: OutboundLoadItemDto[];
  attachments?: OutboundAttachmentDto[];
  handlingRequirements?: OutboundHandlingRequirementInput[];
  externalClientName: string | null;
  externalClientReference: string | null;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  weightInputMode: string | null;
  enteredWeightValue: number | null;
  preferredWeightUnitId: string | null;
  estimatedTotalWeightKg: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: string;
  selectedPresetId?: string | null;
  truckTypeId: string | null;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  requiresSpecialPermit: boolean;
  handlingInstructions: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  isReadyToPublish: boolean;
  readinessIssues: string[] | null;
}

export interface UpsertOutboundLocationInput {
  locationType: 'Pickup' | 'Dropoff';
  sequenceOrder: number;
  regionId: string | null;
  cityId?: string | null;
  logisticsHubId?: string | null;
  districtId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinatePrecision?: 'ExactPin' | 'CityCenterApprox' | null;
  facilityName?: string | null;
  addressLine?: string | null;
  locationLandmarkNotes?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
}

export interface UpsertOutboundDraftRequest {
  loadSource: 'Outbound';
  bookingModel: 'Spot';
  externalClientName: string | null;
  externalClientReference: string | null;
  primaryCargoCategoryId: string | null;
  weightInputMode: 'EstimatedTotalWeightAllowed';
  estimatedTotalWeightKg: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: 'Standard';
  selectedPresetId?: string | null;
  truckTypeId: string | null;
  bodyTypeId: string | null;
  trailerTypeId?: string | null;
  requiresSpecialPermit?: boolean;
  handlingInstructions: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string;
  draftAudience: 'IndependentDriversOnly';
  locations: UpsertOutboundLocationInput[];
  items?: OutboundLoadItemDto[] | null;
  handlingRequirements?: OutboundHandlingRequirementInput[] | null;
  rowVersion?: string | null;
}

export interface PublishOutboundLoadRequest {
  pricingMode: 'OpenBidding' | 'FixedPriceInstantBook';
  audience: 'IndependentDriversOnly';
  distributionScope: 'OpenMarketplaceOnly';
  biddingDeadlineUtc?: string | null;
  idempotencyKey: string;
  rowVersion?: string | null;
}

export interface BulkOutboundTripSpecDto {
  estimatedTotalWeightKg: number;
  enteredWeightValue?: number | null;
  pickupWindowStartUtc?: string | null;
  pickupWindowEndUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  freightPriceAmount?: number | null;
  handlingInstructions?: string | null;
  items?: OutboundLoadItemDto[] | null;
}

export interface BulkCreateOutboundDraftsRequest {
  trips: BulkOutboundTripSpecDto[];
  idempotencyKey?: string | null;
  batchLabel?: string | null;
  loadSource: 'Outbound';
  bookingModel: 'Spot';
  externalClientName: string | null;
  externalClientReference: string | null;
  primaryCargoCategoryId: string | null;
  weightInputMode: 'EstimatedTotalWeightAllowed';
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: 'Standard';
  selectedPresetId?: string | null;
  truckTypeId: string | null;
  bodyTypeId: string | null;
  trailerTypeId?: string | null;
  requiresSpecialPermit?: boolean;
  handlingInstructions: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string;
  draftAudience: 'IndependentDriversOnly';
  locations: UpsertOutboundLocationInput[];
  handlingRequirements?: OutboundHandlingRequirementInput[] | null;
}

export interface BulkCreateOutboundDraftsResultDto {
  creationBatchId: string;
  batchLabel: string | null;
  requestedCount: number;
  createdCount: number;
  totalPlannedWeightKg: number | null;
  createdAtUtc: string;
  createdLoads: Array<{
    loadId: string;
    publicLoadNumber: string;
    batchSequenceNumber: number;
    loadStatus: string;
    rowVersion: string;
  }>;
}

export interface OutboundMarketplaceBidDto {
  bidId: string;
  publishingCycleId: string;
  bidderAccountId: string;
  bidderDisplayName: string | null;
  bidderType: string;
  bidStatus: string;
  bidVersion: number;
  offeredAmount: number;
  currencyCode: string;
  proposedVehicleSummary: string | null;
  driverNotes: string | null;
  isEdited: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  carrierReliability?: {
    resolvedTripsCount: number;
    isSampleSufficient: boolean;
    completionRatePercent: number | null;
    cleanEpodRatePercent: number | null;
    reliabilityTier: string;
    publishedRatingsCount: number;
    isRatingSampleSufficient: boolean;
    averageRating: number | null;
  } | null;
}

export interface OutboundMarketplaceOverviewDto {
  loadId: string;
  publicLoadNumber: string;
  loadStatus: string;
  currentCycle: {
    publishingCycleId: string;
    cycleNumber: number;
    cycleVersion: number;
    cycleStatus: string;
    pricingMode: string;
    publishedAtUtc: string | null;
    biddingDeadlineUtc: string | null;
    closedAtUtc: string | null;
  } | null;
  bids: OutboundMarketplaceBidDto[];
}

export interface OutboundDispatchDocumentItemDto {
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
  canUpload?: boolean;
  canReplace?: boolean;
  requiresCustomDescription?: boolean;
}

export interface OutboundDispatchDocumentsDto {
  loadId: string;
  loadStatus: string;
  loadRowVersion?: string;
  isReadyForDispatch: boolean;
  evaluationSource: string;
  snapshotCycleNumber?: number | null;
  canUploadOrReplace?: boolean;
  items: OutboundDispatchDocumentItemDto[];
}
