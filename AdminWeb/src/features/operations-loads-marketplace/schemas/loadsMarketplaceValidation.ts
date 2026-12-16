import type {
  DisputeOutcomeType,
  MarketplaceFieldError,
  PostReversalLoadOutcome,
  ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

/** Validates an administrative reason input (holds, cycle close, quarantine, triage, bid disqualification). */
export function validateAdminReason(
  field: string,
  value: string,
  minLength: 5 | 10,
): MarketplaceFieldError | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return { field, messageKey: 'loadsMarketplace:validation.reasonRequired' };
  }
  if (trimmed.length < minLength) {
    return {
      field,
      messageKey:
        minLength === 10
          ? 'loadsMarketplace:validation.sovereignReasonMin10'
          : 'loadsMarketplace:validation.reasonMin5',
    };
  }
  return null;
}

/** Validates SuperAdmin final decision on a post-award reversal request. */
export function validateReversalDecisionForm(input: {
  approve: boolean;
  financialDecisionType: ReversalFinancialDecisionType;
  compensationAmount: string;
  cancellationFeeAmount: string;
  postReversalLoadOutcome: PostReversalLoadOutcome | '';
  decisionNotes: string;
  maxEscrowAmount: number;
}): MarketplaceFieldError | null {
  const notesErr = validateAdminReason('decisionNotes', input.decisionNotes, 10);
  if (notesErr) return notesErr;

  if (!input.approve) {
    return null;
  }

  if (!input.postReversalLoadOutcome) {
    return {
      field: 'postReversalLoadOutcome',
      messageKey: 'loadsMarketplace:validation.postOutcomeRequired',
    };
  }

  const comp = input.compensationAmount.trim()
    ? Number(input.compensationAmount.trim())
    : 0;
  const fee = input.cancellationFeeAmount.trim()
    ? Number(input.cancellationFeeAmount.trim())
    : 0;

  if (!Number.isFinite(comp) || comp < 0) {
    return {
      field: 'compensationAmount',
      messageKey: 'loadsMarketplace:validation.amountNonNegative',
    };
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return {
      field: 'cancellationFeeAmount',
      messageKey: 'loadsMarketplace:validation.amountNonNegative',
    };
  }

  if (
    (input.financialDecisionType === 'PartialCompensationToProvider' ||
      input.financialDecisionType === 'PenaltyAppliedToRequester' ||
      input.financialDecisionType === 'CommissionProtectionApplied') &&
    comp <= 0 &&
    fee <= 0
  ) {
    return {
      field: 'compensationAmount',
      messageKey: 'loadsMarketplace:validation.monetaryAmountRequired',
    };
  }

  if (comp + fee > input.maxEscrowAmount + 0.0001) {
    return {
      field: 'compensationAmount',
      messageKey: 'loadsMarketplace:validation.exceedsEscrowTotal',
    };
  }

  return null;
}

/** Validates Admin investigation recommendation or SuperAdmin final dispute settlement. */
export function validateDisputeDecisionForm(input: {
  outcome: DisputeOutcomeType;
  ownerAmount: string;
  providerAmount: string;
  maxEscrowAmount: number;
  notes: string;
  minNotesLength: 5 | 10;
}): MarketplaceFieldError | null {
  const notesErr = validateAdminReason(
    'notes',
    input.notes,
    input.minNotesLength,
  );
  if (notesErr) return notesErr;

  if (input.outcome !== 'SplitSettlement') {
    return null;
  }

  const ownerVal = input.ownerAmount.trim()
    ? Number(input.ownerAmount.trim())
    : 0;
  const providerVal = input.providerAmount.trim()
    ? Number(input.providerAmount.trim())
    : 0;

  if (!Number.isFinite(ownerVal) || ownerVal < 0) {
    return {
      field: 'ownerAmount',
      messageKey: 'loadsMarketplace:validation.amountNonNegative',
    };
  }
  if (!Number.isFinite(providerVal) || providerVal < 0) {
    return {
      field: 'providerAmount',
      messageKey: 'loadsMarketplace:validation.amountNonNegative',
    };
  }
  if (ownerVal <= 0 && providerVal <= 0) {
    return {
      field: 'ownerAmount',
      messageKey: 'loadsMarketplace:validation.splitPositiveRequired',
    };
  }
  if (ownerVal + providerVal > input.maxEscrowAmount + 0.0001) {
    return {
      field: 'ownerAmount',
      messageKey: 'loadsMarketplace:validation.exceedsEscrowTotal',
    };
  }

  return null;
}
