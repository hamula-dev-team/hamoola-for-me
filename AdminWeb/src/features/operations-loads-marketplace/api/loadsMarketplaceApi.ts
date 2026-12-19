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

/** Operations API client for Loads, Holds, Cycles, Bids Moderation, Reversals & Disputes. */
export const loadsMarketplaceApi = {
  listLoads(): Promise<LoadOperationRecordDto[]> {
    return requestMarketplaceJson<LoadOperationRecordDto[]>('/loads');
  },

  getLoadDetails(loadId: string): Promise<LoadOperationRecordDto> {
    return requestMarketplaceJson<LoadOperationRecordDto>(
      `/loads/${encodeURIComponent(loadId)}`,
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

  listReversalRequests(): Promise<LoadReversalRequestDto[]> {
    return requestMarketplaceJson<LoadReversalRequestDto[]>('/reversals');
  },

  triageReversalRequest(
    reversalRequestId: string,
    payload: { requestVersion: number; triageNotes: string },
  ): Promise<LoadReversalRequestDto> {
    return requestMarketplaceJson<LoadReversalRequestDto>(
      `/reversals/${encodeURIComponent(reversalRequestId)}/triage`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          triageNotes: payload.triageNotes.trim(),
        }),
      },
    );
  },

  decideReversalRequest(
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
    return requestMarketplaceJson<LoadReversalRequestDto>(
      `/reversals/${encodeURIComponent(reversalRequestId)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          decisionNotes: payload.decisionNotes.trim(),
        }),
      },
    );
  },

  listDisputes(): Promise<LoadDisputeDto[]> {
    return requestMarketplaceJson<LoadDisputeDto[]>('/disputes');
  },

  recommendDisputeOutcome(
    disputeId: string,
    payload: {
      concurrencyVersion: number;
      investigationNotes: string;
      recommendedOutcome: DisputeOutcomeType;
      recommendedOwnerAmount?: number;
      recommendedProviderAmount?: number;
    },
  ): Promise<LoadDisputeDto> {
    return requestMarketplaceJson<LoadDisputeDto>(
      `/disputes/${encodeURIComponent(disputeId)}/recommend`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          investigationNotes: payload.investigationNotes.trim(),
        }),
      },
    );
  },

  resolveDispute(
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
    return requestMarketplaceJson<LoadDisputeDto>(
      `/disputes/${encodeURIComponent(disputeId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          resolutionNotes: payload.resolutionNotes.trim(),
        }),
      },
    );
  },
};
