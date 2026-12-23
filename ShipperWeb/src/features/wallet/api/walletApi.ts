import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  CreateUserFinancialAccountRequest,
  FundingOptionsDto,
  LedgerEntryDto,
  SubmitTopUpRequest,
  UserFinancialAccountDto,
  WalletRecordDto,
  WalletTopUpRequestDto,
} from '../types/wallet.types.ts';

export const shipperWalletApi = {
  listMyWallets(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<WalletRecordDto[]> {
    return requestShipperApi<WalletRecordDto[]>(
      '/api/v1/finance/my-wallets',
      { method: 'GET', signal },
      actor,
    );
  },

  listMyWalletLedger(
    currencyCode: string,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<LedgerEntryDto[]> {
    return requestShipperApi<LedgerEntryDto[]>(
      `/api/v1/finance/my-wallets/${encodeURIComponent(currencyCode)}/ledger`,
      { method: 'GET', signal },
      actor,
    );
  },

  getFundingOptions(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<FundingOptionsDto> {
    return requestShipperApi<FundingOptionsDto>(
      '/api/v1/finance/funding-options',
      { method: 'GET', signal },
      actor,
    );
  },

  listMyFinancialAccounts(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<UserFinancialAccountDto[]> {
    return requestShipperApi<UserFinancialAccountDto[]>(
      '/api/v1/finance/my-financial-accounts',
      { method: 'GET', signal },
      actor,
    );
  },

  createMyFinancialAccount(
    payload: CreateUserFinancialAccountRequest,
    actor: RequestActorContext,
  ): Promise<UserFinancialAccountDto> {
    return requestShipperApi<UserFinancialAccountDto>(
      '/api/v1/finance/my-financial-accounts',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  listMyTopUps(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<WalletTopUpRequestDto[]> {
    return requestShipperApi<WalletTopUpRequestDto[]>(
      '/api/v1/finance/my-topups',
      { method: 'GET', signal },
      actor,
    );
  },

  submitMyTopUp(
    payload: SubmitTopUpRequest,
    actor: RequestActorContext,
  ): Promise<WalletTopUpRequestDto> {
    return requestShipperApi<WalletTopUpRequestDto>(
      '/api/v1/finance/my-topups',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },
};
