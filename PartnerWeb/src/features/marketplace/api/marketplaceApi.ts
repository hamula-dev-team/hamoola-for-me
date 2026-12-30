import {
  requestPartnerApi,
  requestPartnerPaginatedApi,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import type {
  BidDto,
  InstantBookRequest,
  LoadAttachmentDto,
  LoadAwardDto,
  LoadDisputeDto,
  LoadReversalRequestDto,
  MarketplaceLoadSummaryDto,
  MarketplaceSearchFilters,
  MarketplaceSearchResult,
  MarketplaceSortBy,
  OpenDisputeRequest,
  OperationalLocationRevealDto,
  PartnerMarketplaceDashboardSummaryDto,
  RespondReversalRequest,
  ReviseBidRequest,
  SubmitBidRequest,
  SubmitReversalRequest,
  WithdrawBidRequest,
} from '../types/marketplace.types.ts';

export function serializeMarketplaceSearchFilters(
  filters: MarketplaceSearchFilters,
): string {
  const params = new URLSearchParams();

  if (filters.originRegionId) params.set('originRegionId', filters.originRegionId);
  if (filters.originCityId) params.set('originCityId', filters.originCityId);
  if (filters.originDistrictId) params.set('originDistrictId', filters.originDistrictId);
  if (filters.originHubId) params.set('originHubId', filters.originHubId);
  if (filters.destinationRegionId) {
    params.set('destinationRegionId', filters.destinationRegionId);
  }
  if (filters.destinationCityId) {
    params.set('destinationCityId', filters.destinationCityId);
  }
  if (filters.destinationDistrictId) {
    params.set('destinationDistrictId', filters.destinationDistrictId);
  }
  if (filters.destinationHubId) {
    params.set('destinationHubId', filters.destinationHubId);
  }
  if (filters.eitherEndCityId) {
    params.set('eitherEndCityId', filters.eitherEndCityId);
  }
  if (filters.radiusCityId) params.set('radiusCityId', filters.radiusCityId);
  if (
    typeof filters.radiusKm === 'number' &&
    Number.isFinite(filters.radiusKm)
  ) {
    params.set('radiusKm', String(filters.radiusKm));
  }
  if (filters.currency) params.set('currency', filters.currency);
  if (filters.cargoCategoryId) params.set('cargoCategoryId', filters.cargoCategoryId);
  if (filters.publicLoadNumber?.trim()) {
    params.set('publicLoadNumber', filters.publicLoadNumber.trim());
  }
  if (filters.truckTypeId) params.set('truckTypeId', filters.truckTypeId);
  if (filters.bodyTypeId) params.set('bodyTypeId', filters.bodyTypeId);
  if (filters.trailerTypeId) params.set('trailerTypeId', filters.trailerTypeId);
  if (filters.pricingMode) params.set('pricingMode', filters.pricingMode);
  if (filters.pickupDate) params.set('pickupDate', filters.pickupDate);
  if (typeof filters.minLat === 'number' && Number.isFinite(filters.minLat)) {
    params.set('minLat', String(filters.minLat));
  }
  if (typeof filters.maxLat === 'number' && Number.isFinite(filters.maxLat)) {
    params.set('maxLat', String(filters.maxLat));
  }
  if (typeof filters.minLng === 'number' && Number.isFinite(filters.minLng)) {
    params.set('minLng', String(filters.minLng));
  }
  if (typeof filters.maxLng === 'number' && Number.isFinite(filters.maxLng)) {
    params.set('maxLng', String(filters.maxLng));
  }
  if (filters.hasPhotos === true) params.set('hasPhotos', 'true');
  if (filters.sortBy && filters.sortBy !== 'newest') params.set('sortBy', filters.sortBy);
  if (typeof filters.page === 'number' && filters.page > 1) {
    params.set('page', String(filters.page));
  }
  if (typeof filters.pageSize === 'number' && filters.pageSize !== 20 && filters.pageSize > 0) {
    params.set('pageSize', String(filters.pageSize));
  }

  return params.toString();
}

export function parseMarketplaceSearchFilters(query: string): MarketplaceSearchFilters {
  const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const readText = (key: string) => params.get(key)?.trim() || undefined;
  const readNumber = (key: string): number | undefined => {
    const value = params.get(key);
    if (!value) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  return {
    originRegionId: readText('originRegionId'),
    originCityId: readText('originCityId'),
    originDistrictId: readText('originDistrictId'),
    originHubId: readText('originHubId'),
    destinationRegionId: readText('destinationRegionId'),
    destinationCityId: readText('destinationCityId'),
    destinationDistrictId: readText('destinationDistrictId'),
    destinationHubId: readText('destinationHubId'),
    eitherEndCityId: readText('eitherEndCityId'),
    radiusCityId: readText('radiusCityId'),
    radiusKm: readNumber('radiusKm'),
    currency: readText('currency'),
    cargoCategoryId: readText('cargoCategoryId'),
    publicLoadNumber: readText('publicLoadNumber'),
    truckTypeId: readText('truckTypeId'),
    bodyTypeId: readText('bodyTypeId'),
    trailerTypeId: readText('trailerTypeId'),
    pricingMode: readText('pricingMode') as MarketplaceSearchFilters['pricingMode'],
    pickupDate: readText('pickupDate'),
    minLat: readNumber('minLat'),
    maxLat: readNumber('maxLat'),
    minLng: readNumber('minLng'),
    maxLng: readNumber('maxLng'),
    hasPhotos: params.get('hasPhotos') === 'true' ? true : undefined,
    sortBy: (readText('sortBy') as MarketplaceSortBy | undefined) ?? undefined,
    page: Math.max(1, Math.floor(readNumber('page') ?? 1)),
    pageSize: Math.min(100, Math.max(1, Math.floor(readNumber('pageSize') ?? 20))),
  };
}

/** Searches active Marketplace load cycles visible to the current TransportPartner actor. */
export async function searchMarketplaceLoads(
  filters: MarketplaceSearchFilters,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<MarketplaceSearchResult> {
  const serialized = serializeMarketplaceSearchFilters(filters);
  const query = serialized ? `?${serialized}` : '';
  const { data, meta } = await requestPartnerPaginatedApi<
    MarketplaceLoadSummaryDto[]
  >(`/api/v1/marketplace/loads${query}`, { method: 'GET', signal }, actor);

  return {
    items: Array.isArray(data) ? data : [],
    meta,
  };
}

/** Reads one currently visible load through the safe marketplace projection. */
export async function getMarketplaceLoadDetails(
  publishingCycleId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<MarketplaceLoadSummaryDto> {
  return await requestPartnerApi<MarketplaceLoadSummaryDto>(
    `/api/v1/marketplace/loads/${encodeURIComponent(publishingCycleId)}`,
    { method: 'GET', signal },
    actor,
  );
}

/** Submits a competitive OpenBidding offer on an active publishing cycle. */
export async function submitMarketplaceBid(
  publishingCycleId: string,
  request: SubmitBidRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<BidDto> {
  return await requestPartnerApi<BidDto>(
    `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/bids`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Revises a Pending bid using BidVersion optimistic concurrency. */
export async function reviseMarketplaceBid(
  bidId: string,
  request: ReviseBidRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<BidDto> {
  return await requestPartnerApi<BidDto>(
    `/api/v1/marketplace/bids/${encodeURIComponent(bidId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Withdraws a Pending bid prior to cycle close/cutoff using BidVersion optimistic concurrency. */
export async function withdrawMarketplaceBid(
  bidId: string,
  request: WithdrawBidRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<BidDto> {
  return await requestPartnerApi<BidDto>(
    `/api/v1/marketplace/bids/${encodeURIComponent(bidId)}/withdraw`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Lists all bids submitted by the current TransportPartner account with revision history. */
export async function listMyMarketplaceBids(
  status: string | undefined,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<BidDto[]> {
  const params = new URLSearchParams();
  if (status && status.trim().length > 0) {
    params.set('status', status.trim());
  }
  const query = params.toString();
  const data = await requestPartnerApi<BidDto[]>(
    `/api/v1/marketplace/my-bids${query ? `?${query}` : ''}`,
    { method: 'GET', signal },
    actor,
  );
  return Array.isArray(data) ? data : [];
}

/** Executes a fixed-price instant booking on an active FixedPriceInstantBook cycle. */
export async function instantBookMarketplaceCycle(
  publishingCycleId: string,
  request: InstantBookRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadAwardDto> {
  return await requestPartnerApi<LoadAwardDto>(
    `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/instant-book`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Lists all load awards won by the current TransportPartner account. */
export async function listMyMarketplaceAwards(
  status: string | undefined,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadAwardDto[]> {
  const params = new URLSearchParams();
  if (status && status.trim().length > 0) {
    params.set('status', status.trim());
  }
  const query = params.toString();
  const data = await requestPartnerApi<LoadAwardDto[]>(
    `/api/v1/marketplace/awards${query ? `?${query}` : ''}`,
    { method: 'GET', signal },
    actor,
  );
  return Array.isArray(data) ? data : [];
}

/** Submits a post-award reversal request as the winning provider. */
export async function submitAwardReversal(
  awardId: string,
  request: SubmitReversalRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadReversalRequestDto> {
  return await requestPartnerApi<LoadReversalRequestDto>(
    `/api/v1/marketplace/awards/${encodeURIComponent(awardId)}/reversals`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Responds (approve or reject) to a counterparty reversal request. */
export async function respondToAwardReversal(
  reversalRequestId: string,
  request: RespondReversalRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadReversalRequestDto> {
  return await requestPartnerApi<LoadReversalRequestDto>(
    `/api/v1/marketplace/reversals/${encodeURIComponent(reversalRequestId)}/respond`,
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Opens a formal dispute on an awarded load. */
export async function openAwardDispute(
  request: OpenDisputeRequest,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadDisputeDto> {
  return await requestPartnerApi<LoadDisputeDto>(
    '/api/v1/marketplace/disputes',
    {
      method: 'POST',
      body: JSON.stringify(request),
      signal,
    },
    actor,
  );
}

/** Lists visible attachments for a load (Clean CargoPhoto pre-award; Clean SupportingDocument post-ActiveEscrowFunded). */
export async function listLoadAttachments(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<LoadAttachmentDto[]> {
  const data = await requestPartnerApi<LoadAttachmentDto[]>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments`,
    { method: 'GET', signal },
    actor,
  );
  return Array.isArray(data) ? data : [];
}

/** Reveals exact operational stop coordinates & contacts exclusively for ActiveEscrowFunded award parties. */
export async function getAwardOperationalLocations(
  awardId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<OperationalLocationRevealDto> {
  return await requestPartnerApi<OperationalLocationRevealDto>(
    `/api/v1/marketplace/awards/${encodeURIComponent(awardId)}/operational-locations`,
    { method: 'GET', signal },
    actor,
  );
}

/** Bounded live KPI summary powering the PartnerWeb operational dashboard. */
export async function getPartnerDashboardSummary(
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PartnerMarketplaceDashboardSummaryDto> {
  return await requestPartnerApi<PartnerMarketplaceDashboardSummaryDto>(
    '/api/v1/marketplace/partner-dashboard-summary',
    { method: 'GET', signal },
    actor,
  );
}
