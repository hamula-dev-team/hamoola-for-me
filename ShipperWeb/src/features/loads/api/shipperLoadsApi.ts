import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  AcceptBidRequest,
  AttachmentDeletionResultDto,
  BulkBatchSummaryDto,
  BulkCreateDraftsRequest,
  BulkCreateDraftsResultDto,
  CloseLoadBiddingRequest,
  LoadAttachmentDto,
  LoadAwardDto,
  LoadDetailDto,
  LoadDispatchDocumentsDto,
  LoadDisputeDto,
  LoadReversalRequestDto,
  OpenDisputeRequest,
  OwnerCycleStatusResult,
  OwnerMarketplaceOverviewDto,
  PagedLoadsDto,
  PublishLoadRequest,
  PublishLoadResponseDto,
  RespondReversalRequest,
  ShipperDashboardSummaryDto,
  SubmitReversalRequest,
  UpsertLoadDraftRequest,
} from '../types/loads.types.ts';

export const shipperLoadsApi = {
  getDashboardSummary(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<ShipperDashboardSummaryDto> {
    return requestShipperApi<ShipperDashboardSummaryDto>(
      '/api/v1/transport-requests/loads/dashboard-summary',
      { method: 'GET', signal },
      actor,
    );
  },

  listBatches(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<BulkBatchSummaryDto[]> {
    return requestShipperApi<BulkBatchSummaryDto[]>(
      '/api/v1/transport-requests/loads/batches',
      { method: 'GET', signal },
      actor,
    );
  },

  bulkCreateDrafts(
    payload: BulkCreateDraftsRequest,
    idempotencyKey: string,
    actor: RequestActorContext,
  ): Promise<BulkCreateDraftsResultDto> {
    return requestShipperApi<BulkCreateDraftsResultDto>(
      '/api/v1/transport-requests/loads/bulk-drafts',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(payload),
      },
      actor,
    );
  },
  list(
    params: {
      status?: string;
      search?: string;
      sortBy?: string;
      page?: number;
      pageSize?: number;
      batchId?: string;
    },
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<PagedLoadsDto> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    if (params.batchId) qs.set('batchId', params.batchId);
    return requestShipperApi<PagedLoadsDto>(
      `/api/v1/transport-requests/loads?${qs.toString()}`,
      { method: 'GET', signal },
      actor,
    );
  },

  getById(
    loadId: string,
    actor: RequestActorContext,
    draftOnly = false,
    signal?: AbortSignal,
  ): Promise<LoadDetailDto> {
    const qs = draftOnly ? '?draftOnly=true' : '';
    return requestShipperApi<LoadDetailDto>(
      `/api/v1/transport-requests/loads/${loadId}${qs}`,
      { method: 'GET', signal },
      actor,
    );
  },

  createDraft(
    payload: UpsertLoadDraftRequest,
    actor: RequestActorContext,
  ): Promise<LoadDetailDto> {
    return requestShipperApi<LoadDetailDto>(
      '/api/v1/transport-requests/loads/drafts',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      actor,
    );
  },

  updateDraft(
    loadId: string,
    payload: UpsertLoadDraftRequest,
    actor: RequestActorContext,
  ): Promise<LoadDetailDto> {
    return requestShipperApi<LoadDetailDto>(
      `/api/v1/transport-requests/loads/${loadId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      actor,
    );
  },

  deleteDraft(
    loadId: string,
    rowVersion: string | null,
    actor: RequestActorContext,
  ): Promise<boolean> {
    const qs = new URLSearchParams();
    if (rowVersion) qs.set('rowVersion', rowVersion);
    qs.set('reason', 'Shipper deleted draft prior to publish');
    return requestShipperApi<boolean>(
      `/api/v1/transport-requests/loads/${loadId}?${qs.toString()}`,
      { method: 'DELETE' },
      actor,
    );
  },

  duplicateDraft(
    loadId: string,
    actor: RequestActorContext,
  ): Promise<LoadDetailDto> {
    return requestShipperApi<LoadDetailDto>(
      `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/duplicate`,
      { method: 'POST' },
      actor,
    );
  },

  publish(
    loadId: string,
    payload: PublishLoadRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<PublishLoadResponseDto> {
    return requestShipperApi<PublishLoadResponseDto>(
      `/api/v1/transport-requests/loads/${loadId}/publish`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  getMarketplaceOverview(
    loadId: string,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<OwnerMarketplaceOverviewDto> {
    return requestShipperApi<OwnerMarketplaceOverviewDto>(
      `/api/v1/transport-requests/loads/${loadId}/marketplace-overview`,
      { method: 'GET', signal },
      actor,
    );
  },

  closeBidding(
    loadId: string,
    payload: CloseLoadBiddingRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<OwnerCycleStatusResult> {
    return requestShipperApi<OwnerCycleStatusResult>(
      `/api/v1/transport-requests/loads/${loadId}/close-bidding`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  republish(
    loadId: string,
    payload: PublishLoadRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<PublishLoadResponseDto> {
    return requestShipperApi<PublishLoadResponseDto>(
      `/api/v1/transport-requests/loads/${loadId}/republish`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  listAttachments(
    loadId: string,
    actor: RequestActorContext,
  ): Promise<LoadAttachmentDto[]> {
    return requestShipperApi<LoadAttachmentDto[]>(
      `/api/v1/transport-requests/loads/${loadId}/attachments`,
      { method: 'GET' },
      actor,
    );
  },

  getDispatchDocuments(
    loadId: string,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadDispatchDocumentsDto> {
    return requestShipperApi<LoadDispatchDocumentsDto>(
      `/api/v1/transport-requests/loads/${loadId}/dispatch-documents`,
      { method: 'GET', signal },
      actor,
    );
  },

  uploadAttachment(
    loadId: string,
    formData: FormData,
    actor: RequestActorContext,
  ): Promise<LoadAttachmentDto> {
    return requestShipperApi<LoadAttachmentDto>(
      `/api/v1/transport-requests/loads/${loadId}/attachments`,
      {
        method: 'POST',
        body: formData,
      },
      actor,
    );
  },

  replaceAttachment(
    loadId: string,
    attachmentId: string,
    formData: FormData,
    actor: RequestActorContext,
  ): Promise<LoadAttachmentDto> {
    return requestShipperApi<LoadAttachmentDto>(
      `/api/v1/transport-requests/loads/${loadId}/attachments/${attachmentId}/replace`,
      {
        method: 'POST',
        body: formData,
      },
      actor,
    );
  },

  updateAttachment(
    loadId: string,
    attachmentId: string,
    body: { customDocumentTypeName?: string | null; displayOrder?: number | null },
    actor: RequestActorContext,
  ): Promise<LoadAttachmentDto> {
    return requestShipperApi<LoadAttachmentDto>(
      `/api/v1/transport-requests/loads/${loadId}/attachments/${attachmentId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
      actor,
    );
  },

  deleteAttachment(
    loadId: string,
    attachmentId: string,
    actor: RequestActorContext,
  ): Promise<AttachmentDeletionResultDto> {
    return requestShipperApi<AttachmentDeletionResultDto>(
      `/api/v1/transport-requests/loads/${loadId}/attachments/${attachmentId}`,
      { method: 'DELETE' },
      actor,
    );
  },

  acceptBid(
    publishingCycleId: string,
    bidId: string,
    payload: AcceptBidRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadAwardDto> {
    return requestShipperApi<LoadAwardDto>(
      `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/bids/${encodeURIComponent(bidId)}/accept`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  rejectBid(
    publishingCycleId: string,
    bidId: string,
    payload: { expectedBidVersion: number; rejectionReason?: string | null },
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<boolean> {
    return requestShipperApi<boolean>(
      `/api/v1/marketplace/cycles/${encodeURIComponent(publishingCycleId)}/bids/${encodeURIComponent(bidId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  getActiveAward(
    loadId: string,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadAwardDto> {
    return requestShipperApi<LoadAwardDto>(
      `/api/v1/marketplace/loads/${encodeURIComponent(loadId)}/award`,
      { method: 'GET', signal },
      actor,
    );
  },

  submitReversal(
    awardId: string,
    payload: SubmitReversalRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadReversalRequestDto> {
    return requestShipperApi<LoadReversalRequestDto>(
      `/api/v1/marketplace/awards/${encodeURIComponent(awardId)}/reversals`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  respondToReversal(
    reversalRequestId: string,
    payload: RespondReversalRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadReversalRequestDto> {
    return requestShipperApi<LoadReversalRequestDto>(
      `/api/v1/marketplace/reversals/${encodeURIComponent(reversalRequestId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },

  listReversals(
    actor: RequestActorContext,
    status?: string,
    signal?: AbortSignal,
  ): Promise<LoadReversalRequestDto[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return requestShipperApi<LoadReversalRequestDto[]>(
      `/api/v1/marketplace/reversals${qs}`,
      { method: 'GET', signal },
      actor,
    );
  },

  openDispute(
    payload: OpenDisputeRequest,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LoadDisputeDto> {
    return requestShipperApi<LoadDisputeDto>(
      '/api/v1/marketplace/disputes',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      },
      actor,
    );
  },
};
