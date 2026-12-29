import type { TFunction } from 'i18next';
import type { StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import type { ProviderCategory } from '../../finance-providers/index.ts';

export function resolveCommitTone(
  commitType: LedgerCommitType,
  sourceOperationType: string,
): StatusBadgeTone {
  if (sourceOperationType === 'DevOpeningBalance') return 'neutral';
  switch (commitType) {
    case 'WalletTopUp':
    case 'EscrowRelease':
      return 'success';
    case 'PayoutSettled':
    case 'PayoutHold':
    case 'TreasuryTransfer':
    case 'SecurityDepositLock':
      return 'info';
    case 'PayoutReleasedBack':
    case 'EscrowHold':
    case 'PublishPreHold':
    case 'SecurityDepositSlash':
      return 'warning';
    case 'TreasuryFunding':
    case 'SecurityDepositRelease':
      return 'success';
    case 'EscrowCompensation':
    case 'EscrowDisposition':
    case 'Adjustment':
    case 'PublishPreHoldRelease':
      return 'neutral';
  }
}

export type LedgerSagasTabKey = 'ledger' | 'wallets' | 'sagas' | 'outbox';

export type LedgerViewMode = 'cards' | 'table';

export type LedgerCommitType =
  | 'WalletTopUp'
  | 'PublishPreHold'
  | 'PublishPreHoldRelease'
  | 'EscrowHold'
  | 'EscrowRelease'
  | 'EscrowCompensation'
  | 'EscrowDisposition'
  | 'PayoutHold'
  | 'PayoutSettled'
  | 'PayoutReleasedBack'
  | 'Adjustment'
  | 'TreasuryTransfer'
  | 'TreasuryFunding'
  | 'SecurityDepositLock'
  | 'SecurityDepositRelease'
  | 'SecurityDepositSlash';

export type LedgerAccountDisplayKey =
  | 'WalletAvailable'
  | 'WalletHeld'
  | 'WalletSecurityDeposit'
  | 'PlatformTreasury'
  | 'TopUpClearing'
  | 'PayoutClearing'
  | 'PlatformFeeRevenue'
  | 'PlatformPenaltyRevenue'
  | 'AdjustmentOffset'
  | 'PlatformTreasuryEquity'
  | 'TreasuryTransferFeeExpense'
  | 'SystemOther';

export type SagaStatus =
  | 'Queued'
  | 'Processing'
  | 'RetryScheduled'
  | 'Completed'
  | 'ManualReview';

export type AttemptTrigger =
  | 'Initial'
  | 'AutomaticRetry'
  | 'AdminRetry'
  | 'LeaseRecovery';

export type AttemptOutcome =
  | 'Succeeded'
  | 'RetryableFailure'
  | 'PermanentFailure'
  | 'LeaseExpired'
  | 'ReconciliationRequired';

export type OutboxMessageStatus =
  | 'Pending'
  | 'Publishing'
  | 'RetryScheduled'
  | 'Published'
  | 'DeadLetter';

export type WalletStatus = 'Active' | 'Frozen' | 'Closed';

export interface LedgerEntryDto {
  ledgerEntryId: string;
  lineNumber: number;
  ledgerAccountId: string;
  accountCode: string;
  accountName: string;
  accountType: 'Wallet' | 'System';
  walletId?: string | null;
  balanceBucket: 'Available' | 'Held' | 'SecurityDeposit' | 'NotApplicable';
  entrySide: 'Debit' | 'Credit';
  amount: number;
  currencyCode: string;
  ledgerSequence: number;
  entryMemo?: string | null;
  accountDisplayKey?: LedgerAccountDisplayKey | string | null;
  ownerDisplayName?: string | null;
  ownerRoleLabel?: string | null;
  treasuryAccountDisplayAr?: string | null;
  treasuryAccountDisplayEn?: string | null;
  providerCode?: string | null;
  providerCategory?: ProviderCategory | string | null;
  providerNameAr?: string | null;
  providerNameEn?: string | null;
  providerLogoUrl?: string | null;
}

export interface LedgerCommitDto {
  ledgerCommitId: string;
  commitReference: string;
  sourceOperationType: string;
  sourceOperationId: string;
  sourceOperationCode?: string | null;
  commitType: LedgerCommitType;
  currencyCode: string;
  totalDebitAmount: number;
  totalCreditAmount: number;
  postedSequence: number;
  reversesLedgerCommitId?: string | null;
  reversesCommitReference?: string | null;
  reversedByLedgerCommitId?: string | null;
  reversedByCommitReference?: string | null;
  isReversalDisabled?: boolean;
  isSelfOwnedCommit?: boolean;
  createdByActorUserId: string;
  createdByActorName?: string | null;
  postedAtUtc: string;
  notes?: string | null;
  entries?: LedgerEntryDto[];
  affectedOwnerAccountId?: string | null;
  affectedOwnerDisplayName?: string | null;
  affectedOwnerRoleLabel?: string | null;
  providerCode?: string | null;
  providerCategory?: ProviderCategory | string | null;
  providerNameAr?: string | null;
  providerNameEn?: string | null;
  providerLogoUrl?: string | null;
  treasuryAccountDisplayAr?: string | null;
  treasuryAccountDisplayEn?: string | null;
}

export interface SagaExecutionAttemptDto {
  attemptId: string;
  attemptNumber: number;
  attemptTrigger: AttemptTrigger;
  workerId: string;
  attemptOutcome: AttemptOutcome;
  isTransientFailure: boolean;
  failureCode?: string | null;
  failureMessage?: string | null;
  startedAtUtc: string;
  finishedAtUtc: string;
}

export interface CompensationSagaDto {
  compensationSagaId: string;
  sagaCode?: string | null;
  escrowOperationId?: string | null;
  loadCode?: string | null;
  currencyCode?: string | null;
  escrowAmount?: number | null;
  beneficiaryName?: string | null;
  sagaStatus: SagaStatus;
  attemptCount: number;
  maxAttempts: number;
  nextRetryAtUtc?: string | null;
  lastAttemptAtUtc?: string | null;
  manualReviewAtUtc?: string | null;
  escalationReasonCode?: string | null;
  adminResolutionCode?: 'Retry' | string | null;
  adminResolutionNotes?: string | null;
  reviewedAtUtc?: string | null;
  completedAtUtc?: string | null;
  concurrencyVersion: number;
  createdAtUtc: string;
  attempts?: SagaExecutionAttemptDto[];
}

export interface OutboxMessageDto {
  outboxMessageId: string;
  messageId: string;
  eventType: string;
  destination: string;
  sourceOperationType: string;
  sourceOperationId: string;
  sourceOperationCode?: string | null;
  messageStatus: OutboxMessageStatus;
  attemptCount: number;
  maxAttempts: number;
  nextRetryAtUtc?: string | null;
  lastAttemptAtUtc?: string | null;
  publishedAtUtc?: string | null;
  deadLetteredAtUtc?: string | null;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
  concurrencyVersion: number;
  createdAtUtc: string;
}

export interface WalletCurrencySummaryDto {
  currencyCode: string;
  totalAvailable: number;
  totalHeld: number;
  activeCount: number;
  frozenCount: number;
  closedCount: number;
  totalCount: number;
  totalSecurityDeposit?: number;
  totalSecurityDepositLocked?: number;
  totalSecurityDepositShortfall?: number;
}

export interface WalletListQuery {
  roleGroup?: string;
  currencyCode?: string;
  status?: WalletStatus | '';
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface WalletRecordDto {
  walletId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  currencyCode: string;
  availableBalance: number;
  heldBalance: number;
  securityDepositBalance?: number;
  securityDepositLockedAmount?: number;
  /** @deprecated Legacy mixed shortfall kept temporarily for DTO parity; do not display or rely on in UI. */
  securityDepositShortfallAmount?: number;
  walletStatus: WalletStatus;
  frozenAtUtc?: string | null;
  freezeReason?: string | null;
  closedAtUtc?: string | null;
  closeReason?: string | null;
  hasOpenObligations?: boolean;
  isSelfOwnedWallet?: boolean;
  lastAppliedLedgerSequence: number;
  concurrencyVersion: number;
  balanceUpdatedAtUtc: string;
}

export interface WalletReconciliationResultDto {
  walletId: string;
  isBalanced: boolean;
  projectedAvailable: number;
  ledgerAvailable: number;
  projectedHeld: number;
  ledgerHeld: number;
  availableDelta: number;
  heldDelta: number;
  projectedSecurityDeposit?: number;
  ledgerSecurityDeposit?: number;
  securityDepositDelta?: number;
  checkedAtUtc: string;
}

export interface LedgerSagasFieldError {
  field: string;
  messageKey: string;
}

export function formatMoney(
  amount: number,
  decimalsMap: Record<string, number>,
  currencyCode: string,
): string {
  const decimals = decimalsMap[currencyCode] ?? (currencyCode === 'YER' ? 0 : 2);
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${currencyCode}`;
}

const KNOWN_SOURCE_OPS = new Set([
  'WalletTopUpRequest',
  'WalletTopUp',
  'PayoutRequest',
  'EscrowOperation',
  'WalletAdjustment',
  'TreasuryInternalTransfer',
  'TreasuryCapitalFunding',
  'SecurityDepositCase',
  'SecurityDepositSelfDeposit',
  'SecurityDepositSelfRefund',
  'DevOpeningBalance',
  'LedgerReversal',
  'CompensationSaga',
]);

/** Localizes raw backend SourceOperationType strings so zero English enum names leak in UI. */
export function formatSourceOperationLabel(
  sourceOperationType: string | null | undefined,
  t: TFunction,
): string {
  const trimmed = sourceOperationType?.trim() ?? '';
  const key = KNOWN_SOURCE_OPS.has(trimmed) ? trimmed : 'Other';
  return t(`ledgerSagas:sourceOperations.${key}`);
}

/** Formats friendly operation code fallback (`TOP-XXXXXX`, `PAY-XXXXXX`, etc.) without raw `#guid`. */
export function formatFriendlyOperationCode(
  sourceOperationCode: string | null | undefined,
  sourceOperationType: string,
  sourceOperationId: string,
): string {
  if (sourceOperationCode?.trim()) return sourceOperationCode.trim();
  const hex = sourceOperationId.replace(/-/g, '').slice(0, 6).toUpperCase();
  switch (sourceOperationType) {
    case 'WalletTopUpRequest':
    case 'WalletTopUp':
      return `TOP-${hex}`;
    case 'PayoutRequest':
      return `PAY-${hex}`;
    case 'EscrowOperation':
      return `ESC-${hex}`;
    case 'WalletAdjustment':
      return `ADJ-${hex}`;
    case 'TreasuryInternalTransfer':
      return `TRN-${hex}`;
    case 'TreasuryCapitalFunding':
      return `FND-${hex}`;
    case 'DevOpeningBalance':
      return `OPN-${hex}`;
    default:
      return `OP-${hex}`;
  }
}

/** Resolves clean localized CommitType label, distinguishing opening balance seeds cleanly. */
export function formatCommitMovementLabel(
  commit: Pick<LedgerCommitDto, 'commitType' | 'sourceOperationType'>,
  t: TFunction,
): string {
  if (commit.sourceOperationType === 'DevOpeningBalance') {
    return t('ledgerSagas:commitTypes.OpeningBalance');
  }
  return t(`ledgerSagas:commitTypes.${commit.commitType}`, {
    defaultValue: t('ledgerSagas:commitTypes.Adjustment'),
  });
}

/** Resolves localized double-entry account display title with zero `SYS:` or `WALLET:` code leaks. */
export function formatLedgerEntryTitle(
  entry: LedgerEntryDto,
  fallbackOwnerName: string | null | undefined,
  isArabic: boolean,
  t: TFunction,
): string {
  const owner = entry.ownerDisplayName?.trim() || fallbackOwnerName?.trim();
  const treasuryTitle = isArabic
    ? entry.treasuryAccountDisplayAr?.trim() || entry.providerNameAr?.trim()
    : entry.treasuryAccountDisplayEn?.trim() || entry.providerNameEn?.trim();

  const inferredKey = (() => {
    if (entry.accountDisplayKey) return entry.accountDisplayKey;
    if (entry.accountType === 'Wallet' || entry.walletId) {
      return entry.balanceBucket === 'Held' ? 'WalletHeld' : 'WalletAvailable';
    }
    const upper = entry.accountCode.toUpperCase();
    if (upper.startsWith('SYS:PLAT:')) return 'PlatformTreasury';
    if (upper === 'SYS:TOPUP_CLEARING') return 'TopUpClearing';
    if (upper === 'SYS:PAYOUT_CLEARING') return 'PayoutClearing';
    if (upper === 'SYS:PLATFORM_FEE_REVENUE') return 'PlatformFeeRevenue';
    if (upper === 'SYS:ADJUSTMENT_OFFSET') return 'AdjustmentOffset';
    return 'SystemOther';
  })();

  switch (inferredKey) {
    case 'WalletAvailable':
      return owner
        ? t('ledgerSagas:accountLabels.WalletAvailable', { owner })
        : t('ledgerSagas:accountLabels.WalletAvailableGeneric');
    case 'WalletHeld':
      return owner
        ? t('ledgerSagas:accountLabels.WalletHeld', { owner })
        : t('ledgerSagas:accountLabels.WalletHeldGeneric');
    case 'WalletSecurityDeposit':
      return owner
        ? t('ledgerSagas:accountLabels.WalletSecurityDeposit', { owner })
        : t('ledgerSagas:accountLabels.WalletSecurityDepositGeneric');
    case 'PlatformPenaltyRevenue':
      return t('ledgerSagas:accountLabels.PlatformPenaltyRevenue');
    case 'PlatformTreasury':
      if (
        isArabic &&
        entry.treasuryAccountDisplayAr?.trim()
      ) {
        return entry.treasuryAccountDisplayAr.trim();
      }
      if (
        !isArabic &&
        entry.treasuryAccountDisplayEn?.trim()
      ) {
        return entry.treasuryAccountDisplayEn.trim();
      }
      return treasuryTitle
        ? t('ledgerSagas:accountLabels.PlatformTreasury', {
            provider: treasuryTitle,
          })
        : t('ledgerSagas:accountLabels.PlatformTreasuryGeneric');
    case 'TopUpClearing':
      return t('ledgerSagas:accountLabels.TopUpClearing');
    case 'PayoutClearing':
      return t('ledgerSagas:accountLabels.PayoutClearing');
    case 'PlatformFeeRevenue':
      return t('ledgerSagas:accountLabels.PlatformFeeRevenue');
    case 'AdjustmentOffset':
      return t('ledgerSagas:accountLabels.AdjustmentOffset');
    case 'PlatformTreasuryEquity':
      return t('ledgerSagas:accountLabels.PlatformTreasuryEquity');
    case 'TreasuryTransferFeeExpense':
      return t('ledgerSagas:accountLabels.TreasuryTransferFeeExpense');
    default:
      return t('ledgerSagas:accountLabels.SystemOther');
  }
}

const KNOWN_OUTBOX_EVENTS = new Set([
  'EscrowCompensationRequestedV1',
  'EscrowHoldConfirmedV1',
  'EscrowReleasedV1',
  'WalletTopUpCreditedV1',
  'PayoutDisbursedV1',
]);

export function formatOutboxEventLabel(eventType: string, t: TFunction): string {
  const key = KNOWN_OUTBOX_EVENTS.has(eventType) ? eventType : 'Other';
  return t(`ledgerSagas:outboxEvents.${key}`);
}

const KNOWN_DESTINATIONS = new Set(['Internal', 'Notifications', 'Marketplace']);

export function formatOutboxDestinationLabel(
  destination: string,
  t: TFunction,
): string {
  if (KNOWN_DESTINATIONS.has(destination)) {
    return t(`ledgerSagas:destinations.${destination}`);
  }
  return t('ledgerSagas:destinations.Internal');
}

const KNOWN_ESCALATIONS = new Set([
  'AWARD_PERSISTENCE_CONFLICT',
  'DB_TIMEOUT',
  'LEDGER_LOCK',
  'SAGA_EXECUTION_FAILED',
]);

/** Formats system-generated English commit memos into clean localized audit text while preserving custom human notes. */
export function formatCommitMemo(
  notes: string | null | undefined,
  t: TFunction,
): string {
  const raw = notes?.trim();
  if (!raw) return t('ledgerSagas:drawer.noMemo');
  if (raw === 'Top-up approved') {
    return t('ledgerSagas:drawer.memoTopUpApproved');
  }
  if (raw === 'Funds reserved for payout request') {
    return t('ledgerSagas:drawer.memoPayoutReserved');
  }
  if (raw.startsWith('Disbursed ref ')) {
    const ref = raw.slice('Disbursed ref '.length).trim();
    return t('ledgerSagas:drawer.memoPayoutDisbursedRef', { ref });
  }
  return raw;
}

/** Resolves a clean actor display name without leaking raw `حساب #10000000` fallback IDs when context is known. */
export function formatCommitActorLabel(
  commit: Pick<
    LedgerCommitDto,
    'createdByActorUserId' | 'createdByActorName' | 'affectedOwnerDisplayName' | 'commitType'
  >,
  t: TFunction,
): string {
  const name = commit.createdByActorName?.trim();
  const isFallbackHash = !name || name.startsWith('حساب #') || /^[0-9a-f]{8}$/i.test(name);
  if (!isFallbackHash) return name;

  if (commit.createdByActorUserId.startsWith('10000000-')) {
    return t('common:roles.SuperAdmin');
  }
  if (
    (commit.commitType === 'PayoutHold' || commit.commitType === 'PublishPreHold') &&
    commit.affectedOwnerDisplayName?.trim()
  ) {
    return commit.affectedOwnerDisplayName.trim();
  }
  return t('ledgerSagas:drawer.postedBySystem');
}

export function formatEscalationReasonLabel(
  code: string | null | undefined,
  t: TFunction,
): string {
  const trimmed = code?.trim();
  if (!trimmed) return '—';
  if (KNOWN_ESCALATIONS.has(trimmed)) {
    return t(`ledgerSagas:escalationReasons.${trimmed}`);
  }
  return t('ledgerSagas:escalationReasons.SAGA_EXECUTION_FAILED');
}
