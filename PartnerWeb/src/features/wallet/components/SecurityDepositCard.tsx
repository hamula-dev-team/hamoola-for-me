import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PartnerApiError,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { AppIcon, type AppIconName } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { partnerWalletApi } from '../api/walletApi.ts';
import type {
  MySecurityDepositSummaryDto,
  SecurityDepositEligibilityStatus,
} from '../types/wallet.types.ts';
import {
  clearPendingAttempt,
  createLogicalIdempotencyKey,
  fmtSecurityMinor,
  fmtSecurityMoney,
  formatDeadlineDateTime,
  formatRemainingDuration,
  isDefinitiveHttpRejection,
  minorToInputString,
  minorToNumber,
  numberToMinor,
  parseDecimalToMinor,
  readPendingAttempt,
  resolveEligibilityStatus,
  savePendingAttempt,
  type PendingSecurityDepositAttempt,
  type SecurityDepositActionMode,
} from '../utils/securityDepositMath.ts';

interface SecurityDepositCardProps {
  currencyCode: string;
  actor: PartnerActorHeadersContext;
  refreshVersion?: number;
  onChanged?: () => void;
  onForbiddenChange?: (forbidden: boolean) => void;
  onToast?: (kind: 'success' | 'error' | 'info', text: string) => void;
}

type CardLoadState = 'loading' | 'ready' | 'forbidden' | 'failed';

function resolveStatusVisual(status: SecurityDepositEligibilityStatus): {
  tone: StatusBadgeTone;
  icon: AppIconName;
  chipClass: string;
} {
  switch (status) {
    case 'Eligible':
      return {
        tone: 'success',
        icon: 'shield-check',
        chipClass: 'border-success-border bg-success-soft text-success-strong',
      };
    case 'Exempt':
      return {
        tone: 'neutral',
        icon: 'shield-check',
        chipClass: 'border-line-subtle bg-surface-subtle text-ink-muted',
      };
    case 'OptionalBadge':
      return {
        tone: 'info',
        icon: 'info',
        chipClass: 'border-primary-border bg-primary-soft text-primary-text',
      };
    case 'DepositRequired':
      return {
        tone: 'warning',
        icon: 'shieldWarning',
        chipClass: 'border-warning-border bg-warning-soft text-warning-strong',
      };
    case 'InGracePeriod':
      return {
        tone: 'warning',
        icon: 'clock',
        chipClass: 'border-warning-border bg-warning-soft text-warning-strong',
      };
    case 'ReplenishmentOverdue':
      return {
        tone: 'danger',
        icon: 'shield-alert',
        chipClass: 'border-danger-border bg-danger-subtle text-danger-strong',
      };
    case 'PolicyUnavailable':
    default:
      return {
        tone: 'warning',
        icon: 'alertTriangle',
        chipClass: 'border-warning-border bg-warning-soft text-warning-strong',
      };
  }
}

function mapSecurityDepositError(
  err: unknown,
  t: (key: string) => string,
): string {
  if (err instanceof PartnerApiError) {
    if (err.kind === 'forbidden' || err.httpStatus === 403) {
      return t('wallet:securityDeposit.errors.Forbidden');
    }
    if (
      err.httpStatus === 408 ||
      err.httpStatus === 429 ||
      err.kind === 'apiUnavailable' ||
      (err.httpStatus !== undefined && err.httpStatus >= 500)
    ) {
      return t('wallet:securityDeposit.validation.unknownOutcome');
    }
    const suffix = err.code?.split('.').pop();
    if (suffix) {
      const key = `wallet:securityDeposit.errors.${suffix}`;
      const translated = t(key);
      if (translated !== key) return translated;
    }
    if (err.message && err.message !== err.kind) return err.message;
  }
  return t('wallet:securityDeposit.validation.unknownOutcome');
}

/**
 * PartnerWeb Security Deposit card (T4.1):
 * - Quiet compact strip when Exempt with zero prior balance or obligations.
 * - Single primary action per decision context; locks amount on retry for PayloadHash parity.
 * - Clear separation of Available Balance, Held Balance, Deposit Balance, Unreserved Deposit,
 *   Replenishment Gap, and Uncovered Claims (never auto-settled by replenishing).
 * - Reports partial 403 upward so PartnerWalletPage suppresses deposit ledger rows.
 */
export function SecurityDepositCard({
  currencyCode,
  actor,
  refreshVersion = 0,
  onChanged,
  onForbiddenChange,
  onToast,
}: SecurityDepositCardProps) {
  const { t, i18n } = useTranslation(['wallet', 'common']);
  const lang: 'ar' | 'en' = i18n.language === 'en' ? 'en' : 'ar';

  const [summary, setSummary] = useState<MySecurityDepositSummaryDto | null>(null);
  const [loadState, setLoadState] = useState<CardLoadState>('loading');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [localReloadTick, setLocalReloadTick] = useState(0);
  const [expiredRefetchKey, setExpiredRefetchKey] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const [modalMode, setModalMode] = useState<SecurityDepositActionMode | null>(null);
  const [step, setStep] = useState<'input' | 'confirm'>('input');
  const [amountInput, setAmountInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingAttempt, setPendingAttempt] = useState<PendingSecurityDepositAttempt | null>(null);
  const [storedPendingDeposit, setStoredPendingDeposit] =
    useState<PendingSecurityDepositAttempt | null>(() =>
      readPendingAttempt(actor.partnerAccountId, currencyCode, 'deposit'),
    );
  const [storedPendingRefund, setStoredPendingRefund] =
    useState<PendingSecurityDepositAttempt | null>(() =>
      readPendingAttempt(actor.partnerAccountId, currencyCode, 'refund'),
    );

  const inFlightRef = useRef(false);

  const syncPendingFromStorage = useCallback(() => {
    setStoredPendingDeposit(readPendingAttempt(actor.partnerAccountId, currencyCode, 'deposit'));
    setStoredPendingRefund(readPendingAttempt(actor.partnerAccountId, currencyCode, 'refund'));
  }, [actor.partnerAccountId, currencyCode]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function fetchSummary() {
      try {
        const res = await partnerWalletApi.getMySecurityDeposit(
          currencyCode,
          actor,
          controller.signal,
        );
        if (!cancelled) {
          setSummary(res);
          setLoadState('ready');
          setNowMs(Date.now());
          onForbiddenChange?.(false);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || cancelled) return;
        setSummary(null);
        const isForbidden =
          err instanceof PartnerApiError &&
          (err.httpStatus === 403 || err.kind === 'forbidden');
        setLoadState(isForbidden ? 'forbidden' : 'failed');
        onForbiddenChange?.(isForbidden);
      }
    }

    void fetchSummary();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [actor, currencyCode, refreshVersion, localReloadTick, onForbiddenChange]);

  const status = summary ? resolveEligibilityStatus(summary) : null;
  const dueIso = summary?.replenishDueAtUtc ?? null;

  // Live countdown ticker strictly during active grace window; re-fetches server on expiry.
  useEffect(() => {
    if (status !== 'InGracePeriod' || !dueIso) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      const dueMs = new Date(dueIso).getTime();
      if (!Number.isNaN(dueMs) && current >= dueMs && expiredRefetchKey !== dueIso) {
        setExpiredRefetchKey(dueIso);
        setLocalReloadTick((v) => v + 1);
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [dueIso, expiredRefetchKey, status]);

  const refreshSummary = useCallback(() => {
    setLoadState((prev) => (prev === 'ready' ? 'ready' : 'loading'));
    setLocalReloadTick((v) => v + 1);
  }, []);

  const policy = summary?.effectivePolicy ?? null;
  const isPolicyUnavailable = status === 'PolicyUnavailable';
  const hasRequiredPolicy =
    !isPolicyUnavailable &&
    policy?.enforcementMode === 'FixedRequired' &&
    typeof policy.requiredAmount === 'number';
  const requiredMinor = hasRequiredPolicy ? numberToMinor(policy!.requiredAmount!) : null;
  const balanceMinor = numberToMinor(summary?.securityDepositBalance ?? 0);
  const lockedMinor = numberToMinor(summary?.securityDepositLockedAmount ?? 0);
  const freeMinor = numberToMinor(summary?.securityDepositFreeBalance ?? 0);
  const walletAvailableMinor = numberToMinor(summary?.availableBalance ?? 0);
  const gapMinor = numberToMinor(summary?.replenishmentGapAmount ?? 0);
  const heldBalanceMinor = numberToMinor(summary?.heldBalance ?? 0);
  const openCasesCount = summary?.openCasesCount ?? 0;
  const pendingClaimsCount = summary?.pendingUncoveredClaimsCount ?? 0;
  const pendingClaimsTotalMinor = numberToMinor(summary?.pendingUncoveredClaimsTotal ?? 0);
  const cooldownHours = policy?.cooldownReleaseHours ?? 0;

  const isQuietExempt =
    loadState === 'ready' &&
    status === 'Exempt' &&
    balanceMinor === 0n &&
    lockedMinor === 0n &&
    openCasesCount === 0 &&
    pendingClaimsCount === 0;

  const unresolvedAttempt: PendingSecurityDepositAttempt | null =
    storedPendingDeposit?.unknownOutcome
      ? storedPendingDeposit
      : storedPendingRefund?.unknownOutcome
        ? storedPendingRefund
        : null;
  const hasUnresolvedAttempt = Boolean(unresolvedAttempt);

  const refundBlockReasons = useMemo(() => {
    const reasons: string[] = [];
    if (isPolicyUnavailable) {
      reasons.push(t('wallet:securityDeposit.refundBlockedPolicyUnavailable'));
    }
    if (freeMinor <= 0n) {
      reasons.push(t('wallet:securityDeposit.refundBlockedNoFreeBalance'));
    }
    if (openCasesCount > 0) {
      reasons.push(
        t('wallet:securityDeposit.refundBlockedOpenCases', { count: openCasesCount }),
      );
    }
    if (pendingClaimsCount > 0) {
      reasons.push(
        t('wallet:securityDeposit.refundBlockedUncovered', { count: pendingClaimsCount }),
      );
    }
    if (heldBalanceMinor > 0n) {
      reasons.push(
        t('wallet:securityDeposit.refundBlockedHeldFreight', {
          amount: fmtSecurityMinor(heldBalanceMinor, currencyCode),
        }),
      );
    }
    if (requiredMinor !== null && balanceMinor <= requiredMinor && freeMinor > 0n) {
      reasons.push(
        t('wallet:securityDeposit.refundBlockedBelowMin', {
          amount: fmtSecurityMinor(requiredMinor, currencyCode),
        }),
      );
    }
    return reasons;
  }, [
    balanceMinor,
    currencyCode,
    freeMinor,
    heldBalanceMinor,
    isPolicyUnavailable,
    openCasesCount,
    pendingClaimsCount,
    requiredMinor,
    t,
  ]);

  const isRefundHardBlocked =
    isPolicyUnavailable ||
    freeMinor <= 0n ||
    openCasesCount > 0 ||
    pendingClaimsCount > 0 ||
    heldBalanceMinor > 0n ||
    (requiredMinor !== null && balanceMinor <= requiredMinor);

  const openActionModal = (
    mode: SecurityDepositActionMode,
    prefillGap = false,
    resumeAttempt?: PendingSecurityDepositAttempt | null,
  ) => {
    if (hasUnresolvedAttempt && unresolvedAttempt?.mode !== mode) {
      return;
    }
    const existing =
      resumeAttempt ?? readPendingAttempt(actor.partnerAccountId, currencyCode, mode);
    setErrorText(null);
    setModalMode(mode);
    setReasonInput('');
    if (existing) {
      setPendingAttempt(existing);
      setAmountInput(existing.amount);
      setStep(existing.unknownOutcome ? 'confirm' : 'input');
      if (existing.unknownOutcome) {
        setErrorText(t('wallet:securityDeposit.validation.unknownOutcome'));
      }
      return;
    }

    const freshAttempt: PendingSecurityDepositAttempt = {
      idempotencyKey: createLogicalIdempotencyKey(),
      mode,
      currencyCode: currencyCode.toUpperCase(),
      amount: prefillGap && gapMinor > 0n ? minorToInputString(gapMinor) : '',
      unknownOutcome: false,
      createdAtUtc: new Date().toISOString(),
    };
    setPendingAttempt(freshAttempt);
    setAmountInput(freshAttempt.amount);
    setStep('input');
  };

  const closeModal = () => {
    if (busy) return;
    setModalMode(null);
    setErrorText(null);
    setStep('input');
    syncPendingFromStorage();
  };

  const parsedMinor = parseDecimalToMinor(amountInput);

  const validateBeforeConfirm = (): string | null => {
    if (parsedMinor === null || parsedMinor <= 0n) {
      return t('wallet:securityDeposit.validation.invalidDecimal');
    }
    if (modalMode === 'deposit' && parsedMinor > walletAvailableMinor) {
      return t('wallet:securityDeposit.validation.insufficientWallet', {
        available: fmtSecurityMinor(walletAvailableMinor, currencyCode),
      });
    }
    if (modalMode === 'refund') {
      if (parsedMinor > freeMinor) {
        return t('wallet:securityDeposit.validation.exceedsFreeBalance', {
          free: fmtSecurityMinor(freeMinor, currencyCode),
        });
      }
      if (requiredMinor !== null && balanceMinor - parsedMinor < requiredMinor) {
        return t('wallet:securityDeposit.validation.belowRequiredReserve', {
          required: fmtSecurityMinor(requiredMinor, currencyCode),
        });
      }
    }
    return null;
  };

  const handleContinueToConfirm = () => {
    const err = validateBeforeConfirm();
    if (err) {
      setErrorText(err);
      return;
    }
    setErrorText(null);
    if (pendingAttempt && modalMode && !pendingAttempt.unknownOutcome && parsedMinor !== null) {
      setPendingAttempt({
        ...pendingAttempt,
        amount: minorToInputString(parsedMinor),
      });
    }
    setStep('confirm');
  };

  const handleExecute = async () => {
    if (!modalMode || busy || inFlightRef.current) return;
    const isUnknownRetry = Boolean(pendingAttempt?.unknownOutcome);
    const validationErr = validateBeforeConfirm();
    if (validationErr && !isUnknownRetry) {
      setErrorText(validationErr);
      setStep('input');
      return;
    }

    const activeAttempt: PendingSecurityDepositAttempt = pendingAttempt ?? {
      idempotencyKey: createLogicalIdempotencyKey(),
      mode: modalMode,
      currencyCode: currencyCode.toUpperCase(),
      amount: parsedMinor !== null ? minorToInputString(parsedMinor) : amountInput.trim(),
      unknownOutcome: false,
      createdAtUtc: new Date().toISOString(),
    };
    const exactAmountStr = isUnknownRetry
      ? activeAttempt.amount
      : parsedMinor !== null
        ? minorToInputString(parsedMinor)
        : activeAttempt.amount;
    const exactAmountMinor = parseDecimalToMinor(exactAmountStr);
    const numericAmount =
      exactAmountMinor !== null ? minorToNumber(exactAmountMinor) : Number(exactAmountStr);

    inFlightRef.current = true;
    setBusy(true);
    setErrorText(null);

    const savedAttempt: PendingSecurityDepositAttempt = {
      idempotencyKey: activeAttempt.idempotencyKey,
      mode: modalMode,
      currencyCode: activeAttempt.currencyCode.toUpperCase(),
      amount: exactAmountStr,
      unknownOutcome: false,
      createdAtUtc: activeAttempt.createdAtUtc,
    };
    savePendingAttempt(actor.partnerAccountId, savedAttempt);
    syncPendingFromStorage();

    try {
      // Notes/reason are NOT part of DoubleEntryLedgerService.ComputeRequestHash,
      // so excluding reason from sessionStorage cannot cause PayloadHash mismatch on retry.
      const payload = {
        currencyCode: savedAttempt.currencyCode,
        amount: numericAmount,
        reason: isUnknownRetry ? undefined : reasonInput.trim() || undefined,
        idempotencyKey: savedAttempt.idempotencyKey,
      };
      const updated =
        modalMode === 'deposit'
          ? await partnerWalletApi.depositSecurityDeposit(payload, actor)
          : await partnerWalletApi.refundSecurityDeposit(payload, actor);

      clearPendingAttempt(actor.partnerAccountId, savedAttempt.currencyCode, modalMode);
      setPendingAttempt(null);
      syncPendingFromStorage();
      setSummary(updated);
      setLoadState('ready');
      setNowMs(Date.now());
      setModalMode(null);
      setStep('input');
      setAmountInput('');
      setReasonInput('');
      onToast?.(
        'success',
        modalMode === 'deposit'
          ? t('wallet:securityDeposit.depositSuccess')
          : t('wallet:securityDeposit.refundSuccess'),
      );
      onChanged?.();
    } catch (err) {
      if (!isDefinitiveHttpRejection(err instanceof PartnerApiError ? err : null)) {
        const flagged: PendingSecurityDepositAttempt = {
          ...savedAttempt,
          unknownOutcome: true,
        };
        setPendingAttempt(flagged);
        savePendingAttempt(actor.partnerAccountId, flagged);
        syncPendingFromStorage();
        setErrorText(t('wallet:securityDeposit.validation.unknownOutcome'));
      } else {
        clearPendingAttempt(actor.partnerAccountId, savedAttempt.currencyCode, modalMode);
        setPendingAttempt({
          ...savedAttempt,
          idempotencyKey: createLogicalIdempotencyKey(),
          unknownOutcome: false,
        });
        syncPendingFromStorage();
        setErrorText(mapSecurityDepositError(err, t));
      }
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  if (loadState === 'loading' && !summary) {
    return (
      <section
        id="security-deposit"
        className="h-24 animate-pulse rounded-[18px] border border-line-subtle bg-surface p-5"
        aria-busy="true"
      />
    );
  }

  if (loadState === 'forbidden') {
    return (
      <section
        id="security-deposit"
        className="partner-surface-card rounded-[16px] border border-line-subtle bg-surface px-5 py-4"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-line-subtle bg-surface-subtle text-ink-muted">
            <AppIcon name="lock" size="sm" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-[14.5px] font-bold text-ink">
              {t('wallet:securityDeposit.restrictedTitle')}
            </h2>
            <p className="text-[12.5px] text-ink-muted">
              {t('wallet:securityDeposit.restrictedDesc')}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (loadState === 'failed' || !summary || !status) {
    return (
      <section
        id="security-deposit"
        className="partner-surface-card rounded-[16px] border border-warning-border bg-warning-soft/50 px-5 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-warning-border bg-surface text-warning-strong">
              <AppIcon name="alertTriangle" size="sm" />
            </span>
            <div className="space-y-0.5">
              <h2 className="text-[14.5px] font-bold text-ink">
                {t('wallet:securityDeposit.loadFailedTitle')}
              </h2>
              <p className="text-[12.5px] text-ink-secondary">
                {t('wallet:securityDeposit.loadFailedDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={refreshSummary}
            className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:border-primary/50"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('wallet:securityDeposit.retryBtn')}</span>
          </button>
        </div>
      </section>
    );
  }

  // Quiet single-line strip when Exempt with zero prior balances or obligations.
  if (isQuietExempt) {
    return (
      <section
        id="security-deposit"
        className="partner-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface px-5 py-3 scroll-mt-20"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-ink-muted">
            <AppIcon name="shield-check" size="sm" />
          </span>
          <h2 className="text-[14px] font-bold text-ink">
            {t('wallet:securityDeposit.title')}
          </h2>
          <StatusBadge label={t('wallet:securityDeposit.statuses.Exempt')} tone="neutral" />
          <span className="text-[12px] text-ink-muted">
            {t('wallet:securityDeposit.exemptQuietNote')}
          </span>
        </div>
      </section>
    );
  }

  const visual = resolveStatusVisual(status);
  const remaining = dueIso ? formatRemainingDuration(dueIso, nowMs, lang) : null;
  const showLockedTile = lockedMinor > 0n || openCasesCount > 0;

  const kpiColsClass = hasRequiredPolicy && showLockedTile
    ? 'grid-cols-2 lg:grid-cols-4'
    : hasRequiredPolicy || showLockedTile
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2';

  const previewValid = parsedMinor !== null && parsedMinor > 0n;
  const expectedWalletAfter = previewValid
    ? modalMode === 'deposit'
      ? walletAvailableMinor - parsedMinor!
      : walletAvailableMinor + parsedMinor!
    : walletAvailableMinor;
  const expectedDepositAfter = previewValid
    ? modalMode === 'deposit'
      ? balanceMinor + parsedMinor!
      : balanceMinor - parsedMinor!
    : balanceMinor;
  const expectedGapAfter =
    requiredMinor !== null && expectedDepositAfter < requiredMinor
      ? requiredMinor - expectedDepositAfter
      : 0n;

  return (
    <>
      <section
        id="security-deposit"
        aria-labelledby="security-deposit-heading"
        className="partner-surface-card space-y-3.5 rounded-[18px] border border-line-subtle bg-surface p-4 sm:p-5 scroll-mt-20"
      >
        {/* Header: Icon Chip + Title + Status Badge + Details Toggle + Single Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border ${visual.chipClass}`}
            >
              <AppIcon name={visual.icon} size="sm" />
            </span>
            <h2
              id="security-deposit-heading"
              className="text-[15px] font-bold text-ink"
            >
              {t('wallet:securityDeposit.title')}
            </h2>
            <StatusBadge
              label={t(`wallet:securityDeposit.statuses.${status}`)}
              tone={visual.tone}
              showDot
            />
            {!isPolicyUnavailable && (
              <button
                type="button"
                aria-expanded={showDetails}
                onClick={() => setShowDetails((v) => !v)}
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[11.5px] font-semibold text-ink-muted transition hover:bg-surface-subtle hover:text-ink"
              >
                <span>{t('wallet:securityDeposit.detailsToggle')}</span>
                <AppIcon
                  name="chevronDown"
                  size="xs"
                  className={`transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPolicyUnavailable ? (
              <button
                type="button"
                onClick={refreshSummary}
                className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:border-primary/50 hover:text-primary-text"
              >
                <AppIcon name="refresh" size="xs" />
                <span>{t('wallet:securityDeposit.retryBtn')}</span>
              </button>
            ) : !hasUnresolvedAttempt ? (
              <>
                {status !== 'Exempt' && (
                  <button
                    type="button"
                    onClick={() => openActionModal('deposit', gapMinor > 0n)}
                    className={`partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-bold ${
                      gapMinor > 0n
                        ? 'bg-primary text-on-accent shadow-xs hover:bg-primary-hover'
                        : 'border border-line bg-surface text-ink hover:border-primary/50 hover:text-primary-text'
                    }`}
                  >
                    <AppIcon name="plus" size="xs" />
                    <span>
                      {gapMinor > 0n
                        ? t('wallet:securityDeposit.replenishBtn')
                        : t('wallet:securityDeposit.depositBtn')}
                    </span>
                  </button>
                )}
                {(freeMinor > 0n || !isRefundHardBlocked) && (
                  <button
                    type="button"
                    disabled={isRefundHardBlocked}
                    onClick={() => openActionModal('refund', false)}
                    className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 text-[12.5px] font-bold text-ink-secondary hover:border-line hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <AppIcon name="arrow-left-right" size="xs" />
                    <span>{t('wallet:securityDeposit.refundBtn')}</span>
                  </button>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Progressive disclosure for policy description & separation note */}
        {showDetails && !isPolicyUnavailable && (
          <div className="space-y-1.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[12px] text-ink-secondary">
            <p>
              {status === 'Exempt'
                ? t('wallet:securityDeposit.exemptNote')
                : status === 'OptionalBadge'
                  ? t('wallet:securityDeposit.optionalNote')
                  : t('wallet:securityDeposit.subtitle')}
            </p>
            <p className="text-ink-muted">
              {t('wallet:securityDeposit.heldFreightNote', {
                amount: fmtSecurityMinor(heldBalanceMinor, currencyCode),
              })}
              {cooldownHours > 0
                ? ` • ${t('wallet:securityDeposit.refundCooldownHint', { hours: cooldownHours })}`
                : ''}
            </p>
          </div>
        )}

        {/* Unified unconfirmed-operation recovery banner (owns the sole primary CTA) */}
        {unresolvedAttempt && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-3 text-[12.5px] text-warning-strong"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <AppIcon name="alertTriangle" size="xs" className="mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold">
                  {t('wallet:securityDeposit.pendingBannerTitle')}
                </p>
                <p className="text-[12px]">
                  {t('wallet:securityDeposit.pendingBannerAfterReload', {
                    amount: `${unresolvedAttempt.amount} ${unresolvedAttempt.currencyCode}`,
                  })}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openActionModal(unresolvedAttempt.mode, false, unresolvedAttempt)}
                className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-[9px] bg-primary px-3.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
              >
                {t('wallet:securityDeposit.reviewPendingBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  refreshSummary();
                  onToast?.('info', t('wallet:securityDeposit.verifyBalanceHint'));
                }}
                className="inline-flex min-h-[38px] cursor-pointer items-center rounded-[9px] px-2.5 text-[12px] font-semibold text-warning-strong hover:underline"
              >
                {t('wallet:securityDeposit.verifyBalanceBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Consolidated Status Callouts (Gap is NOT duplicated as a redundant 5th KPI tile) */}
        {status === 'Eligible' && !showDetails && (
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-success-strong">
            <AppIcon name="check-circle" size="xs" />
            <span>{t('wallet:securityDeposit.eligibleNote')}</span>
          </p>
        )}

        {status === 'Exempt' && !showDetails && (
          <p className="flex items-center gap-2 text-[12.5px] font-medium text-ink-secondary">
            <AppIcon name="info" size="xs" className="shrink-0 text-ink-muted" />
            <span>{t('wallet:securityDeposit.exemptNote')}</span>
          </p>
        )}

        {status === 'OptionalBadge' && !showDetails && (
          <p className="flex items-center gap-2 text-[12.5px] font-medium text-primary-text">
            <AppIcon name="info" size="xs" className="shrink-0" />
            <span>{t('wallet:securityDeposit.optionalNote')}</span>
          </p>
        )}

        {status === 'DepositRequired' && (
          <div className="rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] text-warning-strong">
            <div className="flex items-start gap-2">
              <AppIcon name="shieldWarning" size="xs" className="mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {t('wallet:securityDeposit.graceBanner', {
                    amount: fmtSecurityMoney(summary.replenishmentGapAmount, currencyCode),
                  })}
                </p>
                <p className="text-[12px] font-medium">
                  {t('wallet:securityDeposit.depositRequiredDesc')}
                </p>
              </div>
            </div>
          </div>
        )}

        {status === 'InGracePeriod' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] text-warning-strong">
            <div className="min-w-0 space-y-0.5">
              <p className="flex items-center gap-2 font-bold">
                <AppIcon name="clock" size="xs" className="shrink-0" />
                <span>
                  {t('wallet:securityDeposit.graceBanner', {
                    amount: fmtSecurityMoney(summary.replenishmentGapAmount, currencyCode),
                  })}
                </span>
              </p>
              <p className="text-[12px] font-medium">
                {t('wallet:securityDeposit.biddingAllowedNow')}
              </p>
            </div>
            {dueIso && remaining && (
              <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="rounded-full bg-surface px-2.5 py-0.5 font-bold text-ink">
                  {remaining.label}
                </span>
                <strong dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono font-bold tabular-nums">
                  {formatDeadlineDateTime(dueIso, lang)}
                </strong>
              </div>
            )}
          </div>
        )}

        {status === 'ReplenishmentOverdue' && (
          <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[12.5px] text-danger-strong">
            <div className="flex items-start gap-2">
              <AppIcon name="shield-alert" size="xs" className="mt-0.5 shrink-0" />
              <p className="font-bold">
                {gapMinor > 0n
                  ? t('wallet:securityDeposit.overdueBanner', {
                      amount: fmtSecurityMinor(gapMinor, currencyCode),
                    })
                  : t('wallet:securityDeposit.overdueBannerNoGap')}
              </p>
            </div>
          </div>
        )}

        {status === 'PolicyUnavailable' && (
          <div className="rounded-[12px] border border-warning-border bg-warning-soft/60 px-3.5 py-2.5 text-[12.5px] text-ink-secondary">
            <p className="font-bold text-ink">
              {t('wallet:securityDeposit.policyUnavailableTitle')}
            </p>
            <p className="mt-0.5 font-medium">
              {t('wallet:securityDeposit.policyUnavailableDesc')}
            </p>
          </div>
        )}

        {/* Clean Non-Redundant KPI Grid (hidden when PolicyUnavailable — zero fake 0s) */}
        {!isPolicyUnavailable && (
          <div className={`grid gap-2.5 ${kpiColsClass}`}>
            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t('wallet:securityDeposit.totalBalance')}
              </p>
              <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                <span dir="ltr">{fmtSecurityMoney(summary.securityDepositBalance, currencyCode)}</span>
              </p>
            </div>

            {hasRequiredPolicy && (
              <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('wallet:securityDeposit.requiredAmount')}
                </p>
                <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                  <span dir="ltr">{fmtSecurityMinor(requiredMinor!, currencyCode)}</span>
                </p>
              </div>
            )}

            {showLockedTile && (
              <div className="rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5">
                <p className="text-[11.5px] font-semibold text-warning-strong">
                  {t('wallet:securityDeposit.lockedAmount')}
                </p>
                <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                  <span dir="ltr">
                    {fmtSecurityMoney(summary.securityDepositLockedAmount, currencyCode)}
                  </span>
                </p>
              </div>
            )}

            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t('wallet:securityDeposit.freeAmount')}
              </p>
              <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                <span dir="ltr">
                  {fmtSecurityMoney(summary.securityDepositFreeBalance, currencyCode)}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Separated Uncovered Claims Banner (NEVER mixed into replenishment gap!) */}
        {(pendingClaimsCount > 0 || pendingClaimsTotalMinor > 0n) && (
          <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-bold text-danger-strong">
                <AppIcon name="info" size="xs" className="shrink-0" />
                <span>{t('wallet:securityDeposit.uncoveredTitle')}</span>
              </p>
              <span dir="ltr" className="font-mono font-bold text-danger-strong tabular-nums">
                {fmtSecurityMinor(pendingClaimsTotalMinor, currencyCode)}
              </span>
            </div>
            <p className="mt-1 text-ink-secondary">
              {t('wallet:securityDeposit.uncoveredSummary', {
                count: pendingClaimsCount,
                amount: fmtSecurityMinor(pendingClaimsTotalMinor, currencyCode),
              })}
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-muted">
              {t('wallet:securityDeposit.uncoveredExplanation')}
            </p>
          </div>
        )}

        {isRefundHardBlocked && !isPolicyUnavailable && refundBlockReasons.length > 0 && freeMinor > 0n && (
          <p className="text-[11.5px] font-medium text-ink-muted">
            {refundBlockReasons[0]}
          </p>
        )}
      </section>

      {/* Two-Step Deposit / Refund Modal with Decimal-Safe Preview & Locked Retry */}
      <CenteredModal
        open={Boolean(modalMode)}
        size="md"
        title={
          modalMode === 'deposit'
            ? step === 'confirm'
              ? t('wallet:securityDeposit.depositConfirmTitle')
              : gapMinor > 0n
                ? t('wallet:securityDeposit.replenishModalTitle')
                : t('wallet:securityDeposit.depositModalTitle')
            : step === 'confirm'
              ? t('wallet:securityDeposit.refundConfirmTitle')
              : t('wallet:securityDeposit.refundModalTitle')
        }
        closeAriaLabel={t('wallet:actions.closeAria')}
        onClose={closeModal}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {pendingAttempt?.unknownOutcome ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    refreshSummary();
                    onToast?.('info', t('wallet:securityDeposit.verifyBalanceHint'));
                    closeModal();
                  }}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink disabled:opacity-50"
                >
                  {t('wallet:securityDeposit.verifyBalanceBtn')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExecute()}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                >
                  {busy
                    ? t('wallet:actions.submitting')
                    : t('wallet:securityDeposit.retrySameRequestBtn')}
                </button>
              </>
            ) : step === 'confirm' ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep('input')}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary disabled:opacity-50"
                >
                  {t('wallet:securityDeposit.editBtn')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExecute()}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                >
                  {busy
                    ? t('wallet:actions.submitting')
                    : modalMode === 'deposit'
                      ? t('wallet:securityDeposit.confirmDepositBtn')
                      : t('wallet:securityDeposit.confirmRefundBtn')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeModal}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
                >
                  {t('wallet:actions.cancel')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleContinueToConfirm}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                >
                  {t('wallet:securityDeposit.continueBtn')}
                </button>
              </>
            )}
          </div>
        }
      >
        <div className="space-y-3.5">
          {pendingAttempt?.unknownOutcome && (
            <div
              role="alert"
              className="rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2.5 text-[12.5px] font-semibold text-warning-strong"
            >
              {t('wallet:securityDeposit.discardUnknownNotice')}
            </div>
          )}

          {errorText && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
            >
              {errorText}
            </div>
          )}

          <div className="space-y-1 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2.5 text-[12px] text-ink-secondary">
            {modalMode === 'deposit' ? (
              <>
                <p>{t('wallet:securityDeposit.depositTransferNotice')}</p>
                {gapMinor > 0n && <p>{t('wallet:securityDeposit.partialNotice')}</p>}
                {pendingClaimsCount > 0 && (
                  <p className="font-semibold text-ink">
                    {t('wallet:securityDeposit.claimsSeparateNotice')}
                  </p>
                )}
              </>
            ) : (
              <>
                <p>{t('wallet:securityDeposit.refundDestinationNotice')}</p>
                {cooldownHours > 0 && (
                  <p className="font-semibold text-ink">
                    {t('wallet:securityDeposit.refundCooldownHint', { hours: cooldownHours })}
                  </p>
                )}
              </>
            )}
          </div>

          {pendingAttempt?.unknownOutcome ? (
            <div>
              <label
                htmlFor="sd-amount-locked"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('wallet:securityDeposit.amountLabel')} ({pendingAttempt.currencyCode})
              </label>
              <input
                id="sd-amount-locked"
                type="text"
                dir="ltr"
                readOnly
                value={pendingAttempt.amount}
                className="h-11 w-full rounded-[10px] border border-line bg-surface-subtle px-3 font-mono text-[14px] font-bold text-ink tabular-nums"
              />
            </div>
          ) : step === 'input' ? (
            <>
              <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                <div className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2">
                  <p className="text-ink-muted">
                    {modalMode === 'deposit'
                      ? t('wallet:securityDeposit.previewAvailableNow')
                      : t('wallet:securityDeposit.previewFreeNow')}
                  </p>
                  <p dir="ltr" className="mt-0.5 text-start font-mono font-bold text-ink tabular-nums">
                    {modalMode === 'deposit'
                      ? fmtSecurityMinor(walletAvailableMinor, currencyCode)
                      : fmtSecurityMinor(freeMinor, currencyCode)}
                  </p>
                </div>
                <div className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2">
                  <p className="text-ink-muted">
                    {modalMode === 'deposit'
                      ? t('wallet:securityDeposit.previewDepositNow')
                      : t('wallet:securityDeposit.previewRequiredKeep')}
                  </p>
                  <p dir="ltr" className="mt-0.5 text-start font-mono font-bold text-ink tabular-nums">
                    {modalMode === 'deposit'
                      ? fmtSecurityMinor(balanceMinor, currencyCode)
                      : requiredMinor !== null
                        ? fmtSecurityMinor(requiredMinor, currencyCode)
                        : '—'}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="sd-amount-input"
                    className="text-[12.5px] font-bold text-ink"
                  >
                    {t('wallet:securityDeposit.amountLabel')} ({currencyCode})
                  </label>
                  {modalMode === 'deposit' && gapMinor > 0n && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorText(null);
                        setAmountInput(minorToInputString(gapMinor));
                      }}
                      className="cursor-pointer text-[11.5px] font-bold text-primary-text hover:underline"
                    >
                      {t('wallet:securityDeposit.fillGapBtn', {
                        amount: fmtSecurityMinor(gapMinor, currencyCode),
                      })}
                    </button>
                  )}
                </div>
                <input
                  id="sd-amount-input"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  disabled={busy}
                  value={amountInput}
                  onChange={(e) => {
                    setErrorText(null);
                    setAmountInput(e.target.value);
                  }}
                  placeholder={t('wallet:securityDeposit.amountPlaceholder')}
                  className="h-11 w-full rounded-[10px] border border-line bg-surface px-3 font-mono text-[14px] font-semibold text-ink tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sd-reason-input"
                  className="mb-1 block text-[12.5px] font-bold text-ink"
                >
                  {t('wallet:securityDeposit.noteLabel')}
                </label>
                <input
                  id="sd-reason-input"
                  type="text"
                  maxLength={200}
                  disabled={busy}
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
                />
              </div>
            </>
          ) : null}

          {(previewValid || step === 'confirm') && (
            <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
              <p className="font-bold text-ink">{t('wallet:securityDeposit.previewTitle')}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">{t('wallet:securityDeposit.amountLabel')}</span>
                <span dir="ltr" className="font-mono font-bold text-primary-text tabular-nums">
                  {parsedMinor !== null ? fmtSecurityMinor(parsedMinor, currencyCode) : amountInput}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">{t('wallet:securityDeposit.previewWalletAfter')}</span>
                <span dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                  {expectedWalletAfter >= 0n
                    ? fmtSecurityMinor(expectedWalletAfter, currencyCode)
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">{t('wallet:securityDeposit.previewDepositAfter')}</span>
                <span dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                  {expectedDepositAfter >= 0n
                    ? fmtSecurityMinor(expectedDepositAfter, currencyCode)
                    : '—'}
                </span>
              </div>
              {modalMode === 'deposit' && requiredMinor !== null && (
                <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-1.5">
                  <span className="text-ink-muted">{t('wallet:securityDeposit.previewGapAfter')}</span>
                  <span dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                    {fmtSecurityMinor(expectedGapAfter, currencyCode)}
                  </span>
                </div>
              )}
              {reasonInput.trim() && !pendingAttempt?.unknownOutcome && (
                <p className="border-t border-line-subtle pt-1.5 text-[11.5px] text-ink-secondary">
                  {reasonInput.trim()}
                </p>
              )}
              <p className="text-[11px] text-ink-muted">
                {t('wallet:securityDeposit.previewNote')}
              </p>
            </div>
          )}
        </div>
      </CenteredModal>
    </>
  );
}
