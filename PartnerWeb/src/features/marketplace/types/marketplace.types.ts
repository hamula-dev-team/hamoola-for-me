import type { PaginationMeta } from '../../../shared/api/httpClient.ts';

export type MarketplacePricingMode = 'OpenBidding' | 'FixedPriceInstantBook';

export type MarketplaceAudience =
  | 'AllProviders'
  | 'IndependentDriversOnly'
  | 'TransportPartnersOnly';

export type BidStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Withdrawn'
  | 'DisqualifiedByAdmin'
  | 'Expired'
  | 'ExpiredOrClosed';

export type MarketplaceSortBy = 'newest' | 'pickupSoon' | 'pricePerKm';

export interface MarketplacePublicAnchorDto {
  lat: number;
  lng: number;
  source: string;
}

export interface MarketplaceSearchFilters {
  originRegionId?: string;
  originCityId?: string;
  originDistrictId?: string;
  originHubId?: string;
  destinationRegionId?: string;
  destinationCityId?: string;
  destinationDistrictId?: string;
  destinationHubId?: string;
  eitherEndCityId?: string;
  radiusCityId?: string;
  radiusKm?: number;
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  hasPhotos?: boolean;
  sortBy?: MarketplaceSortBy;
  currency?: string;
  cargoCategoryId?: string;
  publicLoadNumber?: string;
  truckTypeId?: string;
  bodyTypeId?: string;
  trailerTypeId?: string;
  pricingMode?: MarketplacePricingMode | '';
  pickupDate?: string;
  page?: number;
  pageSize?: number;
}

export interface MarketplaceLoadSummaryDto {
  publishingCycleId: string;
  cycleVersion?: number;
  loadId: string;
  publicLoadNumber: string;
  pricingMode: MarketplacePricingMode | string;
  audience: MarketplaceAudience | string;
  loadCurrency: string;
  freightPriceAmount: number | null;
  estimatedTotalWeightKg: number;
  estimatedTotalVolumeCbm: number | null;
  cargoCategory: { ar: string; en: string } | null;
  truckType: { ar: string; en: string } | null;
  originRegionId: string | null;
  originCityId: string | null;
  originLogisticsHubId: string | null;
  originDisplayAr: string;
  originDisplayEn: string;
  destinationRegionId: string | null;
  destinationCityId: string | null;
  destinationLogisticsHubId: string | null;
  destinationDisplayAr: string;
  destinationDisplayEn: string;
  stopCount: number;
  pickupWindowStartUtc: string;
  pickupWindowEndUtc: string;
  publishedAtUtc: string;
  biddingDeadlineUtc: string | null;
  ownBidStatus: BidStatus | string | null;
  routeStops: MarketplacePublicStop[];
  originIsExactPinOnly?: boolean;
  destinationIsExactPinOnly?: boolean;
  originAccessPointNameAr?: string | null;
  originAccessPointNameEn?: string | null;
  originAccessPointKind?: string | null;
  destinationAccessPointNameAr?: string | null;
  destinationAccessPointNameEn?: string | null;
  destinationAccessPointKind?: string | null;
  bodyType?: { ar: string; en: string } | null;
  trailerType?: { ar: string; en: string } | null;
  requiredTempMinC?: number | null;
  requiredTempMaxC?: number | null;
  tempControlMode?: string | null;
  requiresSpecialPermit?: boolean;
  handlingRequirements?: MarketplacePublicHandlingRequirement[];
  cargoItemTypes?: MarketplacePublicCargoItemType[];
  estimatedDistanceKm?: number | null;
  estimatedDurationMinutes?: number | null;
  cargoPhotoCount?: number;
  isRestrictedOrHazardous?: boolean;
  requiresDisclosureAcknowledgement?: boolean;
  disclosureSnapshotHash?: string | null;
  instantBookBlockedForReview?: boolean;
  instantBookBlockReasonCode?: string | null;
  itemSummaries?: MarketplacePublicItemSummary[];
  originIsPrivateLocation?: boolean;
  destinationIsPrivateLocation?: boolean;
  originAnchorSource?: string;
  destinationAnchorSource?: string;
  originPublicAnchor?: MarketplacePublicAnchorDto | null;
  destinationPublicAnchor?: MarketplacePublicAnchorDto | null;
  hasPublishPreHold?: boolean;
}

export interface PartnerDashboardRecentBidDto {
  bidId: string;
  publishingCycleId: string;
  publicLoadNumber: string;
  offeredAmount: number;
  loadCurrency: string;
  bidStatus: string;
  updatedAtUtc: string;
}

export interface PartnerMarketplaceDashboardSummaryDto {
  availableMarketplaceLoadsCount: number;
  instantBookAvailableCount: number;
  myPendingBidsCount: number;
  myAcceptedAwardsCount: number;
  myOpenDisputesCount: number;
  recentBids: PartnerDashboardRecentBidDto[];
}

export interface LoadAttachmentDto {
  attachmentId: string;
  attachmentCategory: 'CargoPhoto' | 'SupportingDocument' | string;
  documentTypeId?: string | null;
  customDocumentTypeName?: string | null;
  displayOrder: number;
  originalFileName: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: number;
  uploadStatus: string;
  scanStatus: string;
  createdAtUtc: string;
  contentUrl: string;
}

export interface OperationalStopLocationDto {
  locationType: 'Pickup' | 'Dropoff' | string;
  sequenceOrder: number;
  facilityName?: string | null;
  addressLine?: string | null;
  locationLandmarkNotes?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinatePrecision?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  windowStartUtc?: string | null;
  windowEndUtc?: string | null;
}

export interface OperationalLocationRevealDto {
  awardId: string;
  loadId: string;
  awardStatus: string;
  revealedAtUtc: string;
  stops: OperationalStopLocationDto[];
}

export interface MarketplacePublicCargoItemType {
  cargoItemTypeId: string;
  displayAr: string;
  displayEn: string;
  hsCodePrefix?: string | null;
  requiresSpecialHandlingNotice?: boolean;
  isRestrictedOrHazardous?: boolean;
}

export interface MarketplacePublicItemSummary {
  itemOrder: number;
  cargoItemTypeNameAr?: string | null;
  cargoItemTypeNameEn?: string | null;
  hsCodePrefix?: string | null;
  packagingUnitCode?: string | null;
  quantity?: number | null;
  totalItemWeightKg?: number | null;
  isStackable: boolean;
  requiresSpecialHandlingNotice: boolean;
  isRestrictedOrHazardous: boolean;
}

export interface MarketplacePublicHandlingRequirement {
  requirementId: string;
  displayAr: string;
  displayEn: string;
  isMandatory: boolean;
}

export interface MarketplaceSearchResult {
  items: MarketplaceLoadSummaryDto[];
  meta: PaginationMeta | null;
}

export interface MarketplacePublicStop {
  sequenceOrder: number;
  locationType: 'Pickup' | 'Dropoff';
  displayAr: string;
  displayEn: string;
}

export interface SubmitBidRequest {
  offeredAmount: number;
  proposedVehicleId?: string | null;
  proposedTruckTypeId?: string | null;
  proposedBodyTypeId?: string | null;
  proposedTrailerTypeId?: string | null;
  proposedVehicleSummary?: string | null;
  driverNotes?: string | null;
  idempotencyKey?: string | null;
  disclosureAcknowledged?: boolean;
  disclosureSnapshotHash?: string | null;
}

export interface ReviseBidRequest {
  bidVersion: number;
  offeredAmount: number;
  proposedTruckTypeId?: string | null;
  proposedBodyTypeId?: string | null;
  proposedTrailerTypeId?: string | null;
  proposedVehicleSummary?: string | null;
  driverNotes?: string | null;
  changeReason?: string | null;
}

export interface WithdrawBidRequest {
  bidVersion: number;
  withdrawalReason?: string | null;
}

export interface BidRevisionDto {
  revisionId: string;
  revisionNumber: number;
  previousVersion: number;
  newVersion: number;
  previousAmount: number;
  newAmount: number;
  changedFields: string[];
  changeReason: string | null;
  revisedAtUtc: string;
}

export interface BidDto {
  bidId: string;
  publishingCycleId: string;
  cycleVersion?: number;
  loadId: string;
  bidderAccountId: string;
  bidderType: string;
  submittedInPhase: string;
  isNetworkMemberAtSubmission: boolean;
  bidStatus: BidStatus | string;
  bidVersion: number;
  offeredAmount: number;
  loadCurrency: string;
  proposedVehicleId: string | null;
  proposedTruckTypeId: string | null;
  proposedBodyTypeId: string | null;
  proposedTrailerTypeId: string | null;
  proposedVehicleSummary: string | null;
  driverNotes: string | null;
  isEdited: boolean;
  lastRevisedAtUtc: string | null;
  withdrawnAtUtc: string | null;
  withdrawalReason: string | null;
  decidedAtUtc: string | null;
  moderationReason: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  revisions: BidRevisionDto[];
  publicLoadNumber?: string | null;
  originDisplayAr?: string | null;
  originDisplayEn?: string | null;
  destinationDisplayAr?: string | null;
  destinationDisplayEn?: string | null;
  biddingDeadlineUtc?: string | null;
  cycleStatus?: string | null;
  pricingMode?: string | null;
}

export interface InstantBookRequest {
  expectedCycleVersion: number;
  vehicleId?: string | null;
  idempotencyKey?: string | null;
  disclosureAcknowledged?: boolean;
  disclosureSnapshotHash?: string | null;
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

export interface RespondReversalRequest {
  expectedVersion: number;
  approve: boolean;
  notes?: string | null;
}

export interface SubmitReversalRequest {
  reasonCode: string;
  reasonDetails: string;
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
  claimSummary: string;
  resolutionCurrency: string;
  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}
