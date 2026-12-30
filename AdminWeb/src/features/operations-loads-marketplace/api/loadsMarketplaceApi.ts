import {
  createApiClient,
  fetchAdminBlobApi,
  requestApiEnvelope,
} from '../../../shared/api/httpClient.ts';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import type {
  AdminMarketplaceDashboardSummaryDto,
  DisputeOutcomeType,
  HoldCategory,
  LoadDisputeDto,
  LoadOperationRecordDto,
  LoadReversalRequestDto,
  LoadsQueryFilters,
  PagedListResult,
  PostReversalLoadOutcome,
  ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

const ADMIN_MARKETPLACE_BASE = '/api/v1/admin/operations/loads-marketplace';
const requestMarketplaceJson = createApiClient(ADMIN_MARKETPLACE_BASE);
const requestAdminOperations = createApiClient('/api/v1/admin/operations');

interface BackendReversalDto {
  reversalRequestId: string;
  awardId: string;
  loadId: string;
  requestedByAccountId: string;
  requestedByRole: 'LoadOwner' | 'WinningProvider';
  counterpartyAccountId: string;
  reasonCode: string;
  reasonDetails: string;
  requestStatus: LoadReversalRequestDto['requestStatus'];
  responseDeadlineUtc: string;
  counterpartyRespondedAtUtc?: string | null;
  counterpartyResponseNotes?: string | null;
  triagedByAdminUserId?: string | null;
  adminTriageNotes?: string | null;
  reviewedBySuperAdminUserId?: string | null;
  adminDecisionNotes?: string | null;
  financialDecisionType?: ReversalFinancialDecisionType | null;
  compensationAmount?: number | null;
  cancellationFeeAmount?: number | null;
  decisionCurrency?: string | null;
  postReversalLoadOutcome?: PostReversalLoadOutcome | null;
  escrowDispositionOperationId?: string | null;
  requestVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  publicLoadNumber?: string | null;
  routeLabel?: string | null;
  agreedFreightAmount?: number;
  escrowTotalAmount?: number;
  currencyCode?: string | null;
  requestedByDisplayName?: string | null;
  counterpartyDisplayName?: string | null;
  isWithinFreeReversalWindow?: boolean;
  suggestedCompensationRateSnapshot?: number;
  isSelfOwnedRequest?: boolean;
}

interface BackendDisputeDto {
  disputeId: string;
  disputeCode: string;
  loadId: string;
  awardId: string;
  escrowOperationId: string;
  disputeCategory: LoadDisputeDto['disputeCategory'];
  disputeStatus: LoadDisputeDto['disputeStatus'];
  raisedByAccountId: string;
  raisedByRole: LoadDisputeDto['raisedByRole'];
  claimSummary: string;
  investigatedByAdminUserId?: string | null;
  adminInvestigationNotes?: string | null;
  recommendedOutcome?: DisputeOutcomeType | null;
  recommendedOwnerAmount?: number | null;
  recommendedProviderAmount?: number | null;
  resolvedBySuperAdminUserId?: string | null;
  finalOutcome?: DisputeOutcomeType | null;
  finalOwnerRefundAmount?: number | null;
  finalProviderReleaseAmount?: number | null;
  resolutionCurrency: string;
  resolutionNotes?: string | null;
  escrowDispositionOperationId?: string | null;
  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  publicLoadNumber?: string | null;
  routeLabel?: string | null;
  escrowTotalAmount?: number;
  raisedByDisplayName?: string | null;
  againstDisplayName?: string | null;
  isSelfOwnedDispute?: boolean;
}

function mapReversalDto(raw: BackendReversalDto): LoadReversalRequestDto {
  return {
    reversalRequestId: raw.reversalRequestId,
    awardId: raw.awardId,
    loadId: raw.loadId,
    publicLoadNumber: raw.publicLoadNumber?.trim() || raw.loadId.slice(0, 8).toUpperCase(),
    routeLabel: raw.routeLabel?.trim() || '—',
    requestedByAccountId: raw.requestedByAccountId,
    requestedByActorUserId: raw.requestedByAccountId,
    requestedByDisplayName: raw.requestedByDisplayName?.trim() || '',
    requestedByRole: raw.requestedByRole,
    counterpartyDisplayName: raw.counterpartyDisplayName?.trim() || '',
    agreedFreightAmount: raw.agreedFreightAmount ?? 0,
    escrowTotalAmount: raw.escrowTotalAmount ?? 0,
    currencyCode: raw.currencyCode?.trim() || raw.decisionCurrency?.trim() || 'YER',
    reasonCode: raw.reasonCode,
    reasonDetails: raw.reasonDetails,
    requestStatus: raw.requestStatus,
    isWithinFreeReversalWindow: Boolean(raw.isWithinFreeReversalWindow),
    suggestedCompensationRateSnapshot: raw.suggestedCompensationRateSnapshot ?? 0,
    responseDeadlineUtc: raw.responseDeadlineUtc,
    counterpartyRespondedAtUtc: raw.counterpartyRespondedAtUtc ?? null,
    counterpartyResponseNotes: raw.counterpartyResponseNotes ?? null,
    triagedByAdminUserId: raw.triagedByAdminUserId ?? null,
    adminTriageNotes: raw.adminTriageNotes ?? null,
    reviewedBySuperAdminUserId: raw.reviewedBySuperAdminUserId ?? null,
    adminDecisionNotes: raw.adminDecisionNotes ?? null,
    financialDecisionType: raw.financialDecisionType ?? null,
    compensationAmount: raw.compensationAmount ?? null,
    cancellationFeeAmount: raw.cancellationFeeAmount ?? null,
    postReversalLoadOutcome: raw.postReversalLoadOutcome ?? null,
    escrowDispositionOperationId: raw.escrowDispositionOperationId ?? null,
    isSelfOwnedRequest: Boolean(raw.isSelfOwnedRequest),
    requestVersion: raw.requestVersion,
    createdAtUtc: raw.createdAtUtc,
    updatedAtUtc: raw.updatedAtUtc,
  };
}

function mapDisputeDto(raw: BackendDisputeDto): LoadDisputeDto {
  return {
    disputeId: raw.disputeId,
    disputeCode: raw.disputeCode,
    loadId: raw.loadId,
    publicLoadNumber: raw.publicLoadNumber?.trim() || raw.loadId.slice(0, 8).toUpperCase(),
    awardId: raw.awardId,
    escrowOperationId: raw.escrowOperationId,
    routeLabel: raw.routeLabel?.trim() || '—',
    disputeCategory: raw.disputeCategory,
    disputeStatus: raw.disputeStatus,
    raisedByActorUserId: raw.raisedByAccountId,
    raisedByDisplayName: raw.raisedByDisplayName?.trim() || '',
    raisedByRole: raw.raisedByRole,
    againstDisplayName: raw.againstDisplayName?.trim() || null,
    claimSummary: raw.claimSummary,
    escrowTotalAmount: raw.escrowTotalAmount ?? 0,
    currencyCode: raw.resolutionCurrency || 'YER',
    investigatedByAdminUserId: raw.investigatedByAdminUserId ?? null,
    adminInvestigationNotes: raw.adminInvestigationNotes ?? null,
    recommendedOutcome: raw.recommendedOutcome ?? null,
    recommendedOwnerAmount: raw.recommendedOwnerAmount ?? null,
    recommendedProviderAmount: raw.recommendedProviderAmount ?? null,
    resolvedBySuperAdminUserId: raw.resolvedBySuperAdminUserId ?? null,
    finalOutcome: raw.finalOutcome ?? null,
    finalOwnerRefundAmount: raw.finalOwnerRefundAmount ?? null,
    finalProviderReleaseAmount: raw.finalProviderReleaseAmount ?? null,
    resolutionNotes: raw.resolutionNotes ?? null,
    escrowDispositionOperationId: raw.escrowDispositionOperationId ?? null,
    isSelfOwnedDispute: Boolean(raw.isSelfOwnedDispute),
    concurrencyVersion: raw.concurrencyVersion,
    createdAtUtc: raw.createdAtUtc,
    updatedAtUtc: raw.updatedAtUtc,
  };
}

function buildLoadsQuery(filters?: LoadsQueryFilters): string {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  if (filters?.currency && filters.currency !== 'All') params.set('currency', filters.currency);
  if (filters?.loadSource && filters.loadSource !== 'All') params.set('loadSource', filters.loadSource);
  if (filters?.pricingMode && filters.pricingMode !== 'All') params.set('pricingMode', filters.pricingMode);
  if (filters?.holdCategory && filters.holdCategory !== 'All') params.set('holdCategory', filters.holdCategory);
  if (filters?.creationBatchId?.trim()) params.set('creationBatchId', filters.creationBatchId.trim());
  if (filters?.restrictedOnly) params.set('restrictedOnly', 'true');
  if (filters?.requiresPermitOnly) params.set('requiresPermitOnly', 'true');
  if (filters?.page && filters.page > 0) params.set('page', String(filters.page));
  if (filters?.pageSize && filters.pageSize > 0) params.set('pageSize', String(filters.pageSize));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/** Operations API client for Loads Control Tower, Holds, Cycles, Bids Moderation, Reversals & Disputes. */
export const loadsMarketplaceApi = {
  getDashboardSummary(signal?: AbortSignal): Promise<AdminMarketplaceDashboardSummaryDto> {
    return requestMarketplaceJson<AdminMarketplaceDashboardSummaryDto>('/dashboard-summary', {
      signal,
    });
  },

  async listLoadsPaged(
    filters?: LoadsQueryFilters,
    signal?: AbortSignal,
  ): Promise<PagedListResult<LoadOperationRecordDto>> {
    const qs = buildLoadsQuery(filters);
    const { data, meta } = await requestApiEnvelope<LoadOperationRecordDto[]>(
      `${ADMIN_MARKETPLACE_BASE}/loads${qs}`,
      { signal },
    );
    const items = Array.isArray(data) ? data : [];
    const page = filters?.page && filters.page > 0 ? filters.page : 1;
    const pageSize = filters?.pageSize && filters.pageSize > 0 ? filters.pageSize : 20;
    return {
      items,
      meta: meta ?? { page, pageSize, totalCount: items.length, hasNextPage: false },
    };
  },

  async listLoads(
    signal?: AbortSignal,
    filters?: LoadsQueryFilters,
  ): Promise<LoadOperationRecordDto[]> {
    const res = await this.listLoadsPaged(filters, signal);
    return res.items;
  },

  getLoadDetails(loadId: string, signal?: AbortSignal): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}`,
      { signal },
    );
  },

  async fetchAttachmentBlob(
    loadId: string,
    attachmentId: string,
    language: string,
  ): Promise<Blob | null> {
    const token = getActiveAdminToken();
    if (!token) return null;
    return fetchAdminBlobApi(
      `/api/v1/transport-requests/loads/${encodeURIComponent(loadId)}/attachments/${encodeURIComponent(attachmentId)}/content`,
      { language, token },
    );
  },

  placeHold(
    loadId: string,
    payload: {
      concurrencyVersion: number;
      holdCategory: Extract<HoldCategory, 'Operational' | 'Financial'>;
      reasonCode: string;
      reasonNotes: string;
    },
  ): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}/holds`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          holdCategory: payload.holdCategory,
          reasonCode: payload.reasonCode.trim(),
          reasonNotes: payload.reasonNotes.trim(),
        }),
      },
    );
  },

  liftHold(
    loadId: string,
    holdId: string,
    payload: { concurrencyVersion: number; liftNotes: string },
  ): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}/holds/${encodeURIComponent(holdId)}/lift`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          liftNotes: payload.liftNotes.trim(),
        }),
      },
    );
  },

  closeCycleByAdmin(
    loadId: string,
    publishingCycleId: string,
    payload: { concurrencyVersion: number; reasonCode: string; notes: string },
  ): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}/cycles/${encodeURIComponent(publishingCycleId)}/close`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          reasonCode: payload.reasonCode.trim(),
          notes: payload.notes.trim(),
        }),
      },
    );
  },

  disqualifyBid(
    loadId: string,
    bidId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}/bids/${encodeURIComponent(bidId)}/disqualify`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          reason: payload.reason.trim(),
        }),
      },
    );
  },

  quarantineAttachment(
    loadId: string,
    attachmentId: string,
    payload: { reason: string },
  ): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}/attachments/${encodeURIComponent(attachmentId)}/quarantine`,
      {
        method: 'POST',
        body: JSON.stringify({
          reason: payload.reason.trim(),
        }),
      },
    );
  },

  async listReversalRequests(signal?: AbortSignal): Promise<LoadReversalRequestDto[]> {
    const { data } = await requestApiEnvelope<BackendReversalDto[]>(
      `${ADMIN_MARKETPLACE_BASE}/reversals?page=1&pageSize=50`,
      { signal },
    );
    return Array.isArray(data) ? data.map(mapReversalDto) : [];
  },

  async triageReversalRequest(
    reversalRequestId: string,
    payload: { requestVersion: number; triageNotes: string },
  ): Promise<LoadReversalRequestDto> {
    const res = await requestAdminOperations<BackendReversalDto>(
      `/reversals/${encodeURIComponent(reversalRequestId)}/triage`,
      {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion: payload.requestVersion,
          notes: payload.triageNotes.trim(),
        }),
      },
    );
    return mapReversalDto(res);
  },

  async decideReversalRequest(
    reversalRequestId: string,
    payload: {
      requestVersion: number;
      approve: boolean;
      decisionNotes: string;
      financialDecisionType?: ReversalFinancialDecisionType;
      compensationAmount?: number;
      cancellationFeeAmount?: number;
      postReversalLoadOutcome?: PostReversalLoadOutcome;
    },
  ): Promise<LoadReversalRequestDto> {
    const res = await requestAdminOperations<BackendReversalDto>(
      `/reversals/${encodeURIComponent(reversalRequestId)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion: payload.requestVersion,
          approveCancellation: payload.approve,
          decisionNotes: payload.decisionNotes.trim(),
          financialDecisionType: payload.financialDecisionType ?? null,
          compensationAmount: payload.compensationAmount ?? null,
          cancellationFeeAmount: payload.cancellationFeeAmount ?? null,
          postReversalLoadOutcome: payload.postReversalLoadOutcome ?? null,
        }),
      },
    );
    return mapReversalDto(res);
  },

  async listDisputes(signal?: AbortSignal): Promise<LoadDisputeDto[]> {
    const { data } = await requestApiEnvelope<BackendDisputeDto[]>(
      `${ADMIN_MARKETPLACE_BASE}/disputes?page=1&pageSize=50`,
      { signal },
    );
    return Array.isArray(data) ? data.map(mapDisputeDto) : [];
  },

  async recommendDisputeOutcome(
    disputeId: string,
    payload: {
      concurrencyVersion: number;
      investigationNotes: string;
      recommendedOutcome: DisputeOutcomeType;
      recommendedOwnerAmount?: number;
      recommendedProviderAmount?: number;
    },
  ): Promise<LoadDisputeDto> {
    const res = await requestAdminOperations<BackendDisputeDto>(
      `/disputes/${encodeURIComponent(disputeId)}/recommend`,
      {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion: payload.concurrencyVersion,
          investigationNotes: payload.investigationNotes.trim(),
          recommendedOutcome: payload.recommendedOutcome,
          recommendedOwnerAmount: payload.recommendedOwnerAmount ?? null,
          recommendedProviderAmount: payload.recommendedProviderAmount ?? null,
        }),
      },
    );
    return mapDisputeDto(res);
  },

  async resolveDispute(
    disputeId: string,
    payload: {
      concurrencyVersion: number;
      approveSettlement: boolean;
      finalOutcome: DisputeOutcomeType;
      ownerRefundAmount?: number;
      providerReleaseAmount?: number;
      resolutionNotes: string;
    },
  ): Promise<LoadDisputeDto> {
    const res = await requestAdminOperations<BackendDisputeDto>(
      `/disputes/${encodeURIComponent(disputeId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion: payload.concurrencyVersion,
          rejectDispute: !payload.approveSettlement,
          finalOutcome: payload.finalOutcome,
          finalOwnerRefundAmount: payload.ownerRefundAmount ?? null,
          finalProviderReleaseAmount: payload.providerReleaseAmount ?? null,
          resolutionNotes: payload.resolutionNotes.trim(),
        }),
      },
    );
    return mapDisputeDto(res);
  },
};
