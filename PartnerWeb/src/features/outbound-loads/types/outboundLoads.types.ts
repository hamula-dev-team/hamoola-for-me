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
  facilityName?: string | null;
  addressLine?: string | null;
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
  truckTypeId: string | null;
  bodyTypeId: string | null;
  trailerTypeId?: string | null;
  handlingInstructions: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string;
  locations: UpsertOutboundLocationInput[];
  rowVersion?: string | null;
}

export interface PublishOutboundLoadRequest {
  pricingMode: 'OpenBidding' | 'FixedPriceInstantBook';
  audience: 'AllProviders';
  distributionScope: 'OpenMarketplaceOnly';
  biddingDeadlineUtc?: string | null;
  idempotencyKey: string;
  rowVersion?: string | null;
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
  loadCurrency: string;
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
