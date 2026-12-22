import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  CompensationSagaDto,
  LedgerCommitDto,
  OutboxMessageDto,
  WalletReconciliationResultDto,
  WalletRecordDto,
} from '../types/ledgerSagas.types.ts';

const requestLedgerJson = createApiClient('/api/v1/admin/finance');

export const ledgerSagasApi = {
  listLedgerCommits(): Promise<LedgerCommitDto[]> {
    return requestLedgerJson<LedgerCommitDto[]>('/ledger-commits');
  },

  getLedgerCommitDetails(ledgerCommitId: string): Promise<LedgerCommitDto> {
    return requestLedgerJson<LedgerCommitDto>(
      `/ledger-commits/${encodeURIComponent(ledgerCommitId)}`,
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

  listCompensationSagas(): Promise<CompensationSagaDto[]> {
    return requestLedgerJson<CompensationSagaDto[]>('/compensation-sagas');
  },

  getCompensationSagaDetails(
    compensationSagaId: string,
  ): Promise<CompensationSagaDto> {
    return requestLedgerJson<CompensationSagaDto>(
      `/compensation-sagas/${encodeURIComponent(compensationSagaId)}`,
    );
  },

  retryCompensationSaga(
    compensationSagaId: string,
    payload: {
      concurrencyVersion: number;
      additionalAttempts: number;
      notes: string;
    },
  ): Promise<CompensationSagaDto> {
    return requestLedgerJson<CompensationSagaDto>(
      `/compensation-sagas/${encodeURIComponent(compensationSagaId)}/retry`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          additionalAttempts: payload.additionalAttempts,
          notes: payload.notes.trim(),
        }),
      },
    );
  },

  listOutboxMessages(): Promise<OutboxMessageDto[]> {
    return requestLedgerJson<OutboxMessageDto[]>('/outbox-messages');
  },

  requeueOutboxMessage(
    outboxMessageId: string,
    payload: {
      concurrencyVersion: number;
      additionalAttempts: number;
      reason: string;
    },
  ): Promise<OutboxMessageDto> {
    return requestLedgerJson<OutboxMessageDto>(
      `/outbox-messages/${encodeURIComponent(outboxMessageId)}/requeue`,
      {
        method: 'POST',
        body: JSON.stringify({
          concurrencyVersion: payload.concurrencyVersion,
          additionalAttempts: payload.additionalAttempts,
          reason: payload.reason.trim(),
        }),
      },
    );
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
