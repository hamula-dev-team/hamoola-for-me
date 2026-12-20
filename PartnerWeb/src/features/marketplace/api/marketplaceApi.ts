import {
  requestPartnerApi,
  requestPartnerPaginatedApi,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import type {
  BidDto,
  MarketplaceLoadSummaryDto,
  MarketplaceSearchFilters,
  MarketplaceSearchResult,
  ReviseBidRequest,
  SubmitBidRequest,
  WithdrawBidRequest,
} from '../types/marketplace.types.ts';

function buildSearchQueryString(filters: MarketplaceSearchFilters): string {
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
  if (
    typeof filters.nearLatitude === 'number' &&
    Number.isFinite(filters.nearLatitude)
  ) {
    params.set('nearLatitude', String(filters.nearLatitude));
  }
  if (
    typeof filters.nearLongitude === 'number' &&
    Number.isFinite(filters.nearLongitude)
  ) {
    params.set('nearLongitude', String(filters.nearLongitude));
  }
  if (
    typeof filters.radiusKm === 'number' &&
    Number.isFinite(filters.radiusKm)
  ) {
    params.set('radiusKm', String(filters.radiusKm));
  }
  if (filters.currency) params.set('currency', filters.currency);
  if (filters.truckTypeId) params.set('truckTypeId', filters.truckTypeId);
  if (filters.pricingMode) params.set('pricingMode', filters.pricingMode);
  if (typeof filters.page === 'number' && filters.page > 0) {
    params.set('page', String(filters.page));
  }
  if (typeof filters.pageSize === 'number' && filters.pageSize > 0) {
    params.set('pageSize', String(filters.pageSize));
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Searches active Marketplace load cycles visible to the current TransportPartner actor. */
export async function searchMarketplaceLoads(
  filters: MarketplaceSearchFilters,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<MarketplaceSearchResult> {
  const query = buildSearchQueryString(filters);
  const { data, meta } = await requestPartnerPaginatedApi<
    MarketplaceLoadSummaryDto[]
  >(`/api/v1/marketplace/loads${query}`, { method: 'GET', signal }, actor);

  return {
    items: Array.isArray(data) ? data : [],
    meta,
  };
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
