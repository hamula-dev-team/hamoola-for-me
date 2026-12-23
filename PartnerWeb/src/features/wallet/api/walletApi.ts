import {
  type PartnerActorHeadersContext,
  requestPartnerApi,
} from '../../../shared/api/httpClient.ts';
import type {
  CreateUserFinancialAccountRequest,
  FundingOptionsDto,
  LedgerEntryDto,
  PayoutRequestDto,
  SubmitPayoutRequest,
  UserFinancialAccountDto,
  WalletRecordDto,
} from '../types/wallet.types.ts';

export const partnerWalletApi = {
  listMyWallets(
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<WalletRecordDto[]> {
    return requestPartnerApi<WalletRecordDto[]>(
      '/api/v1/finance/my-wallets',
      { method: 'GET', signal },
      actor,
    );
  },

  listMyWalletLedger(
    currencyCode: string,
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<LedgerEntryDto[]> {
    return requestPartnerApi<LedgerEntryDto[]>(
      `/api/v1/finance/my-wallets/${encodeURIComponent(currencyCode)}/ledger`,
      { method: 'GET', signal },
      actor,
    );
  },

  getFundingOptions(
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<FundingOptionsDto> {
    return requestPartnerApi<FundingOptionsDto>(
      '/api/v1/finance/funding-options',
      { method: 'GET', signal },
      actor,
    );
  },

  listMyFinancialAccounts(
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<UserFinancialAccountDto[]> {
    return requestPartnerApi<UserFinancialAccountDto[]>(
      '/api/v1/finance/my-financial-accounts',
      { method: 'GET', signal },
      actor,
    );
  },

  createMyFinancialAccount(
    payload: CreateUserFinancialAccountRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<UserFinancialAccountDto> {
    return requestPartnerApi<UserFinancialAccountDto>(
      '/api/v1/finance/my-financial-accounts',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  listMyPayouts(
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<PayoutRequestDto[]> {
    return requestPartnerApi<PayoutRequestDto[]>(
      '/api/v1/finance/my-payouts',
      { method: 'GET', signal },
      actor,
    );
  },

  submitMyPayout(
    payload: SubmitPayoutRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<PayoutRequestDto> {
    return requestPartnerApi<PayoutRequestDto>(
      '/api/v1/finance/my-payouts',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },
};
