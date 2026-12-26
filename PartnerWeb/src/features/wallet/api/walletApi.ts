import {
  type PartnerActorHeadersContext,
  requestPartnerApi,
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

  uploadMyAccountProof(
    file: File,
    actor: PartnerActorHeadersContext,
  ): Promise<UploadAccountProofResultDto> {
    const form = new FormData();
    form.append('file', file);
    return requestPartnerApi<UploadAccountProofResultDto>(
      '/api/v1/finance/my-financial-accounts/proofs',
      { method: 'POST', body: form },
      actor,
    );
  },

  resubmitMyFinancialAccount(
    accountId: string,
    payload: ResubmitUserFinancialAccountRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<UserFinancialAccountDto> {
    return requestPartnerApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/resubmit`,
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  updateMyFinancialAccount(
    accountId: string,
    payload: UpdateUserFinancialAccountRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<UserFinancialAccountDto> {
    return requestPartnerApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      actor,
    );
  },

  setMyDefaultFinancialAccount(
    accountId: string,
    payload: SetDefaultUserFinancialAccountRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<UserFinancialAccountDto> {
    return requestPartnerApi<UserFinancialAccountDto>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/set-default`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      actor,
    );
  },

  deactivateMyFinancialAccount(
    accountId: string,
    actor: PartnerActorHeadersContext,
  ): Promise<boolean> {
    return requestPartnerApi<boolean>(
      `/api/v1/finance/my-financial-accounts/${encodeURIComponent(accountId)}/deactivate`,
      { method: 'PATCH' },
      actor,
    );
  },

  listMyTopUps(
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<WalletTopUpRequestDto[]> {
    return requestPartnerApi<WalletTopUpRequestDto[]>(
      '/api/v1/finance/my-topups',
      { method: 'GET', signal },
      actor,
    );
  },

  uploadMyTopUpReceipt(
    file: File,
    actor: PartnerActorHeadersContext,
  ): Promise<UploadTransferReceiptResultDto> {
    const form = new FormData();
    form.append('file', file);
    return requestPartnerApi<UploadTransferReceiptResultDto>(
      '/api/v1/finance/my-topups/receipts',
      { method: 'POST', body: form },
      actor,
    );
  },

  submitMyTopUp(
    payload: SubmitTopUpRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<WalletTopUpRequestDto> {
    return requestPartnerApi<WalletTopUpRequestDto>(
      '/api/v1/finance/my-topups',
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

  getMySecurityDeposit(
    currencyCode: string,
    actor: PartnerActorHeadersContext,
    signal?: AbortSignal,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestPartnerApi<MySecurityDepositSummaryDto>(
      `/api/v1/finance/my-security-deposit?currencyCode=${encodeURIComponent(currencyCode)}`,
      { method: 'GET', signal },
      actor,
    );
  },

  depositSecurityDeposit(
    payload: SelfServiceSecurityDepositRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestPartnerApi<MySecurityDepositSummaryDto>(
      '/api/v1/finance/my-security-deposit/deposit',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },

  refundSecurityDeposit(
    payload: SelfServiceSecurityDepositRequest,
    actor: PartnerActorHeadersContext,
  ): Promise<MySecurityDepositSummaryDto> {
    return requestPartnerApi<MySecurityDepositSummaryDto>(
      '/api/v1/finance/my-security-deposit/refund',
      { method: 'POST', body: JSON.stringify(payload) },
      actor,
    );
  },
};
