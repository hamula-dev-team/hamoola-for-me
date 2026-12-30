import {
  requestPartnerApi,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import type {
  OutboundLoadDetailDto,
  OutboundMarketplaceOverviewDto,
  PagedOutboundLoadsDto,
  PublishOutboundLoadRequest,
  UpsertOutboundDraftRequest,
} from '../types/outboundLoads.types.ts';

export async function listOutboundLoads(
  params: {
    status?: string;
    search?: string;
    sortBy?: string;
    page?: number;
    pageSize?: number;
  },
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PagedOutboundLoadsDto> {
  const qs = new URLSearchParams({ loadSource: 'Outbound' });
  if (params.status && params.status !== 'All') qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  return await requestPartnerApi<PagedOutboundLoadsDto>(
    `/api/v1/transport-requests/loads?${qs.toString()}`,
    { method: 'GET', signal },
    actor,
  );
}

export async function getOutboundLoadById(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<OutboundLoadDetailDto> {
  return await requestPartnerApi<OutboundLoadDetailDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}`,
    { method: 'GET', signal },
    actor,
  );
}

export async function createOutboundDraft(
  payload: UpsertOutboundDraftRequest,
  actor: PartnerActorHeadersContext,
): Promise<OutboundLoadDetailDto> {
  return await requestPartnerApi<OutboundLoadDetailDto>(
    '/api/v1/transport-requests/loads/drafts',
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export async function updateOutboundDraft(
  loadId: string,
  payload: UpsertOutboundDraftRequest,
  actor: PartnerActorHeadersContext,
): Promise<OutboundLoadDetailDto> {
  return await requestPartnerApi<OutboundLoadDetailDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    actor,
  );
}

export async function publishOutboundLoad(
  loadId: string,
  payload: PublishOutboundLoadRequest,
  actor: PartnerActorHeadersContext,
): Promise<{ loadId: string; publicLoadNumber: string; publishingCycleId: string }> {
  return await requestPartnerApi(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/publish`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export async function getOutboundMarketplaceOverview(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<OutboundMarketplaceOverviewDto> {
  return await requestPartnerApi<OutboundMarketplaceOverviewDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/marketplace-overview`,
    { method: 'GET', signal },
    actor,
  );
}

export async function closeOutboundBidding(
  loadId: string,
  cycleVersion: number,
  reasonNotes: string | null,
  actor: PartnerActorHeadersContext,
): Promise<void> {
  await requestPartnerApi(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/close-bidding`,
    { method: 'POST', body: JSON.stringify({ cycleVersion, reasonNotes }) },
    actor,
  );
}

export async function acceptOutboundBid(
  publishingCycleId: string,
  bidId: string,
  idempotencyKey: string,
  actor: PartnerActorHeadersContext,
): Promise<unknown> {
  return await requestPartnerApi(
    `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/bids/${encodeURIComponent(bidId)}/accept`,
    { method: 'POST', body: JSON.stringify({ idempotencyKey }) },
    actor,
  );
}

export async function rejectOutboundBid(
  publishingCycleId: string,
  bidId: string,
  reasonNotes: string | null,
  actor: PartnerActorHeadersContext,
): Promise<unknown> {
  return await requestPartnerApi(
    `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/bids/${encodeURIComponent(bidId)}/reject`,
    { method: 'POST', body: JSON.stringify({ reasonNotes }) },
    actor,
  );
}
