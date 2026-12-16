import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  CompensationSagaDto,
  LedgerCommitDto,
  OutboxMessageDto,
  WalletReconciliationResultDto,
  WalletRecordDto,
} from '../types/ledgerSagas.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/finance';

async function requestLedgerJson<T>(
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
