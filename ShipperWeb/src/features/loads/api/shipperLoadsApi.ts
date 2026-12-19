import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  AttachmentDeletionResultDto,
  LoadAttachmentDto,
  LoadDetailDto,
  PagedLoadsDto,
  PublishLoadRequest,
  PublishLoadResponseDto,
  UpsertLoadDraftRequest,
} from '../types/loads.types.ts';

export const shipperLoadsApi = {
  list(
    params: {
      status?: string;
      search?: string;
      sortBy?: string;
      page?: number;
      pageSize?: number;
    },
    actor: RequestActorContext,
  ): Promise<PagedLoadsDto> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return requestShipperApi<PagedLoadsDto>(
      `/api/v1/transport-requests/loads?${qs.toString()}`,
      { method: 'GET' },
      actor,
    );
  },

  getById(
    loadId: string,
    actor: RequestActorContext,
    draftOnly = false,
  ): Promise<LoadDetailDto> {
    const qs = draftOnly ? '?draftOnly=true' : '';
    return requestShipperApi<LoadDetailDto>(
      `/api/v1/transport-requests/loads/${loadId}${qs}`,
      { method: 'GET' },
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

  publish(
    loadId: string,
    payload: PublishLoadRequest,
    actor: RequestActorContext,
  ): Promise<PublishLoadResponseDto> {
    return requestShipperApi<PublishLoadResponseDto>(
      `/api/v1/transport-requests/loads/${loadId}/publish`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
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
};
