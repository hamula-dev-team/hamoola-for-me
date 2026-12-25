import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  ApproveTopUpChecklistPayload,
  PayoutRequestDto,
  UploadTransferReceiptResultDto,
  WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

const requestFinanceQueueJson = createApiClient('/api/v1/admin/finance');

export const topupsPayoutsApi = {
  listTopUps(signal?: AbortSignal): Promise<WalletTopUpRequestDto[]> {
    return requestFinanceQueueJson<WalletTopUpRequestDto[]>('/topups', { signal });
  },

  approveTopUp(
    topupRequestId: string,
    payload: { requestVersion: number } & ApproveTopUpChecklistPayload,
  ): Promise<WalletTopUpRequestDto> {
    return requestFinanceQueueJson<WalletTopUpRequestDto>(
      `/topups/${encodeURIComponent(topupRequestId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({
          requestVersion: payload.requestVersion,
          reviewNotes: payload.reviewNotes?.trim() || null,
          receiptVerifiedInStatement: payload.receiptVerifiedInStatement,
          amountAndCurrencyMatched: payload.amountAndCurrencyMatched,
          referenceMatchedAndUnused: payload.referenceMatchedAndUnused,
        }),
      },
    );
  },

  uploadPayoutVoucher(file: File): Promise<UploadTransferReceiptResultDto> {
    const form = new FormData();
    form.append('file', file);
    return requestFinanceQueueJson<UploadTransferReceiptResultDto>(
      '/payouts/receipts',
      {
        method: 'POST',
        body: form,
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
