export type LedgerSagasTabKey = 'ledger' | 'sagas' | 'outbox' | 'wallets';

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
  | 'Adjustment';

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
  balanceBucket: 'Available' | 'Held' | 'NotApplicable';
  entrySide: 'Debit' | 'Credit';
  amount: number;
  currencyCode: string;
  ledgerSequence: number;
  entryMemo?: string | null;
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
  adminResolutionCode?: 'Retry' | null;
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

export interface WalletRecordDto {
  walletId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  currencyCode: string;
  availableBalance: number;
  heldBalance: number;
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
