import {
  createApiClient,
  fetchAdminBlobApi,
  requestApiEnvelope,
} from '../../../shared/api/httpClient.ts';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import type {
  AdminExecutiveExecutionSummaryDto,
  PostClosureClaimDto,
  TripAssignmentSummaryDto,
  TripExecutionDetailDto,
  TripRatingDto,
} from '../types/execution.types.ts';

const requestExec = createApiClient('/api/v1/execution');

export const adminExecutionApi = {
  getExecutiveSummary(signal?: AbortSignal): Promise<AdminExecutiveExecutionSummaryDto> {
    return requestExec<AdminExecutiveExecutionSummaryDto>('/admin/executive-summary', {
      method: 'GET',
      signal,
    });
  },

  async listAssignments(
    params: { status?: string; exceptionsOnly?: boolean; search?: string; page?: number; pageSize?: number },
    signal?: AbortSignal,
  ): Promise<{ items: TripAssignmentSummaryDto[]; totalCount: number }> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.exceptionsOnly) qs.set('exceptionsOnly', 'true');
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const env = await requestApiEnvelope<TripAssignmentSummaryDto[]>(
      `/api/v1/execution/admin/assignments${suffix}`,
      { method: 'GET', signal },
    );
    return {
      items: env.data ?? [],
      totalCount: env.meta?.totalCount ?? (env.data?.length ?? 0),
    };
  },

  getExecutionByLoad(loadId: string, signal?: AbortSignal): Promise<TripExecutionDetailDto> {
    return requestExec<TripExecutionDetailDto>(`/admin/loads/${loadId}`, { method: 'GET', signal });
  },

  resolveException(loadId: string, resolutionNotes: string): Promise<TripExecutionDetailDto> {
    return requestExec<TripExecutionDetailDto>(`/admin/loads/${loadId}/exceptions/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolutionNotes }),
    });
  },

  overrideDelivery(loadId: string, overrideReason: string, idempotencyKey?: string): Promise<TripExecutionDetailDto> {
    return requestExec<TripExecutionDetailDto>(`/admin/loads/${loadId}/override-delivery`, {
      method: 'POST',
      body: JSON.stringify({ overrideReason, idempotencyKey }),
    });
  },

  async listPostClosureClaims(
    params: { status?: string; search?: string; page?: number; pageSize?: number },
    signal?: AbortSignal,
  ): Promise<{ items: PostClosureClaimDto[]; totalCount: number }> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const env = await requestApiEnvelope<PostClosureClaimDto[]>(
      `/api/v1/execution/admin/post-closure-claims${suffix}`,
      { method: 'GET', signal },
    );
    return {
      items: env.data ?? [],
      totalCount: env.meta?.totalCount ?? (env.data?.length ?? 0),
    };
  },

  investigateClaim(
    claimId: string,
    payload: { investigationNotes: string; preliminaryLiableParty?: string | null },
  ): Promise<PostClosureClaimDto> {
    return requestExec<PostClosureClaimDto>(`/admin/post-closure-claims/${claimId}/investigate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  decideClaim(
    claimId: string,
    payload: {
      outcomeStatus: string;
      liableParty: string;
      approvedCompensationAmount: number | null;
      settlementChannel: string;
      securityDepositCaseId?: string | null;
      decisionNotes: string;
    },
  ): Promise<PostClosureClaimDto> {
    return requestExec<PostClosureClaimDto>(`/admin/post-closure-claims/${claimId}/decide`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listRatings(
    params: { moderationStatus?: string; search?: string; page?: number; pageSize?: number },
    signal?: AbortSignal,
  ): Promise<{ items: TripRatingDto[]; totalCount: number }> {
    const qs = new URLSearchParams();
    if (params.moderationStatus && params.moderationStatus !== 'All') {
      qs.set('moderationStatus', params.moderationStatus);
    }
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const env = await requestApiEnvelope<TripRatingDto[]>(
      `/api/v1/execution/admin/ratings${suffix}`,
      { method: 'GET', signal },
    );
    return {
      items: env.data ?? [],
      totalCount: env.meta?.totalCount ?? (env.data?.length ?? 0),
    };
  },

  moderateRating(
    ratingId: string,
    payload: { moderationStatus: 'Published' | 'HiddenByAdmin'; moderationReason: string },
  ): Promise<TripRatingDto> {
    return requestExec<TripRatingDto>(`/admin/ratings/${ratingId}/moderate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadEpodBlob(loadId: string, fileId: string, lang: string): Promise<Blob> {
    const blob = await fetchAdminBlobApi(
      `/api/v1/execution/loads/${loadId}/epod/files/${fileId}/download`,
      { language: lang, token: getActiveAdminToken() ?? '' },
    );
    if (!blob) {
      throw new Error('Unable to download delivery proof file.');
    }
    return blob;
  },
};
