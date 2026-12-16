import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  PayoutRequestDto,
  WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/finance';

async function requestFinanceQueueJson<T>(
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

  if (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    body.data !== undefined
  ) {
    return body.data;
  }
  return body as T;
}

export const topupsPayoutsApi = {
  listTopUps(): Promise<WalletTopUpRequestDto[]> {
    return requestFinanceQueueJson<WalletTopUpRequestDto[]>('/topups');
  },

  approveTopUp(
    topupRequestId: string,
    payload: { requestVersion: number; reviewNotes?: string },
  ): Promise<WalletTopUpRequestDto> {
    return requestFinanceQueueJson<WalletTopUpRequestDto>(
      `/topups/${encodeURIComponent(topupRequestId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          reviewNotes: payload.reviewNotes?.trim() || null,
        }),
      },
    );
  },

  rejectTopUp(
    topupRequestId: string,
    payload: { requestVersion: number; reviewNotes: string },
  ): Promise<WalletTopUpRequestDto> {
    return requestFinanceQueueJson<WalletTopUpRequestDto>(
      `/topups/${encodeURIComponent(topupRequestId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          reviewNotes: payload.reviewNotes.trim(),
        }),
      },
    );
  },

  listPayouts(): Promise<PayoutRequestDto[]> {
    return requestFinanceQueueJson<PayoutRequestDto[]>('/payouts');
  },

  holdPayoutForProcessing(
    payoutRequestId: string,
    payload: {
      requestVersion: number;
      platformFinancialAccountId: string;
      reviewNotes?: string;
    },
  ): Promise<PayoutRequestDto> {
    return requestFinanceQueueJson<PayoutRequestDto>(
      `/payouts/${encodeURIComponent(payoutRequestId)}/hold-for-processing`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          platformFinancialAccountId: payload.platformFinancialAccountId,
          reviewNotes: payload.reviewNotes?.trim() || null,
        }),
      },
    );
  },

  disbursePayout(
    payoutRequestId: string,
    payload: {
      requestVersion: number;
      platformFinancialAccountId: string;
      externalPayoutReference: string;
      payoutReceiptAttachmentKey?: string;
      reviewNotes?: string;
    },
  ): Promise<PayoutRequestDto> {
    return requestFinanceQueueJson<PayoutRequestDto>(
      `/payouts/${encodeURIComponent(payoutRequestId)}/disburse`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          platformFinancialAccountId: payload.platformFinancialAccountId,
          externalPayoutReference: payload.externalPayoutReference.trim(),
          payoutReceiptAttachmentKey:
            payload.payoutReceiptAttachmentKey?.trim() || null,
          reviewNotes: payload.reviewNotes?.trim() || null,
        }),
      },
    );
  },

  rejectPayout(
    payoutRequestId: string,
    payload: { requestVersion: number; reviewNotes: string },
  ): Promise<PayoutRequestDto> {
    return requestFinanceQueueJson<PayoutRequestDto>(
      `/payouts/${encodeURIComponent(payoutRequestId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          reviewNotes: payload.reviewNotes.trim(),
        }),
      },
    );
  },

  failPayout(
    payoutRequestId: string,
    payload: { requestVersion: number; reviewNotes: string },
  ): Promise<PayoutRequestDto> {
    return requestFinanceQueueJson<PayoutRequestDto>(
      `/payouts/${encodeURIComponent(payoutRequestId)}/fail`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          reviewNotes: payload.reviewNotes.trim(),
        }),
      },
    );
  },
};
