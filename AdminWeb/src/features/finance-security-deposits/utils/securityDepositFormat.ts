import type {
  SecurityDepositCaseStatus,
  UncoveredClaimReviewStatus,
} from '../types/securityDeposit.types.ts';

/**
 * Formats a monetary value wrapped with Unicode BiDi isolates (\u2066...\u2069)
 * and a non-breaking space so currency codes never split or flip in RTL layouts.
 */
export function fmtSecurityMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  if (amount == null || Number.isNaN(amount)) return '—';
  const digits = currency === 'YER' ? 0 : 2;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `\u2066${formatted}\u00A0${currency}\u2069`;
}

/**
 * Maps a security deposit case and its uncovered claim review status
 * to a semantic Design System v2.1 start-side stripe class.
 */
export function resolveCaseStripeClass(
  status: SecurityDepositCaseStatus,
  reviewStatus?: UncoveredClaimReviewStatus | null,
): string {
  if (reviewStatus === 'PendingReview') return 'card-stripe-danger';
  switch (status) {
    case 'LockedForReview':
      return 'card-stripe-bronze';
    case 'PendingSuperAdminApproval':
      return 'card-stripe-gold';
    case 'Settled':
      return 'card-stripe-info';
    case 'Released':
      return 'card-stripe-success';
    case 'Cancelled':
      return 'card-stripe-obsidian';
  }
}

/** Formats an ISO UTC timestamp cleanly in the active locale. */
export function fmtReviewDate(
  iso: string | null | undefined,
  locale: string,
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(locale === 'ar' ? 'ar-YE' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** Returns true when a newly proposed FixedRequired amount raises an existing active policy threshold. */
export function isRaisingRequiredAmount(
  proposedMode: string,
  proposedRequired: number | null,
  previousRequired: number | null | undefined,
): boolean {
  if (proposedMode !== 'FixedRequired' || proposedRequired == null) return false;
  if (previousRequired == null || previousRequired <= 0) return false;
  return proposedRequired > previousRequired;
}
