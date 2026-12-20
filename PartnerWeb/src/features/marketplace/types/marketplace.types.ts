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

export interface MarketplaceSearchFilters {
  originRegionId?: string;
  originCityId?: string;
  originDistrictId?: string;
  originHubId?: string;
  destinationRegionId?: string;
  destinationCityId?: string;
  destinationDistrictId?: string;
  destinationHubId?: string;
  nearLatitude?: number;
  nearLongitude?: number;
  radiusKm?: number;
  currency?: string;
  truckTypeId?: string;
  pricingMode?: MarketplacePricingMode | '';
  page?: number;
  pageSize?: number;
}

export interface MarketplaceLoadSummaryDto {
  publishingCycleId: string;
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
}
