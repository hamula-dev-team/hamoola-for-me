import type { LedgerSagasFieldError } from '../types/ledgerSagas.types.ts';

/** Rule 09 sequential validation for Saga manual retry or Outbox dead-letter requeue. */
export function validateRetryOrRequeueForm(input: {
  additionalAttempts: string;
  reason: string;
}): LedgerSagasFieldError | null {
  const attemptsNum = Number(input.additionalAttempts);
  if (
    !input.additionalAttempts.trim() ||
    !Number.isInteger(attemptsNum) ||
    attemptsNum < 1 ||
    attemptsNum > 10
  ) {
    return {
      field: 'additionalAttempts',
      messageKey: 'validation.attemptsRange',
    };
  }
  const reason = input.reason.trim();
  if (!reason) {
    return { field: 'reason', messageKey: 'validation.reasonRequired' };
  }
  if (reason.length < 5) {
    return { field: 'reason', messageKey: 'validation.reasonMin5' };
  }
  return null;
}

/** Rule 09 sequential validation for Wallet Freeze / Unfreeze / Close actions. */
export function validateWalletStatusReasonForm(
  reason: string,
): LedgerSagasFieldError | null {
  const trimmed = reason.trim();
  if (!trimmed) {
    return { field: 'reason', messageKey: 'validation.reasonRequired' };
  }
  if (trimmed.length < 5) {
    return { field: 'reason', messageKey: 'validation.reasonMin5' };
  }
  return null;
}

/** Rule 09 sequential validation for Sovereign SuperAdmin Ledger Reversal. */
export function validateReverseCommitForm(
  reason: string,
): LedgerSagasFieldError | null {
  const trimmed = reason.trim();
  if (!trimmed) {
    return { field: 'reason', messageKey: 'validation.reasonRequired' };
  }
  if (trimmed.length < 10) {
    return { field: 'reason', messageKey: 'validation.sovereignReasonMin10' };
  }
  return null;
}

/** Rule 09 sequential validation for Sovereign SuperAdmin Wallet Adjustment Commit. */
export function validateWalletAdjustmentForm(input: {
  amount: string;
  reason: string;
}): LedgerSagasFieldError | null {
  const num = Number(input.amount);
  if (!input.amount.trim() || !Number.isFinite(num) || num <= 0) {
    return { field: 'amount', messageKey: 'validation.amountPositive' };
  }
  const reason = input.reason.trim();
  if (!reason) {
    return { field: 'reason', messageKey: 'validation.reasonRequired' };
  }
  if (reason.length < 10) {
    return { field: 'reason', messageKey: 'validation.sovereignReasonMin10' };
  }
  return null;
}
