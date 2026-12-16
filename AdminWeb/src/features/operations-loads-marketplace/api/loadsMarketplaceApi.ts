import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  DisputeOutcomeType,
  HoldCategory,
  LoadDisputeDto,
  LoadOperationRecordDto,
  LoadReversalRequestDto,
  PostReversalLoadOutcome,
  ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/operations/loads-marketplace';

async function requestMarketplaceJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    if (response.status === 401) throw new CatalogApiError('unauthorized');
    if (response.status === 403) throw new CatalogApiError('forbidden');
    if (response.status === 409) throw new CatalogApiError('conflict');
    if (response.status === 400 || response.status === 422) {
      const msg =
        typeof body === 'object' && body && 'message' in body
          ? body.message
          : undefined;
      throw new CatalogApiError('validation', msg);
    }
    throw new CatalogApiError('serverError');
  }

  if (typeof body === 'object' && body !== null && 'data' in body) {
    return body.data as T;
  }
  return body as T;
}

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
