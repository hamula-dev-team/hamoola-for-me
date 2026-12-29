import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  DisputeOutcomeType,
  HoldCategory,
  LoadDisputeDto,
  LoadOperationRecordDto,
  LoadReversalRequestDto,
  PostReversalLoadOutcome,
  ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

const requestMarketplaceJson = createApiClient(
  '/api/v1/admin/operations/loads-marketplace',
);
const requestMarketplacePublicOps = createApiClient('/api/v1/marketplace');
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
    requestedByDisplayName: raw.requestedByRole,
    requestedByRole: raw.requestedByRole,
    counterpartyDisplayName: raw.counterpartyAccountId.slice(0, 8),
    agreedFreightAmount: 0,
    escrowTotalAmount: 0,
    currencyCode: raw.decisionCurrency ?? 'SAR',
    reasonCode: raw.reasonCode,
    reasonDetails: raw.reasonDetails,
    requestStatus: raw.requestStatus,
    isWithinFreeReversalWindow: false,
    suggestedCompensationRateSnapshot: 0,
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
    raisedByDisplayName: raw.raisedByRole,
    raisedByRole: raw.raisedByRole,
    againstDisplayName: null,
    claimSummary: raw.claimSummary,
    escrowTotalAmount: 0,
    currencyCode: raw.resolutionCurrency || 'SAR',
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
    concurrencyVersion: raw.concurrencyVersion,
    createdAtUtc: raw.createdAtUtc,
    updatedAtUtc: raw.updatedAtUtc,
  };
}

/** Operations API client for Loads, Holds, Cycles, Bids Moderation, Reversals & Disputes. */
export const loadsMarketplaceApi = {
  listLoads(
    signal?: AbortSignal,
    filters?: { status?: string; search?: string; currency?: string; page?: number; pageSize?: number },
  ): Promise<LoadOperationRecordDto[]> {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.currency) params.set('currency', filters.currency);
    if (filters?.page && filters.page > 0) params.set('page', String(filters.page));
    if (filters?.pageSize && filters.pageSize > 0) params.set('pageSize', String(filters.pageSize));
    const qs = params.toString();
    return requestMarketplaceJson<LoadOperationRecordDto[]>(qs ? `/loads?${qs}` : '/loads', { signal });
  },

  getLoadDetails(loadId: string, signal?: AbortSignal): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}`,
      { signal },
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
    const items = await requestMarketplacePublicOps<BackendReversalDto[]>(
      '/reversals?page=1&pageSize=50',
      { signal },
    );
    return Array.isArray(items) ? items.map(mapReversalDto) : [];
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
    const items = await requestMarketplacePublicOps<BackendDisputeDto[]>(
      '/disputes?page=1&pageSize=50',
      { signal },
    );
    return Array.isArray(items) ? items.map(mapDisputeDto) : [];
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
