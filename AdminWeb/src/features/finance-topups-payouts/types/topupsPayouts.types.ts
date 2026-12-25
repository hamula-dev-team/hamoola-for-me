import type {
  PlatformIdentifierType,
  ProviderCategory,
} from '../../finance-providers/index.ts';

export type TopUpsPayoutsTabKey = 'topups' | 'payouts';

export type PaymentChannelMethod =
  | 'BankTransfer'
  | 'WalletTransfer'
  | 'MerchantPosPayment'
  | 'RemittanceTransfer'
  | 'AutomatedGateway';

export type TopUpStatus =
  | 'PendingPayment'
  | 'PendingFinanceReview'
  | 'ApprovedCredited'
  | 'Rejected'
  | 'Failed'
  | 'Expired';

export type PayoutStatus =
  | 'PendingFinanceReview'
  | 'ApprovedProcessing'
  | 'Disbursed'
  | 'Rejected'
  | 'Failed';

export type QueueSlaState = 'OnTrack' | 'NearBreach' | 'Breached' | 'Closed';

export interface WalletTopUpRequestDto {
  topupRequestId: string;
  requestCode?: string | null;
  walletId: string;
  ownerAccountId: string;
  requestedByActorUserId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  userFinancialAccountId?: string | null;
  userAccountIdentifier?: string | null;
  userIdentifierType?: string | null;
  platformFinancialAccountId: string;
  platformAccountDisplayAr: string;
  platformAccountDisplayEn: string;
  platformAccountIdentifier: string;
  platformIdentifierType?: PlatformIdentifierType | null;
  financialProviderId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;

  topupMethod: PaymentChannelMethod;
  currencyCode: string;
  amount: number;
  externalReferenceNumber?: string | null;
  receiptAttachmentKey?: string | null;
  receiptPreviewUrl?: string | null;
  senderReferenceHint?: string | null;
  userNotes?: string | null;
  topupStatus: TopUpStatus;

  reviewedByFinanceAdminUserId?: string | null;
  reviewedAtUtc?: string | null;
  reviewNotes?: string | null;
  creditLedgerCommitId?: string | null;
  creditedAtUtc?: string | null;

  isSelfOwnedRequest?: boolean;
  requestVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  walletAvailableBalance?: number;
  walletHeldBalance?: number;
}

export interface PayoutRequestDto {
  payoutRequestId: string;
  requestCode?: string | null;
  walletId: string;
  ownerAccountId: string;
  requestedByActorUserId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  userFinancialAccountId: string;
  userBeneficiaryFullName: string;
  userAccountIdentifier: string;
  userIdentifierType: string;
  platformFinancialAccountId?: string | null;
  platformAccountDisplayAr?: string | null;
  platformAccountDisplayEn?: string | null;
  platformAccountIdentifier?: string | null;
  financialProviderId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;

  payoutMethod: PaymentChannelMethod;
  currencyCode: string;
  requestedAmount: number;
  providerFeeAmount: number;
  netDisbursementAmount: number;
  payoutStatus: PayoutStatus;

  holdLedgerCommitId: string;
  settlementLedgerCommitId?: string | null;
  reversalLedgerCommitId?: string | null;
  externalPayoutReference?: string | null;
  payoutReceiptAttachmentKey?: string | null;
  payoutReceiptPreviewUrl?: string | null;

  reviewedByFinanceAdminUserId?: string | null;
  reviewedAtUtc?: string | null;
  reviewNotes?: string | null;
  disbursedAtUtc?: string | null;

  isSelfOwnedRequest?: boolean;
  requestVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  walletAvailableBalance?: number;
  walletHeldBalance?: number;
}

export interface ApproveTopUpChecklistPayload {
  reviewNotes?: string;
  receiptVerifiedInStatement: boolean;
  amountAndCurrencyMatched: boolean;
  referenceMatchedAndUnused: boolean;
}

export interface UploadTransferReceiptResultDto {
  receiptAttachmentKey: string;
  contentType: string;
  sizeBytes: number;
}

export interface TopUpsPayoutsFieldError {
  field: string;
  messageKey: string;
}

export const DEFAULT_TOPUP_SLA_MINUTES = 60;
export const DEFAULT_PAYOUT_SLA_MINUTES = 120;

export function isTopUpActionable(status: TopUpStatus): boolean {
  return status === 'PendingFinanceReview';
}

export function isPayoutActionable(status: PayoutStatus): boolean {
  return status === 'PendingFinanceReview' || status === 'ApprovedProcessing';
}

export function computeQueueSla(
  createdAtUtc: string,
  slaMinutes: number,
  active: boolean,
): { state: QueueSlaState; elapsedMinutes: number } {
  if (!active || slaMinutes <= 0) {
    return { state: 'Closed', elapsedMinutes: 0 };
  }
  const createdMs = new Date(createdAtUtc).getTime();
  if (!Number.isFinite(createdMs)) {
    return { state: 'OnTrack', elapsedMinutes: 0 };
  }
  const elapsedMinutes = Math.max(
    0,
    Math.floor((Date.now() - createdMs) / 60_000),
  );
  if (elapsedMinutes > slaMinutes) {
    return { state: 'Breached', elapsedMinutes };
  }
  if (elapsedMinutes >= Math.floor(slaMinutes * 0.75)) {
    return { state: 'NearBreach', elapsedMinutes };
  }
  return { state: 'OnTrack', elapsedMinutes };
}

export function formatMoneyAmount(
  value: number,
  decimalsMap: Record<string, number>,
  currencyCode: string,
): string {
  const decimals = decimalsMap[currencyCode] ?? (currencyCode === 'YER' ? 0 : 2);
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${currencyCode}`;
}
