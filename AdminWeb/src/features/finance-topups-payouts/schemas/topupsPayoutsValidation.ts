import type { TopUpsPayoutsFieldError } from '../types/topupsPayouts.types.ts';

function isValidOptionalUrlOrKey(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return !/\s/.test(trimmed) && trimmed.length >= 4;
}

/** Sequential Rule 09 validation before rejecting a top-up request. */
export function validateTopUpRejectForm(
  reviewNotes: string,
): TopUpsPayoutsFieldError | null {
  const trimmed = reviewNotes.trim();
  if (!trimmed) {
    return { field: 'reviewNotes', messageKey: 'validation.rejectReasonRequired' };
  }
  if (trimmed.length < 5) {
    return { field: 'reviewNotes', messageKey: 'validation.reasonMinLength' };
  }
  return null;
}

/** Sequential Rule 09 validation before holding a payout request (`ApprovedProcessing`). */
export function validatePayoutHoldForm(
  platformFinancialAccountId: string,
): TopUpsPayoutsFieldError | null {
  if (!platformFinancialAccountId.trim()) {
    return {
      field: 'platformFinancialAccountId',
      messageKey: 'validation.platformAccountRequired',
    };
  }
  return null;
}

/** Sequential Rule 09 validation before marking a payout request as `Disbursed`. */
export function validatePayoutDisburseForm(input: {
  platformFinancialAccountId: string;
  externalPayoutReference: string;
  payoutReceiptAttachmentKey: string;
}): TopUpsPayoutsFieldError | null {
  if (!input.platformFinancialAccountId.trim()) {
    return {
      field: 'platformFinancialAccountId',
      messageKey: 'validation.platformAccountRequired',
    };
  }
  const ref = input.externalPayoutReference.trim();
  if (!ref) {
    return {
      field: 'externalPayoutReference',
      messageKey: 'validation.externalReferenceRequired',
    };
  }
  if (ref.length < 3) {
    return {
      field: 'externalPayoutReference',
      messageKey: 'validation.externalReferenceMinLength',
    };
  }
  if (!isValidOptionalUrlOrKey(input.payoutReceiptAttachmentKey)) {
    return {
      field: 'payoutReceiptAttachmentKey',
      messageKey: 'validation.receiptAttachmentInvalid',
    };
  }
  return null;
}

/** Sequential Rule 09 validation before rejecting or failing a payout request. */
export function validatePayoutRejectOrFailForm(
  reviewNotes: string,
): TopUpsPayoutsFieldError | null {
  const trimmed = reviewNotes.trim();
  if (!trimmed) {
    return { field: 'reviewNotes', messageKey: 'validation.rejectReasonRequired' };
  }
  if (trimmed.length < 5) {
    return { field: 'reviewNotes', messageKey: 'validation.reasonMinLength' };
  }
  return null;
}
