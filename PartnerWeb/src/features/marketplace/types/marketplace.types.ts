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
  | 'Expired';

export interface MarketplaceSearchFilters {
  originRegionId?: string;
  originCityId?: string;
  originHubId?: string;
  destinationRegionId?: string;
  destinationCityId?: string;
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
  estimatedDistanceKm: number | null;
  originRegionId: string;
  originCityId: string | null;
  originLogisticsHubId: string | null;
  originDisplayAr: string;
  originDisplayEn: string;
  destinationRegionId: string;
  destinationCityId: string | null;
  destinationLogisticsHubId: string | null;
  destinationDisplayAr: string;
  destinationDisplayEn: string;
  stopCount: number;
  pickupWindowStartUtc: string;
  pickupWindowEndUtc: string;
  publishedAtUtc: string;
  snapshotPayloadJson: string;
}

export interface MarketplaceSearchResult {
  items: MarketplaceLoadSummaryDto[];
  meta: PaginationMeta | null;
}

export interface SnapshotStopPayload {
  locationType?: string;
  sequenceOrder?: number;
  countryId?: string;
  countryNameAr?: string;
  countryNameEn?: string;
  regionId?: string;
  regionNameAr?: string;
  regionNameEn?: string;
  parentRegionId?: string | null;
  parentRegionNameAr?: string | null;
  parentRegionNameEn?: string | null;
  cityId?: string | null;
  cityNameAr?: string | null;
  cityNameEn?: string | null;
  logisticsHubId?: string | null;
  hubKind?: string | null;
  hubNameAr?: string | null;
  hubNameEn?: string | null;
  districtId?: string | null;
  districtNameAr?: string | null;
  districtNameEn?: string | null;
  customCityName?: string | null;
  customDistrictName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  publicDisplayNameAr?: string | null;
  publicDisplayNameEn?: string | null;
}

export interface SnapshotItemPayload {
  itemOrder: number;
  itemDescription: string;
  quantity: number;
  packagingUnitCode: string;
  customPackagingUnitName?: string | null;
  unitWeightKg?: number | null;
  totalItemWeightKg: number;
  unitVolumeCbm?: number | null;
  isStackable?: boolean;
}

export interface SnapshotCargoPhotoPayload {
  attachmentId: string;
  displayOrder: number;
  mimeType: string;
}

export interface ParsedLoadSnapshotPayload {
  version: number;
  publishedAtUtc?: string;
  origin?: SnapshotStopPayload;
  destination?: SnapshotStopPayload;
  stops: SnapshotStopPayload[];
  items: SnapshotItemPayload[];
  cargoPhotos: SnapshotCargoPhotoPayload[];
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

/** Safely parses pre-escrow SnapshotPayloadJson from a marketplace load summary. */
export function parseLoadSnapshotPayload(
  rawJson: string | null | undefined,
): ParsedLoadSnapshotPayload | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as Partial<ParsedLoadSnapshotPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      publishedAtUtc: parsed.publishedAtUtc,
      origin: parsed.origin,
      destination: parsed.destination,
      stops: Array.isArray(parsed.stops) ? parsed.stops : [],
      items: Array.isArray(parsed.items) ? parsed.items : [],
      cargoPhotos: Array.isArray(parsed.cargoPhotos) ? parsed.cargoPhotos : [],
    };
  } catch {
    return null;
  }
}
