import {
  fetchPartnerBlob,
  requestPartnerApi,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import type {
  BulkCreateOutboundDraftsRequest,
  BulkCreateOutboundDraftsResultDto,
  OutboundAttachmentDto,
  OutboundDispatchDocumentsDto,
  OutboundLoadDetailDto,
  OutboundMarketplaceOverviewDto,
  PagedOutboundLoadsDto,
  PartnerSavedLocationDto,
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

export async function duplicateOutboundDraft(
  loadId: string,
  actor: PartnerActorHeadersContext,
): Promise<OutboundLoadDetailDto> {
  return await requestPartnerApi<OutboundLoadDetailDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/duplicate`,
    { method: 'POST' },
    actor,
  );
}

export async function bulkCreateOutboundDrafts(
  payload: BulkCreateOutboundDraftsRequest,
  idempotencyKey: string,
  actor: PartnerActorHeadersContext,
): Promise<BulkCreateOutboundDraftsResultDto> {
  return await requestPartnerApi<BulkCreateOutboundDraftsResultDto>(
    '/api/v1/transport-requests/loads/bulk-drafts',
    {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    },
    actor,
  );
}

export async function deleteOutboundDraft(
  loadId: string,
  rowVersion: string | undefined,
  actor: PartnerActorHeadersContext,
): Promise<void> {
  const qs = rowVersion ? `?rowVersion=${encodeURIComponent(rowVersion)}` : '';
  await requestPartnerApi(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}${qs}`,
    { method: 'DELETE' },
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

export async function listOutboundAttachments(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<OutboundAttachmentDto[]> {
  return await requestPartnerApi<OutboundAttachmentDto[]>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments`,
    { method: 'GET', signal },
    actor,
  );
}

export async function uploadOutboundAttachment(
  loadId: string,
  file: File,
  category: 'CargoPhoto' | 'SupportingDocument',
  documentTypeId: string | null,
  actor: PartnerActorHeadersContext,
  customDocumentTypeName?: string | null,
): Promise<OutboundAttachmentDto> {
  const form = new FormData();
  form.append('file', file);
  form.append('attachmentCategory', category);
  if (documentTypeId) form.append('documentTypeId', documentTypeId);
  if (customDocumentTypeName?.trim()) {
    form.append('customDocumentTypeName', customDocumentTypeName.trim());
  }
  return await requestPartnerApi<OutboundAttachmentDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments`,
    { method: 'POST', body: form },
    actor,
  );
}

export async function getOutboundDispatchDocuments(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<OutboundDispatchDocumentsDto> {
  return await requestPartnerApi<OutboundDispatchDocumentsDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/dispatch-documents`,
    { method: 'GET', signal },
    actor,
  );
}

export async function replaceOutboundAttachment(
  loadId: string,
  attachmentId: string,
  file: File,
  expectedLoadRowVersion: string | undefined,
  actor: PartnerActorHeadersContext,
  customDocumentTypeName?: string | null,
): Promise<OutboundAttachmentDto> {
  const form = new FormData();
  form.append('file', file);
  if (expectedLoadRowVersion) form.append('expectedLoadRowVersion', expectedLoadRowVersion);
  if (customDocumentTypeName?.trim()) {
    form.append('customDocumentTypeName', customDocumentTypeName.trim());
  }
  return await requestPartnerApi<OutboundAttachmentDto>(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments/${encodeURIComponent(attachmentId)}/replace`,
    { method: 'POST', body: form },
    actor,
  );
}

export async function deleteOutboundAttachment(
  loadId: string,
  attachmentId: string,
  actor: PartnerActorHeadersContext,
): Promise<{ deleted: boolean; loadRowVersion?: string }> {
  return await requestPartnerApi(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' },
    actor,
  );
}

export async function fetchOutboundAttachmentBlob(
  loadId: string,
  attachmentId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<Blob> {
  return await fetchPartnerBlob(
    `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments/${encodeURIComponent(attachmentId)}/content`,
    actor,
    signal,
  );
}

export async function listPartnerSavedLocations(
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<PartnerSavedLocationDto[]> {
  try {
    return await requestPartnerApi<PartnerSavedLocationDto[]>(
      '/api/v1/transport-requests/saved-locations',
      { method: 'GET', signal },
      actor,
    );
  } catch {
    return [];
  }
}

export async function recordPartnerSavedLocationUse(
  savedLocationId: string,
  actor: PartnerActorHeadersContext,
): Promise<void> {
  try {
    await requestPartnerApi(
      `/api/v1/transport-requests/saved-locations/${encodeURIComponent(savedLocationId)}/record-use`,
      { method: 'POST' },
      actor,
    );
  } catch {
    // non-blocking telemetry
  }
}
