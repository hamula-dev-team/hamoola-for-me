import type {
  MySecurityDepositSummaryDto,
  SecurityDepositEligibilityStatus,
} from '../types/wallet.types.ts';

const SCALE_DIGITS = 4;
const SCALE_FACTOR = 10_000n;
const PENDING_KEY_PREFIX = 'hamoola.partnerweb.sd.pendingAttempt';

/**
 * Exact backend domain conflict codes from SecurityDepositService.cs & DoubleEntryLedgerService.cs
 * that definitively prove the mutation did NOT execute.
 * Network errors, 408, 429, 5xx, and ambiguous 409 conflicts preserve the idempotency key.
 */
export const DEFINITIVE_CONFLICT_CODES = new Set([
  'Finance.Ledger.IdempotencyKeyPayloadMismatch',
  'Finance.SecurityDeposit.LockedByOpenCase',
  'Finance.SecurityDeposit.OpenTripObligations',
  'Finance.SecurityDeposit.UncoveredClaimReviewActive',
  'Finance.SecurityDeposit.CooldownActive',
  'Finance.SecurityDeposit.BelowRequiredMinimum',
  'Finance.SecurityDeposit.ModeNotSupportedInR1',
  'Finance.SecurityDeposit.InvalidCaseStatus',
  'Finance.Wallets.InsufficientSecurityDepositBalance',
  'Finance.Wallets.InsufficientAvailableBalance',
  'Finance.Wallets.AlreadyClosed',
  'Finance.Wallets.AlreadyFrozen',
  'Finance.Wallets.WalletClosed',
  'Finance.Wallets.WalletFrozen',
]);

export interface ErrorClassificationInput {
  httpStatus?: number;
  kind?: string;
  code?: string;
}

/**
 * Pure error classifier for idempotency safety.
 * Returns true ONLY when the server definitively rejected the operation before executing a mutation.
 */
export function isDefinitiveHttpRejection(err: ErrorClassificationInput | null | undefined): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = err.httpStatus;
  if (status === 408 || status === 429 || (status !== undefined && status >= 500)) {
    return false;
  }
  if (err.kind === 'apiUnavailable' || err.kind === 'serverError') {
    return false;
  }
  if (status === 400 || status === 422 || status === 403 || status === 404) {
    return true;
  }
  if (status === 409 || err.kind === 'conflict') {
    return Boolean(err.code && DEFINITIVE_CONFLICT_CODES.has(err.code));
  }
  return err.kind === 'validation' || err.kind === 'forbidden' || err.kind === 'notFound';
}

/**
 * Parses a decimal string into fixed-point minor units (4 fractional digits)
 * using BigInt so JavaScript floating-point rounding drift never affects amounts.
 */
export function parseDecimalToMinor(raw: string): bigint | null {
  const cleaned = raw.trim().replaceAll(',', '');
  if (!cleaned) return null;
  const match = /^(\d+)(?:\.(\d{1,4}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = BigInt(match[1]);
  const fracRaw = (match[2] ?? '').padEnd(SCALE_DIGITS, '0');
  return whole * SCALE_FACTOR + BigInt(fracRaw);
}

/** Converts a server numeric decimal into fixed-point minor units (scale 10^4). */
export function numberToMinor(value: number): bigint {
  if (!Number.isFinite(value)) return 0n;
  const fixed = value.toFixed(SCALE_DIGITS);
  const negative = fixed.startsWith('-');
  const absStr = negative ? fixed.slice(1) : fixed;
  const [whole, frac = ''] = absStr.split('.');
  const minor =
    BigInt(whole || '0') * SCALE_FACTOR +
    BigInt(frac.padEnd(SCALE_DIGITS, '0').slice(0, SCALE_DIGITS));
  return negative ? -minor : minor;
}

/** Converts fixed-point minor units back to a JS number solely for transport/Intl display. */
export function minorToNumber(minor: bigint): number {
  return Number(minor) / Number(SCALE_FACTOR);
}

/** Formats minor units as an exact input string (no trailing zeros). */
export function minorToInputString(minor: bigint): string {
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const whole = abs / SCALE_FACTOR;
  const frac = (abs % SCALE_FACTOR)
    .toString()
    .padStart(SCALE_DIGITS, '0')
    .replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole.toString()}${frac ? `.${frac}` : ''}`;
}

export function fmtSecurityMoney(amount: number, currency: string): string {
  const digits = currency === 'YER' ? 0 : 2;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(digits, amount % 1 === 0 ? digits : 4),
  }).format(amount);
  return `\u2066${formatted}\u00A0${currency}\u2069`;
}

export function fmtSecurityMinor(minor: bigint, currency: string): string {
  return fmtSecurityMoney(minorToNumber(minor), currency);
}

export function formatDeadlineDateTime(iso: string, lang: 'ar' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-YE-u-nu-latn' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRemainingDuration(
  dueIso: string,
  nowMs: number,
  lang: 'ar' | 'en',
): { label: string; expired: boolean } {
  const dueMs = new Date(dueIso).getTime();
  if (Number.isNaN(dueMs)) {
    return { label: '—', expired: false };
  }
  const diffMs = dueMs - nowMs;
  if (diffMs <= 0) {
    return {
      label: lang === 'ar' ? 'انتهت المهلة' : 'Expired',
      expired: true,
    };
  }
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return {
      label:
        lang === 'ar'
          ? `${days} يوم${hours > 0 ? ` و${hours} ساعة` : ''}`
          : `${days}d${hours > 0 ? ` ${hours}h` : ''}`,
      expired: false,
    };
  }
  if (hours > 0) {
    return {
      label:
        lang === 'ar'
          ? `${hours} ساعة${minutes > 0 ? ` و${minutes} دقيقة` : ''}`
          : `${hours}h${minutes > 0 ? ` ${minutes}m` : ''}`,
      expired: false,
    };
  }
  const safeMin = Math.max(1, minutes);
  return {
    label: lang === 'ar' ? `${safeMin} دقيقة` : `${safeMin}m`,
    expired: false,
  };
}

/**
 * Resolves UI eligibility status strictly from actual server DTO semantics.
 * Finance returns eligibilityStatus="Eligible" for Exempt and OptionalBadge modes,
 * so explicit active enforcement modes surface accurately while missing/inactive policies Fail-Closed.
 */
export function resolveEligibilityStatus(
  summary: MySecurityDepositSummaryDto | null,
): SecurityDepositEligibilityStatus {
  if (!summary) return 'PolicyUnavailable';
  const policy = summary.effectivePolicy;

  if (policy?.hasActivePolicy) {
    if (policy.enforcementMode === 'Exempt') return 'Exempt';
    if (policy.enforcementMode === 'OptionalBadge') return 'OptionalBadge';
    if (policy.enforcementMode === 'ProgressiveReserve') return 'PolicyUnavailable';
  }

  const serverStatus = summary.eligibilityStatus;
  if (
    serverStatus === 'Eligible' ||
    serverStatus === 'InGracePeriod' ||
    serverStatus === 'DepositRequired' ||
    serverStatus === 'ReplenishmentOverdue' ||
    serverStatus === 'PolicyUnavailable' ||
    serverStatus === 'Exempt' ||
    serverStatus === 'OptionalBadge'
  ) {
    return serverStatus;
  }

  if (!policy || !policy.hasActivePolicy) return 'PolicyUnavailable';
  if (!summary.needsReplenishment && summary.replenishmentGapAmount <= 0) return 'Eligible';
  if (summary.securityDepositBalance <= 0 && !summary.replenishDueAtUtc) return 'DepositRequired';
  if (summary.replenishDueAtUtc) {
    return new Date(summary.replenishDueAtUtc).getTime() > Date.now()
      ? 'InGracePeriod'
      : 'ReplenishmentOverdue';
  }
  return 'ReplenishmentOverdue';
}

export type SecurityDepositActionMode = 'deposit' | 'refund';

export interface PendingSecurityDepositAttempt {
  idempotencyKey: string;
  mode: SecurityDepositActionMode;
  currencyCode: string;
  amount: string;
  unknownOutcome: boolean;
  createdAtUtc: string;
}

function buildPendingStorageKey(
  partnerAccountId: string,
  currencyCode: string,
  mode: SecurityDepositActionMode,
): string {
  return `${PENDING_KEY_PREFIX}:${partnerAccountId}:${currencyCode.toUpperCase()}:${mode}`;
}

export function createLogicalIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads an unresolved logical attempt from sessionStorage.
 * Intentionally stores ONLY key, mode, currency, amount, and outcome flag — zero notes, balances, or tokens.
 */
export function readPendingAttempt(
  partnerAccountId: string,
  currencyCode: string,
  mode: SecurityDepositActionMode,
): PendingSecurityDepositAttempt | null {
  if (!partnerAccountId) return null;
  try {
    const normalizedCurrency = currencyCode.toUpperCase();
    const raw = window.sessionStorage.getItem(
      buildPendingStorageKey(partnerAccountId, normalizedCurrency, mode),
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSecurityDepositAttempt>;
    if (
      !parsed.idempotencyKey ||
      !parsed.amount ||
      parsed.mode !== mode ||
      String(parsed.currencyCode ?? '').toUpperCase() !== normalizedCurrency
    ) {
      return null;
    }
    return {
      idempotencyKey: String(parsed.idempotencyKey),
      mode,
      currencyCode: normalizedCurrency,
      amount: String(parsed.amount),
      unknownOutcome: Boolean(parsed.unknownOutcome),
      createdAtUtc: String(parsed.createdAtUtc ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function savePendingAttempt(
  partnerAccountId: string,
  attempt: PendingSecurityDepositAttempt,
): void {
  if (!partnerAccountId) return;
  try {
    const minimal: PendingSecurityDepositAttempt = {
      idempotencyKey: attempt.idempotencyKey,
      mode: attempt.mode,
      currencyCode: attempt.currencyCode.toUpperCase(),
      amount: attempt.amount,
      unknownOutcome: attempt.unknownOutcome,
      createdAtUtc: attempt.createdAtUtc,
    };
    window.sessionStorage.setItem(
      buildPendingStorageKey(partnerAccountId, minimal.currencyCode, minimal.mode),
      JSON.stringify(minimal),
    );
  } catch {
    // Ignore storage quota/privacy restrictions; in-memory state still guards the attempt.
  }
}

export function clearPendingAttempt(
  partnerAccountId: string,
  currencyCode: string,
  mode: SecurityDepositActionMode,
): void {
  if (!partnerAccountId) return;
  try {
    window.sessionStorage.removeItem(
      buildPendingStorageKey(partnerAccountId, currencyCode, mode),
    );
  } catch {
    // Ignore storage restrictions.
  }
}

/** Clears all pending security deposit idempotency records on sign-out or account switch. */
export function clearAllPendingAttempts(partnerAccountId?: string): void {
  try {
    const prefix = partnerAccountId
      ? `${PENDING_KEY_PREFIX}:${partnerAccountId}:`
      : `${PENDING_KEY_PREFIX}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.sessionStorage.removeItem(k);
  } catch {
    // Ignore storage restrictions.
  }
}
