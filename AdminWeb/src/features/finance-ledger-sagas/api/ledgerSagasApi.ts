import {
  createApiClient,
  requestApiEnvelope,
  type PaginationMeta,
} from '../../../shared/api/httpClient.ts';
import type {
  CompensationSagaDto,
  LedgerCommitDto,
  OutboxMessageDto,
  SagaExecutionAttemptDto,
  WalletCurrencySummaryDto,
  WalletListQuery,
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
  adminResolutionCode?: string | null;
  adminResolutionNotes?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  concurrencyVersion?: number;
  escrowOperationId?: string | null;
  loadCode?: string | null;
  currencyCode?: string | null;
  escrowAmount?: number | null;
  beneficiaryName?: string | null;
  attempts?: SagaExecutionAttemptDto[] | null;
}

interface BackendOutboxSummaryDto {
  outboxMessageId: string;
  messageId: string;
  eventType: string;
  destination: string;
  sourceOperationType: string;
  sourceOperationId: string;
  sourceOperationCode?: string | null;
  messageStatus: OutboxMessageDto['messageStatus'];
  attemptCount: number;
  maxAttempts: number;
  nextRetryAtUtc?: string | null;
  lastAttemptAtUtc?: string | null;
  publishedAtUtc?: string | null;
  deadLetteredAtUtc?: string | null;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
  concurrencyVersion?: number;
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
    sagaCode: `SAGA-${raw.compensationSagaId.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
    escrowOperationId: raw.escrowOperationId ?? null,
    loadCode: raw.loadCode ?? null,
    currencyCode: raw.currencyCode ?? null,
    escrowAmount: raw.escrowAmount ?? null,
    beneficiaryName: raw.beneficiaryName ?? null,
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
    concurrencyVersion: raw.concurrencyVersion ?? 1,
    createdAtUtc: raw.createdAtUtc,
    attempts: raw.attempts ?? undefined,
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
    sourceOperationCode: raw.sourceOperationCode ?? null,
    messageStatus: raw.messageStatus,
    attemptCount: raw.attemptCount,
    maxAttempts: raw.maxAttempts,
    nextRetryAtUtc: raw.nextRetryAtUtc ?? null,
    lastAttemptAtUtc: raw.lastAttemptAtUtc ?? null,
    publishedAtUtc: raw.publishedAtUtc ?? null,
    deadLetteredAtUtc: raw.deadLetteredAtUtc ?? null,
    lastErrorCode: raw.lastErrorCode ?? null,
    lastErrorMessage: raw.lastErrorMessage ?? null,
    concurrencyVersion: raw.concurrencyVersion ?? 1,
    createdAtUtc: raw.createdAtUtc,
  };
}

export const ledgerSagasApi = {
  listLedgerCommits(signal?: AbortSignal): Promise<LedgerCommitDto[]> {
    return requestLedgerJson<LedgerCommitDto[]>('/ledger-commits', { signal });
  },

  getLedgerCommitDetails(
    ledgerCommitId: string,
    signal?: AbortSignal,
  ): Promise<LedgerCommitDto> {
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

  listEscrowOperations(
    signal?: AbortSignal,
  ): Promise<EscrowOperationSummaryDto[]> {
    return requestLedgerJson<EscrowOperationSummaryDto[]>(
      '/escrows?page=1&pageSize=50',
      { signal },
    );
  },

  async listCompensationSagas(
    signal?: AbortSignal,
  ): Promise<CompensationSagaDto[]> {
    const items = await requestLedgerJson<BackendSagaSummaryDto[]>(
      '/sagas?page=1&pageSize=50',
      { signal },
    );
    return Array.isArray(items) ? items.map(mapSagaSummary) : [];
  },

  async getCompensationSagaDetails(
    compensationSagaId: string,
    signal?: AbortSignal,
  ): Promise<CompensationSagaDto> {
    const res = await requestLedgerJson<BackendSagaSummaryDto>(
      `/sagas/${encodeURIComponent(compensationSagaId)}`,
      { signal },
    );
    return mapSagaSummary(res);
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
          additionalAttempts: payload.additionalAttempts,
          concurrencyVersion: payload.concurrencyVersion,
        }),
      },
    );
    return mapSagaSummary(res);
  },

  async listOutboxMessages(signal?: AbortSignal): Promise<OutboxMessageDto[]> {
    const items = await requestLedgerJson<BackendOutboxSummaryDto[]>(
      '/outbox?page=1&pageSize=50',
      { signal },
    );
    return Array.isArray(items) ? items.map(mapOutboxSummary) : [];
  },

  async requeueOutboxMessage(
    outboxMessageId: string,
    payload: {
      concurrencyVersion: number;
      additionalAttempts: number;
      reason: string;
    },
  ): Promise<OutboxMessageDto> {
    const res = await requestLedgerJson<BackendOutboxSummaryDto>(
      `/outbox/${encodeURIComponent(outboxMessageId)}/requeue`,
      {
        method: 'POST',
        body: JSON.stringify({
          additionalAttempts: payload.additionalAttempts,
          reason: payload.reason.trim(),
          concurrencyVersion: payload.concurrencyVersion,
        }),
      },
    );
    return mapOutboxSummary(res);
  },

  listWallets(signal?: AbortSignal): Promise<WalletRecordDto[]> {
    return requestLedgerJson<WalletRecordDto[]>('/wallets', { signal });
  },

  listWalletsPaged(
    query: WalletListQuery,
    signal?: AbortSignal,
  ): Promise<{ data: WalletRecordDto[]; meta: PaginationMeta | null }> {
    const params = new URLSearchParams();
    if (query.roleGroup && query.roleGroup !== 'ALL') {
      params.set('roleGroup', query.roleGroup);
    }
    if (query.currencyCode && query.currencyCode !== 'ALL') {
      params.set('currencyCode', query.currencyCode);
    }
    if (query.status) {
      params.set('status', query.status);
    }
    if (query.search?.trim()) {
      params.set('search', query.search.trim());
    }
    params.set('page', String(query.page ?? 1));
    params.set('pageSize', String(query.pageSize ?? 24));
    return requestApiEnvelope<WalletRecordDto[]>(
      `/api/v1/admin/finance/wallets?${params.toString()}`,
      { signal },
    );
  },

  getWalletsSummary(signal?: AbortSignal): Promise<WalletCurrencySummaryDto[]> {
    return requestLedgerJson<WalletCurrencySummaryDto[]>('/wallets/summary', {
      signal,
    });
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
