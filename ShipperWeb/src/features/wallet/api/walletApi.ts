import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  CreateUserFinancialAccountRequest,
  FundingOptionsDto,
  LedgerEntryDto,
  MySecurityDepositSummaryDto,
  PayoutRequestDto,
  ResubmitUserFinancialAccountRequest,
  SelfServiceSecurityDepositRequest,
  SetDefaultUserFinancialAccountRequest,
  SubmitPayoutRequest,
  SubmitTopUpRequest,
  UpdateUserFinancialAccountRequest,
  UploadAccountProofResultDto,
  UploadTransferReceiptResultDto,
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

  uploadMyAccountProof(
    file: File,
    actor: RequestActorContext,
  ): Promise<UploadAccountProofResultDto> {
    const form = new FormData();
    form.append('file', file);
    return requestShipperApi<UploadAccountProofResultDto>(
      '/api/v1/finance/my-financial-accounts/proofs',
      { method: 'POST', body: form },
      actor,
    );
  },

  resubmitMyFinancialAccount(
    accountId: string,
    payload: ResubmitUserFinancialAccountRequest,
    actor: RequestActorContext,
  ): Promise<UserFinancialAccountDto> {
    return requestShipperApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/resubmit`,
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  updateMyFinancialAccount(
    accountId: string,
    payload: UpdateUserFinancialAccountRequest,
    actor: RequestActorContext,
  ): Promise<UserFinancialAccountDto> {
    return requestShipperApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      actor,
    );
  },

  setMyDefaultFinancialAccount(
    accountId: string,
    payload: SetDefaultUserFinancialAccountRequest,
    actor: RequestActorContext,
  ): Promise<UserFinancialAccountDto> {
    return requestShipperApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/set-default`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      actor,
    );
  },

  deactivateMyFinancialAccount(
    accountId: string,
    actor: RequestActorContext,
  ): Promise<boolean> {
    return requestShipperApi<boolean>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/deactivate`,
      { method: 'PATCH' },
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

  uploadMyTopUpReceipt(
    file: File,
    actor: RequestActorContext,
  ): Promise<UploadTransferReceiptResultDto> {
    const form = new FormData();
    form.append('file', file);
    return requestShipperApi<UploadTransferReceiptResultDto>(
      '/api/v1/finance/my-topups/receipts',
      { method: 'POST', body: form },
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

  listMyPayouts(
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<PayoutRequestDto[]> {
    return requestShipperApi<PayoutRequestDto[]>(
      '/api/v1/finance/my-payouts',
      { method: 'GET', signal },
      actor,
    );
  },

  submitMyPayout(
    payload: SubmitPayoutRequest,
    actor: RequestActorContext,
  ): Promise<PayoutRequestDto> {
    return requestShipperApi<PayoutRequestDto>(
      '/api/v1/finance/my-payouts',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  getMySecurityDeposit(
    currencyCode: string,
    actor: RequestActorContext,
    signal?: AbortSignal,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestShipperApi<MySecurityDepositSummaryDto>(
      `/api/v1/finance/my-security-deposit?currencyCode=${encodeURIComponent(currencyCode)}`,
      { method: 'GET', signal },
      actor,
    );
  },

  depositSecurityDeposit(
    payload: SelfServiceSecurityDepositRequest,
    actor: RequestActorContext,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestShipperApi<MySecurityDepositSummaryDto>(
      '/api/v1/finance/my-security-deposit/deposit',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  refundSecurityDeposit(
    payload: SelfServiceSecurityDepositRequest,
    actor: RequestActorContext,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestShipperApi<MySecurityDepositSummaryDto>(
      '/api/v1/finance/my-security-deposit/refund',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },
};
