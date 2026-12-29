import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShipperApiError, type RequestActorContext } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { shipperWalletApi } from '../api/walletApi.ts';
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
  isDefinitiveServerRejection,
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
  actor: RequestActorContext;
  refreshVersion?: number;
  onChanged?: () => void;
  onToast?: (kind: 'success' | 'error' | 'info', text: string) => void;
}

type LoadState = 'loading' | 'ready' | 'forbidden' | 'error';

function resolveStatusTone(status: SecurityDepositEligibilityStatus): StatusBadgeTone {
  switch (status) {
    case 'Eligible':
      return 'success';
    case 'InGracePeriod':
    case 'DepositRequired':
      return 'warning';
    case 'ReplenishmentOverdue':
      return 'danger';
    case 'Exempt':
      return 'neutral';
    case 'OptionalBadge':
      return 'info';
    case 'PolicyUnavailable':
    default:
      return 'warning';
  }
}

function translateSecurityDepositError(
  err: unknown,
  t: (key: string) => string,
): string {
  if (err instanceof ShipperApiError) {
    const code = err.code ?? '';
    const map: Record<string, string> = {
      'Finance.SecurityDeposit.LockedByOpenCase': 'wallet:securityDeposit.errors.lockedByOpenCase',
      'Finance.SecurityDeposit.OpenTripObligations': 'wallet:securityDeposit.errors.openTripObligations',
      'Finance.SecurityDeposit.UncoveredClaimReviewActive':
        'wallet:securityDeposit.errors.uncoveredClaimReviewActive',
      'Finance.SecurityDeposit.CooldownActive': 'wallet:securityDeposit.errors.cooldownActive',
      'Finance.SecurityDeposit.BelowRequiredMinimum':
        'wallet:securityDeposit.errors.belowRequiredMinimum',
      'Finance.SecurityDeposit.ModeNotSupportedInR1':
        'wallet:securityDeposit.errors.modeNotSupportedInR1',
      'Finance.Wallets.InsufficientSecurityDepositBalance':
        'wallet:securityDeposit.errors.insufficientDeposit',
      'Finance.Wallets.InsufficientAvailableBalance':
        'wallet:securityDeposit.errors.insufficientWallet',
    };
    if (code && map[code]) return t(map[code]);
    if (err.httpStatus === 403) return t('wallet:securityDeposit.depositForbiddenDesc');
    if (err.httpStatus === 408 || err.httpStatus === 429 || err.kind === 'apiUnavailable') {
      return t('wallet:securityDeposit.errors.unknownOutcome');
    }
    if (err.httpStatus !== undefined && err.httpStatus >= 500) {
      return t('wallet:securityDeposit.errors.unknownOutcome');
    }
    if (err.message && err.message !== err.kind) return err.message;
  }
  return t('wallet:securityDeposit.errors.unknownOutcome');
}

/**
 * Shipper-tailored Security Deposit card (T5.2–T5.4):
 * - Quiet compact strip when Exempt with zero prior balances or obligations.
 * - Single primary action per decision context; no duplicated gap amount in both banner & KPI tile.
 * - Progressive disclosure for secondary policy notes & cooldown details.
 * - Unified recovery CTA when an operation outcome is unconfirmed; locks amount on resume so PayloadHash stays identical.
 * - Deposit-only 403 clears deposit state without breaking authorized wallet features.
 */
export function SecurityDepositCard({
  currencyCode,
  actor,
  refreshVersion = 0,
  onChanged,
  onToast,
}: SecurityDepositCardProps) {
  const { t, i18n } = useTranslation(['wallet', 'common']);
  const lang: 'ar' | 'en' = i18n.language === 'en' ? 'en' : 'ar';

  const [summary, setSummary] = useState<MySecurityDepositSummaryDto | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showPolicyDetails, setShowPolicyDetails] = useState(false);

  const [modalMode, setModalMode] = useState<SecurityDepositActionMode | null>(null);
  const [modalStep, setModalStep] = useState<'form' | 'confirm'>('form');
  const [amountInput, setAmountInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [unknownOutcomeActive, setUnknownOutcomeActive] = useState(false);
  const [amountLockedForRetry, setAmountLockedForRetry] = useState(false);
  const [busy, setBusy] = useState(false);

  const [pendingDepositAttempt, setPendingDepositAttempt] =
    useState<PendingSecurityDepositAttempt | null>(() =>
      readPendingAttempt(actor.ownerAccountId, currencyCode, 'deposit'),
    );
  const [pendingRefundAttempt, setPendingRefundAttempt] =
    useState<PendingSecurityDepositAttempt | null>(() =>
      readPendingAttempt(actor.ownerAccountId, currencyCode, 'refund'),
    );

  const activeAttemptKeyRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const syncPendingFromStorage = useCallback(() => {
    setPendingDepositAttempt(readPendingAttempt(actor.ownerAccountId, currencyCode, 'deposit'));
    setPendingRefundAttempt(readPendingAttempt(actor.ownerAccountId, currencyCode, 'refund'));
  }, [actor.ownerAccountId, currencyCode]);

  const fetchSummary = useCallback(
    async (withLoadingState: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      if (withLoadingState) {
        setLoadState('loading');
      }
      try {
        const res = await shipperWalletApi.getMySecurityDeposit(
          currencyCode,
          actor,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setSummary(res);
        setLoadState('ready');
        setNowMs(Date.now());
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || controller.signal.aborted) return;
        if (err instanceof ShipperApiError && (err.httpStatus === 403 || err.kind === 'forbidden')) {
          setSummary(null);
          setLoadState('forbidden');
          return;
        }
        setSummary(null);
        setLoadState('error');
      }
    },
    [actor, currencyCode],
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const res = await shipperWalletApi.getMySecurityDeposit(
          currencyCode,
          actor,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setSummary(res);
        setLoadState('ready');
        setNowMs(Date.now());
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || controller.signal.aborted) return;
        if (err instanceof ShipperApiError && (err.httpStatus === 403 || err.kind === 'forbidden')) {
          setSummary(null);
          setLoadState('forbidden');
          return;
        }
        setSummary(null);
        setLoadState('error');
      }
    })();
    return () => {
      controller.abort();
    };
  }, [actor, currencyCode, refreshVersion]);

  const eligibilityStatus = useMemo(() => resolveEligibilityStatus(summary), [summary]);
  const dueIso = summary?.replenishDueAtUtc ?? null;

  useEffect(() => {
    if (!dueIso || loadState !== 'ready' || !summary?.needsReplenishment) return;
    const dueMs = new Date(dueIso).getTime();
    if (Number.isNaN(dueMs)) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= dueMs) {
        void fetchSummary(false);
      }
    }, dueMs - Date.now() > 0 ? 30_000 : 15_000);

    return () => window.clearInterval(timer);
  }, [dueIso, fetchSummary, loadState, summary?.needsReplenishment]);

  const policy = summary?.effectivePolicy ?? null;
  const requiredAmount = policy?.enforcementMode === 'FixedRequired' ? (policy.requiredAmount ?? 0) : 0;
  const balanceMinor = numberToMinor(summary?.securityDepositBalance ?? 0);
  const lockedMinor = numberToMinor(summary?.securityDepositLockedAmount ?? 0);
  const freeMinor = numberToMinor(summary?.securityDepositFreeBalance ?? 0);
  const availableMinor = numberToMinor(summary?.availableBalance ?? 0);
  const requiredMinor = numberToMinor(requiredAmount);
  const gapMinor = numberToMinor(summary?.replenishmentGapAmount ?? 0);
  const openCasesCount = summary?.openCasesCount ?? 0;
  const pendingUncoveredCount = summary?.pendingUncoveredClaimsCount ?? 0;
  const pendingUncoveredTotal = summary?.pendingUncoveredClaimsTotal ?? 0;
  const hasCooldown = (policy?.cooldownReleaseHours ?? 0) > 0;

  const isQuietExempt =
    loadState === 'ready' &&
    eligibilityStatus === 'Exempt' &&
    balanceMinor === 0n &&
    lockedMinor === 0n &&
    openCasesCount === 0 &&
    pendingUncoveredCount === 0;

  const unresolvedUnknownAttempt = useMemo(() => {
    if (pendingDepositAttempt?.unknownOutcome) return pendingDepositAttempt;
    if (pendingRefundAttempt?.unknownOutcome) return pendingRefundAttempt;
    return null;
  }, [pendingDepositAttempt, pendingRefundAttempt]);

  const hasAnyUnknownAttempt = Boolean(unresolvedUnknownAttempt);

  const parsedInputMinor = useMemo(() => parseDecimalToMinor(amountInput), [amountInput]);
  const previewNewAvailableMinor =
    modalMode && parsedInputMinor !== null
      ? modalMode === 'deposit'
        ? availableMinor - parsedInputMinor
        : availableMinor + parsedInputMinor
      : availableMinor;
  const previewNewDepositMinor =
    modalMode && parsedInputMinor !== null
      ? modalMode === 'deposit'
        ? balanceMinor + parsedInputMinor
        : balanceMinor - parsedInputMinor
      : balanceMinor;

  const canOpenDeposit =
    loadState === 'ready' &&
    eligibilityStatus !== 'PolicyUnavailable' &&
    policy?.enforcementMode !== 'ProgressiveReserve' &&
    (!hasAnyUnknownAttempt || unresolvedUnknownAttempt?.mode === 'deposit');

  const canOpenRefund =
    loadState === 'ready' &&
    freeMinor > 0n &&
    lockedMinor === 0n &&
    openCasesCount === 0 &&
    pendingUncoveredCount === 0 &&
    policy?.enforcementMode !== 'ProgressiveReserve' &&
    (!hasAnyUnknownAttempt || unresolvedUnknownAttempt?.mode === 'refund');

  const openModal = (mode: SecurityDepositActionMode, resumeAttempt?: PendingSecurityDepositAttempt | null) => {
    const existing = resumeAttempt ?? readPendingAttempt(actor.ownerAccountId, currencyCode, mode);
    setModalMode(mode);
    setModalStep('form');
    setErrorText(null);
    setReasonInput('');

    if (existing) {
      activeAttemptKeyRef.current = existing.idempotencyKey;
      setAmountInput(existing.amount);
      setUnknownOutcomeActive(existing.unknownOutcome);
      setAmountLockedForRetry(existing.unknownOutcome);
      return;
    }

    activeAttemptKeyRef.current = createLogicalIdempotencyKey();
    setUnknownOutcomeActive(false);
    setAmountLockedForRetry(false);
    if (mode === 'deposit' && gapMinor > 0n) {
      setAmountInput(minorToInputString(gapMinor));
    } else {
      setAmountInput('');
    }
  };

  const closeModal = () => {
    if (busy) return;
    setModalMode(null);
    setModalStep('form');
    setErrorText(null);
    setAmountLockedForRetry(false);
    syncPendingFromStorage();
  };

  const handleProceedToConfirm = () => {
    setErrorText(null);
    if (!modalMode) return;
    const minor = parseDecimalToMinor(amountInput);
    if (minor === null || minor <= 0n) {
      setErrorText(t('wallet:securityDeposit.validation.amountPositive'));
      return;
    }
    if (modalMode === 'deposit' && minor > availableMinor) {
      setErrorText(
        t('wallet:securityDeposit.validation.insufficientWallet', {
          available: fmtSecurityMinor(availableMinor, currencyCode),
        }),
      );
      return;
    }
    if (modalMode === 'refund') {
      if (minor > freeMinor) {
        setErrorText(
          t('wallet:securityDeposit.validation.exceedsFreeDeposit', {
            free: fmtSecurityMinor(freeMinor, currencyCode),
          }),
        );
        return;
      }
      if (
        policy?.enforcementMode === 'FixedRequired' &&
        requiredMinor > 0n &&
        balanceMinor - minor < requiredMinor
      ) {
        setErrorText(
          t('wallet:securityDeposit.validation.belowRequiredMinimum', {
            required: fmtSecurityMinor(requiredMinor, currencyCode),
          }),
        );
        return;
      }
    }
    setModalStep('confirm');
  };

  const handleSubmitConfirmed = async () => {
    if (!modalMode || busy) return;
    const minor = parseDecimalToMinor(amountInput);
    if (minor === null || minor <= 0n) {
      setModalStep('form');
      setErrorText(t('wallet:securityDeposit.validation.amountPositive'));
      return;
    }

    const amountStr = minorToInputString(minor);
    const idempotencyKey = activeAttemptKeyRef.current || createLogicalIdempotencyKey();
    activeAttemptKeyRef.current = idempotencyKey;

    const pendingRecord: PendingSecurityDepositAttempt = {
      idempotencyKey,
      mode: modalMode,
      currencyCode: currencyCode.toUpperCase(),
      amount: amountStr,
      unknownOutcome: false,
      createdAtUtc: new Date().toISOString(),
    };
    savePendingAttempt(actor.ownerAccountId, pendingRecord);
    syncPendingFromStorage();

    setBusy(true);
    setErrorText(null);
    setUnknownOutcomeActive(false);

    try {
      // Notes/reason are excluded from DoubleEntryLedgerService.ComputeRequestHash,
      // so omitting reason from browser storage never causes PayloadHash mismatch on retry.
      const payload = {
        currencyCode,
        amount: minorToNumber(minor),
        reason: reasonInput.trim() || undefined,
        idempotencyKey,
      };
      const updated =
        modalMode === 'deposit'
          ? await shipperWalletApi.depositSecurityDeposit(payload, actor)
          : await shipperWalletApi.refundSecurityDeposit(payload, actor);

      clearPendingAttempt(actor.ownerAccountId, currencyCode, modalMode);
      activeAttemptKeyRef.current = null;
      syncPendingFromStorage();
      setSummary(updated);
      setLoadState('ready');
      setModalMode(null);
      setModalStep('form');
      setAmountInput('');
      setReasonInput('');
      setUnknownOutcomeActive(false);
      setAmountLockedForRetry(false);
      onToast?.(
        'success',
        modalMode === 'deposit'
          ? t('wallet:securityDeposit.depositSuccess')
          : t('wallet:securityDeposit.refundSuccess'),
      );
      onChanged?.();
    } catch (err) {
      const message = translateSecurityDepositError(err, t);
      if (isDefinitiveServerRejection(err)) {
        clearPendingAttempt(actor.ownerAccountId, currencyCode, modalMode);
        activeAttemptKeyRef.current = null;
        setUnknownOutcomeActive(false);
        setAmountLockedForRetry(false);
        setModalStep('form');
      } else {
        savePendingAttempt(actor.ownerAccountId, {
          ...pendingRecord,
          unknownOutcome: true,
        });
        setUnknownOutcomeActive(true);
        setAmountLockedForRetry(true);
        setModalStep('form');
      }
      syncPendingFromStorage();
      setErrorText(message);
    } finally {
      setBusy(false);
    }
  };

  const remaining = dueIso ? formatRemainingDuration(dueIso, nowMs, lang) : null;

  if (loadState === 'loading' && !summary) {
    return (
      <div className="h-20 animate-pulse rounded-[16px] border border-line-subtle bg-surface p-5" />
    );
  }

  if (loadState === 'forbidden') {
    return (
      <section
        id="security-deposit-section"
        className="flex flex-wrap items-center gap-3 rounded-[16px] border border-line-subtle bg-surface px-5 py-3.5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-ink-muted">
          <AppIcon name="lock" size="sm" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-bold text-ink">
            {t('wallet:securityDeposit.title')}
          </h2>
          <p className="text-[12px] text-ink-muted">
            {t('wallet:securityDeposit.depositForbiddenDesc')}
          </p>
        </div>
      </section>
    );
  }

  if (loadState === 'error') {
    return (
      <section
        id="security-deposit-section"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-warning-border bg-warning-soft/50 px-5 py-3.5"
      >
        <div className="flex items-start gap-2.5">
          <AppIcon name="alertTriangle" size="sm" className="mt-0.5 text-warning-strong" />
          <div>
            <h2 className="text-[14px] font-bold text-ink">
              {t('wallet:securityDeposit.title')}
            </h2>
            <p className="text-[12px] text-ink-secondary">
              {t('wallet:securityDeposit.loadErrorDesc')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchSummary(true)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink transition hover:border-primary/50"
        >
          <AppIcon name="refresh" size="xs" />
          <span>{t('wallet:securityDeposit.retryBtn')}</span>
        </button>
      </section>
    );
  }

  // Quiet single-line strip for Exempt shippers with zero prior balances or obligations.
  if (isQuietExempt) {
    return (
      <section
        id="security-deposit-section"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface px-5 py-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-ink-muted">
            <AppIcon name="shieldCheck" size="sm" />
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h2 className="text-[14px] font-bold text-ink">
              {t('wallet:securityDeposit.title')}
            </h2>
            <StatusBadge
              label={t('wallet:securityDeposit.statuses.Exempt')}
              tone="neutral"
            />
            <span className="text-[12px] text-ink-muted">
              {t('wallet:securityDeposit.exemptQuietNote')}
            </span>
          </div>
        </div>
      </section>
    );
  }

  // Show a single primary CTA in the header ONLY when no unconfirmed operation banner owns the primary action.
  const headerPrimaryAction = hasAnyUnknownAttempt
    ? null
    : canOpenDeposit && gapMinor > 0n
      ? (
          <button
            type="button"
            onClick={() => openModal('deposit')}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent transition hover:bg-primary-hover active:scale-[0.98]"
          >
            <AppIcon name="plus" size="xs" />
            <span>{t('wallet:securityDeposit.completeDepositBtn')}</span>
          </button>
        )
      : canOpenDeposit && eligibilityStatus !== 'Exempt'
        ? (
            <button
              type="button"
              onClick={() => openModal('deposit')}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink transition hover:border-primary/50 hover:text-primary-text active:scale-[0.98]"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('wallet:securityDeposit.depositBtn')}</span>
            </button>
          )
        : null;

  const secondaryDetailsText =
    eligibilityStatus === 'Exempt'
      ? t('wallet:securityDeposit.exemptWithBalanceNote')
      : eligibilityStatus === 'OptionalBadge'
        ? t('wallet:securityDeposit.optionalSubtitle')
        : eligibilityStatus === 'PolicyUnavailable'
          ? t('wallet:securityDeposit.policyUnavailableSubtitle')
          : t('wallet:securityDeposit.subtitle');

  // Show locked tile only when > 0 to avoid cluttering normal healthy/required cards.
  const kpiColsClass =
    policy?.enforcementMode === 'FixedRequired' && lockedMinor > 0n
      ? 'grid-cols-2 lg:grid-cols-4'
      : policy?.enforcementMode === 'FixedRequired'
        ? 'grid-cols-2 sm:grid-cols-3'
        : lockedMinor > 0n
          ? 'grid-cols-2 sm:grid-cols-3'
          : 'grid-cols-2';

  return (
    <>
      <section
        id="security-deposit-section"
        className="space-y-3 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AppIcon name="shieldCheck" size="sm" className="text-primary-text" />
            <h2 className="text-[15px] font-bold text-ink">
              {t('wallet:securityDeposit.title')}
            </h2>
            <StatusBadge
              label={t(`wallet:securityDeposit.statuses.${eligibilityStatus}`)}
              tone={resolveStatusTone(eligibilityStatus)}
            />
            {eligibilityStatus !== 'PolicyUnavailable' && (
              <button
                type="button"
                aria-expanded={showPolicyDetails}
                onClick={() => setShowPolicyDetails((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted transition hover:bg-surface-subtle hover:text-ink"
              >
                <span>{t('wallet:securityDeposit.detailsToggle')}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headerPrimaryAction}
            {!hasAnyUnknownAttempt && (canOpenRefund || freeMinor > 0n) && (
              <button
                type="button"
                disabled={!canOpenRefund}
                onClick={() => openModal('refund')}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 text-[12.5px] font-bold text-ink-secondary transition hover:border-line hover:text-ink active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="lock" size="xs" />
                <span>{t('wallet:securityDeposit.refundBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Progressive disclosure for secondary policy description */}
        {showPolicyDetails && eligibilityStatus !== 'PolicyUnavailable' && (
          <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] text-ink-secondary">
            {secondaryDetailsText}
          </p>
        )}

        {/* Unified unconfirmed-operation recovery banner (owns the single primary CTA while unresolved) */}
        {unresolvedUnknownAttempt && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] text-warning-strong"
          >
            <div className="flex min-w-0 items-start gap-2">
              <AppIcon name="alertTriangle" size="xs" className="mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold">
                  {t('wallet:securityDeposit.pendingOutcomeBannerTitle')}
                </p>
                <p className="text-[12px]">
                  {t('wallet:securityDeposit.pendingOutcomeBannerDesc', {
                    amount: `${unresolvedUnknownAttempt.amount} ${unresolvedUnknownAttempt.currencyCode}`,
                  })}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openModal(unresolvedUnknownAttempt.mode, unresolvedUnknownAttempt)}
                className="inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent transition hover:bg-primary-hover active:scale-[0.98]"
              >
                {t('wallet:securityDeposit.resumePendingBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  void fetchSummary(false);
                  onToast?.('info', t('wallet:securityDeposit.verifyBalanceHint'));
                }}
                className="inline-flex h-8 cursor-pointer items-center rounded-[8px] px-2 text-[12px] font-semibold text-warning-strong hover:underline"
              >
                {t('wallet:securityDeposit.recheckStatusBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Policy unavailable neutral state (Fail-Closed — zero fake 0s) */}
        {eligibilityStatus === 'PolicyUnavailable' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft/60 px-3.5 py-2.5 text-[12.5px] text-ink-secondary">
            <div className="flex items-start gap-2">
              <AppIcon name="info" size="xs" className="mt-0.5 shrink-0 text-warning-strong" />
              <span>{t('wallet:securityDeposit.policyUnavailableBody')}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchSummary(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('wallet:securityDeposit.retryBtn')}</span>
            </button>
          </div>
        )}

        {/* Single consolidated gap + deadline banner (gap is NOT duplicated in a 5th KPI tile) */}
        {eligibilityStatus !== 'PolicyUnavailable' &&
          (eligibilityStatus === 'InGracePeriod' ||
            eligibilityStatus === 'DepositRequired' ||
            eligibilityStatus === 'ReplenishmentOverdue') && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 text-[12.5px] font-semibold ${
                eligibilityStatus === 'ReplenishmentOverdue'
                  ? 'border-danger-border bg-danger-soft text-danger-strong'
                  : 'border-warning-border bg-warning-soft text-warning-strong'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <AppIcon name="shieldWarning" size="xs" className="shrink-0" />
                <span>
                  {eligibilityStatus === 'ReplenishmentOverdue'
                    ? t('wallet:securityDeposit.overdueBanner', {
                        amount: fmtSecurityMoney(summary?.replenishmentGapAmount ?? 0, currencyCode),
                      })
                    : eligibilityStatus === 'DepositRequired'
                      ? t('wallet:securityDeposit.depositRequiredBanner', {
                          amount: fmtSecurityMoney(summary?.replenishmentGapAmount ?? 0, currencyCode),
                        })
                      : t('wallet:securityDeposit.graceBanner', {
                          amount: fmtSecurityMoney(summary?.replenishmentGapAmount ?? 0, currencyCode),
                        })}
                </span>
              </div>
              {dueIso && remaining && (
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  <span className="rounded-full bg-surface/85 px-2 py-0.5 font-bold text-ink">
                    {remaining.label}
                  </span>
                  <strong dir={lang === 'ar' ? 'rtl' : 'ltr'} className="font-mono font-bold tabular-nums">
                    {formatDeadlineDateTime(dueIso, lang)}
                  </strong>
                </div>
              )}
            </div>
          )}

        {/* Compact, non-redundant KPI grid */}
        {eligibilityStatus !== 'PolicyUnavailable' && (
          <div className={`grid gap-2.5 ${kpiColsClass}`}>
            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t('wallet:securityDeposit.totalBalance')}
              </p>
              <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                <span dir="ltr">{fmtSecurityMoney(summary?.securityDepositBalance ?? 0, currencyCode)}</span>
              </p>
            </div>

            {policy?.enforcementMode === 'FixedRequired' && (
              <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('wallet:securityDeposit.requiredAmount')}
                </p>
                <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                  <span dir="ltr">{fmtSecurityMoney(requiredAmount, currencyCode)}</span>
                </p>
              </div>
            )}

            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t('wallet:securityDeposit.freeAmount')}
              </p>
              <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                <span dir="ltr">{fmtSecurityMoney(summary?.securityDepositFreeBalance ?? 0, currencyCode)}</span>
              </p>
            </div>

            {lockedMinor > 0n && (
              <div className="rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5">
                <p className="text-[11.5px] font-semibold text-warning-strong">
                  {t('wallet:securityDeposit.lockedAmount')}
                </p>
                <p className="mt-0.5 text-start font-mono text-[15px] font-bold text-ink tabular-nums">
                  <span dir="ltr">{fmtSecurityMoney(summary?.securityDepositLockedAmount ?? 0, currencyCode)}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {/* Violator-side uncovered obligations — strictly separated from shipper-owed compensations */}
        {pendingUncoveredCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-danger-border bg-danger-soft/60 px-3.5 py-2 text-[12px]">
            <div className="min-w-0">
              <span className="font-bold text-danger-strong">
                {t('wallet:securityDeposit.accountObligationsTitle', { count: pendingUncoveredCount })}
              </span>
              <p className="text-[11.5px] text-ink-muted">
                {t('wallet:securityDeposit.accountObligationsHint')}
              </p>
            </div>
            <span dir="ltr" className="font-mono font-bold text-danger-strong tabular-nums">
              {fmtSecurityMoney(pendingUncoveredTotal, currencyCode)}
            </span>
          </div>
        )}
      </section>

      <CenteredModal
        open={Boolean(modalMode)}
        size="md"
        title={
          modalMode === 'deposit'
            ? t('wallet:securityDeposit.depositModalTitle')
            : t('wallet:securityDeposit.refundModalTitle')
        }
        closeAriaLabel={t('wallet:actions.closeAria')}
        onClose={closeModal}
        footer={
          modalStep === 'form' ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleProceedToConfirm}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent active:scale-[0.98] disabled:opacity-50"
              >
                {t('wallet:securityDeposit.reviewStepBtn')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={closeModal}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
              >
                {t('wallet:actions.cancel')}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSubmitConfirmed()}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent active:scale-[0.98] disabled:opacity-50"
              >
                {busy
                  ? t('wallet:actions.submitting')
                  : modalMode === 'deposit'
                    ? t('wallet:securityDeposit.confirmDepositBtn')
                    : t('wallet:securityDeposit.confirmRefundBtn')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setModalStep('form')}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
              >
                {t('wallet:securityDeposit.backStepBtn')}
              </button>
            </div>
          )
        }
      >
        <div className="space-y-3">
          {errorText && (
            <div
              role="alert"
              className={`rounded-[10px] border px-3 py-2 text-[12.5px] font-semibold ${
                unknownOutcomeActive
                  ? 'border-warning-border bg-warning-soft text-warning-strong'
                  : 'border-danger-border bg-danger-soft text-danger-strong'
              }`}
            >
              {errorText}
            </div>
          )}

          {modalMode === 'refund' && hasCooldown && (
            <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] text-ink-muted">
              {t('wallet:securityDeposit.cooldownNote', {
                hours: policy?.cooldownReleaseHours ?? 0,
              })}
            </p>
          )}

          {modalStep === 'form' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12.5px] text-ink-secondary">
                <span>
                  {modalMode === 'deposit'
                    ? t('wallet:balances.available')
                    : t('wallet:securityDeposit.freeAmount')}
                </span>
                <strong dir="ltr" className="font-mono text-ink tabular-nums">
                  {modalMode === 'deposit'
                    ? fmtSecurityMinor(availableMinor, currencyCode)
                    : fmtSecurityMinor(freeMinor, currencyCode)}
                </strong>
              </div>

              <div>
                <label
                  htmlFor="shipper-sd-amount-input"
                  className="mb-1 block text-[12.5px] font-bold text-ink"
                >
                  {t('wallet:securityDeposit.amountLabel')} ({currencyCode})
                </label>
                <input
                  id="shipper-sd-amount-input"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  readOnly={amountLockedForRetry}
                  onChange={(e) => {
                    if (!amountLockedForRetry) setAmountInput(e.target.value);
                  }}
                  disabled={busy}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface px-3 font-mono text-[13px] text-ink tabular-nums read-only:bg-surface-subtle read-only:text-ink-secondary"
                />
                {amountLockedForRetry && (
                  <p className="mt-1 text-[11.5px] text-warning-strong">
                    {t('wallet:securityDeposit.retryAmountLockedHint')}
                  </p>
                )}
              </div>

              {parsedInputMinor !== null && parsedInputMinor > 0n && (
                <div className="space-y-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">
                      {t('wallet:securityDeposit.previewNewAvailable')}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                      {fmtSecurityMinor(previewNewAvailableMinor, currencyCode)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">
                      {t('wallet:securityDeposit.previewNewDeposit')}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                      {fmtSecurityMinor(previewNewDepositMinor, currencyCode)}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="shipper-sd-note-input"
                  className="mb-1 block text-[12.5px] font-bold text-ink"
                >
                  {t('wallet:securityDeposit.noteLabel')}
                </label>
                <input
                  id="shipper-sd-note-input"
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  disabled={busy}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
                />
              </div>
            </>
          ) : (
            <div className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-4 text-[13px]">
              <p className="font-bold text-ink">
                {modalMode === 'deposit'
                  ? t('wallet:securityDeposit.confirmDepositSummary')
                  : t('wallet:securityDeposit.confirmRefundSummary')}
              </p>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">{t('wallet:securityDeposit.amountLabel')}</span>
                <strong dir="ltr" className="font-mono text-ink tabular-nums">
                  {parsedInputMinor !== null ? fmtSecurityMinor(parsedInputMinor, currencyCode) : '—'}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">
                  {t('wallet:securityDeposit.previewNewAvailable')}
                </span>
                <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                  {fmtSecurityMinor(previewNewAvailableMinor, currencyCode)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">
                  {t('wallet:securityDeposit.previewNewDeposit')}
                </span>
                <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                  {fmtSecurityMinor(previewNewDepositMinor, currencyCode)}
                </span>
              </div>
            </div>
          )}
        </div>
      </CenteredModal>
    </>
  );
}
