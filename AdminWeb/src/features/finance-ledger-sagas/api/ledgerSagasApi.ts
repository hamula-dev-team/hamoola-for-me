import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  CompensationSagaDto,
  LedgerCommitDto,
  OutboxMessageDto,
  WalletReconciliationResultDto,
  WalletRecordDto,
} from '../types/ledgerSagas.types.ts';

const requestLedgerJson = createApiClient('/api/v1/admin/finance');

interface BackendSagaSummaryDto {
  compensationSagaId: string;
  sagaStatus: CompensationSagaDto['sagaStatus'];
  attemptCount: number;
  maxAttempts: number;
  nextRetryAtUtc?: string | null;
  lastAttemptAtUtc?: string | null;
  completedAtUtc?: string | null;
  manualReviewAtUtc?: string | null;
  escalationReasonCode?: string | null;
  adminResolutionCode?: 'Retry' | null;
  adminResolutionNotes?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

interface BackendOutboxSummaryDto {
  outboxMessageId: string;
  messageId: string;
  eventType: string;
  destination: string;
  sourceOperationType: string;
  sourceOperationId: string;
  messageStatus: OutboxMessageDto['messageStatus'];
  attemptCount: number;
  maxAttempts: number;
  publishedAtUtc?: string | null;
  deadLetteredAtUtc?: string | null;
  lastErrorCode?: string | null;
  createdAtUtc: string;
}

export interface EscrowOperationSummaryDto {
  escrowOperationId: string;
  loadId: string;
  publishingCycleId: string;
  loadAwardId?: string | null;
  ownerAccountId: string;
  operationStage: string;
  freightAmount: number;
  ownerFeeAmount: number;
  providerCommissionAmount: number;
  totalHoldAmount: number;
  currencyCode: string;
  holdLedgerCommitId?: string | null;
  settledLedgerCommitId?: string | null;
  compensationSagaId?: string | null;
  dispositionOperationId?: string | null;
  lastFailureCode?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

function mapSagaSummary(raw: BackendSagaSummaryDto): CompensationSagaDto {
  return {
    compensationSagaId: raw.compensationSagaId,
    sagaCode: `SAGA-${raw.compensationSagaId.slice(0, 8).toUpperCase()}`,
    sagaStatus: raw.sagaStatus,
    attemptCount: raw.attemptCount,
    maxAttempts: raw.maxAttempts,
    nextRetryAtUtc: raw.nextRetryAtUtc ?? null,
    lastAttemptAtUtc: raw.lastAttemptAtUtc ?? null,
    manualReviewAtUtc: raw.manualReviewAtUtc ?? null,
    escalationReasonCode: raw.escalationReasonCode ?? null,
    adminResolutionCode: raw.adminResolutionCode ?? null,
    adminResolutionNotes: raw.adminResolutionNotes ?? null,
    completedAtUtc: raw.completedAtUtc ?? null,
    concurrencyVersion: 1,
    createdAtUtc: raw.createdAtUtc,
  };
}

function mapOutboxSummary(raw: BackendOutboxSummaryDto): OutboxMessageDto {
  return {
    outboxMessageId: raw.outboxMessageId,
    messageId: raw.messageId,
    eventType: raw.eventType,
    destination: raw.destination,
    sourceOperationType: raw.sourceOperationType,
    sourceOperationId: raw.sourceOperationId,
    messageStatus: raw.messageStatus,
    attemptCount: raw.attemptCount,
    maxAttempts: raw.maxAttempts,
    publishedAtUtc: raw.publishedAtUtc ?? null,
    deadLetteredAtUtc: raw.deadLetteredAtUtc ?? null,
    lastErrorCode: raw.lastErrorCode ?? null,
    concurrencyVersion: 1,
    createdAtUtc: raw.createdAtUtc,
  };
}

export const ledgerSagasApi = {
  listLedgerCommits(signal?: AbortSignal): Promise<LedgerCommitDto[]> {
    return requestLedgerJson<LedgerCommitDto[]>('/ledger-commits', { signal });
  },

  getLedgerCommitDetails(ledgerCommitId: string, signal?: AbortSignal): Promise<LedgerCommitDto> {
    return requestLedgerJson<LedgerCommitDto>(
      `/ledger-commits/${encodeURIComponent(ledgerCommitId)}`,
      { signal },
    );
  },

  reverseLedgerCommit(
    ledgerCommitId: string,
    payload: { reason: string },
  ): Promise<LedgerCommitDto> {
    return requestLedgerJson<LedgerCommitDto>(
      `/ledger-commits/${encodeURIComponent(ledgerCommitId)}/reverse`,
      {
        method: 'POST',
        body: JSON.stringify({ reason: payload.reason.trim() }),
      },
    );
  },

  listEscrowOperations(signal?: AbortSignal): Promise<EscrowOperationSummaryDto[]> {
    return requestLedgerJson<EscrowOperationSummaryDto[]>('/escrows?page=1&pageSize=50', { signal });
  },

  async listCompensationSagas(signal?: AbortSignal): Promise<CompensationSagaDto[]> {
    const items = await requestLedgerJson<BackendSagaSummaryDto[]>('/sagas?page=1&pageSize=50', { signal });
    return Array.isArray(items) ? items.map(mapSagaSummary) : [];
  },

  async getCompensationSagaDetails(
    compensationSagaId: string,
  ): Promise<CompensationSagaDto> {
    const all = await ledgerSagasApi.listCompensationSagas();
    const match = all.find((x) => x.compensationSagaId === compensationSagaId);
    if (!match) {
      throw new Error('Saga not found');
    }
    return match;
  },

  async retryCompensationSaga(
    compensationSagaId: string,
    payload: {
      concurrencyVersion: number;
      additionalAttempts: number;
      notes: string;
    },
  ): Promise<CompensationSagaDto> {
    const res = await requestLedgerJson<BackendSagaSummaryDto>(
      `/sagas/${encodeURIComponent(compensationSagaId)}/retry`,
      {
        method: 'POST',
        body: JSON.stringify({
          notes: payload.notes.trim(),
        }),
      },
    );
    return mapSagaSummary(res);
  },

  async listOutboxMessages(): Promise<OutboxMessageDto[]> {
    const items = await requestLedgerJson<BackendOutboxSummaryDto[]>('/outbox?page=1&pageSize=50');
    return Array.isArray(items) ? items.map(mapOutboxSummary) : [];
  },

  async requeueOutboxMessage(
    outboxMessageId: string,
    _payload: {
      concurrencyVersion: number;
      additionalAttempts: number;
      reason: string;
    },
  ): Promise<OutboxMessageDto> {
    const res = await requestLedgerJson<BackendOutboxSummaryDto>(
      `/outbox/${encodeURIComponent(outboxMessageId)}/requeue`,
      {
        method: 'POST',
      },
    );
    return mapOutboxSummary(res);
  },

  listWallets(): Promise<WalletRecordDto[]> {
    return requestLedgerJson<WalletRecordDto[]>('/wallets');
  },

  reconcileWallet(walletId: string): Promise<WalletReconciliationResultDto> {
    return requestLedgerJson<WalletReconciliationResultDto>(
      `/wallets/${encodeURIComponent(walletId)}/reconcile`,
      { method: 'POST' },
    );
  },

  freezeWallet(
    walletId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<WalletRecordDto> {
    return requestLedgerJson<WalletRecordDto>(
      `/wallets/${encodeURIComponent(walletId)}/freeze`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          reason: payload.reason.trim(),
        }),
      },
    );
  },

  unfreezeWallet(
    walletId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<WalletRecordDto> {
    return requestLedgerJson<WalletRecordDto>(
      `/wallets/${encodeURIComponent(walletId)}/unfreeze`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          reason: payload.reason.trim(),
        }),
      },
    );
  },

  closeWallet(
    walletId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<WalletRecordDto> {
    return requestLedgerJson<WalletRecordDto>(
      `/wallets/${encodeURIComponent(walletId)}/close`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          reason: payload.reason.trim(),
        }),
      },
    );
  },

  postWalletAdjustment(
    walletId: string,
    payload: {
      concurrencyVersion: number;
      direction: 'Credit' | 'Debit';
      amount: number;
      reason: string;
    },
  ): Promise<WalletRecordDto> {
    return requestLedgerJson<WalletRecordDto>(
      `/wallets/${encodeURIComponent(walletId)}/adjustment`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          direction: payload.direction,
          amount: payload.amount,
          reason: payload.reason.trim(),
        }),
      },
    );
  },
};
