import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PartnerApiError,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { partnerWalletApi } from '../api/walletApi.ts';
import type { MySecurityDepositSummaryDto } from '../types/wallet.types.ts';

interface SecurityDepositCardProps {
  currencyCode: string;
  actor: PartnerActorHeadersContext;
  onChanged?: () => void;
  onToast?: (kind: 'success' | 'error' | 'info', text: string) => void;
}

function fmtMoney(amount: number, currency: string): string {
  const digits = currency === 'YER' ? 0 : 2;
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${currency}`;
}

/** Dedicated PartnerWeb card displaying Operational Security Deposit (separate from Freight Escrow & Available). */
export function SecurityDepositCard({
  currencyCode,
  actor,
  onChanged,
  onToast,
}: SecurityDepositCardProps) {
  const { t } = useTranslation(['wallet', 'common']);
  const [summary, setSummary] = useState<MySecurityDepositSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalMode, setModalMode] = useState<'deposit' | 'refund' | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
        if (!cancelled) setSummary(res);
      } catch {
        if (!cancelled) setSummary(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchSummary();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [actor, currencyCode]);

  const handleSubmit = async () => {
    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorText(t('wallet:validation.amountPositive'));
      return;
    }

    setBusy(true);
    setErrorText(null);
    try {
      const idempotencyKey = `${modalMode}-${Date.now()}`;
      const updated =
        modalMode === 'deposit'
          ? await partnerWalletApi.depositSecurityDeposit(
              { currencyCode, amount, reason: reasonInput.trim() || undefined, idempotencyKey },
              actor,
            )
          : await partnerWalletApi.refundSecurityDeposit(
              { currencyCode, amount, reason: reasonInput.trim() || undefined, idempotencyKey },
              actor,
            );
      setSummary(updated);
      setModalMode(null);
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
      setErrorText(
        err instanceof PartnerApiError && err.message
          ? err.message
          : t('wallet:errors.topupFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="h-32 animate-pulse rounded-[18px] border border-line-subtle bg-surface p-5" />
    );
  }

  const modeKey = summary?.effectivePolicy?.enforcementMode ?? 'NoPolicy';
  const hasGap = Boolean(summary?.needsReplenishment);
  const hasShortfall = (summary?.securityDepositShortfallAmount ?? 0) > 0;
  const hasLocked = (summary?.securityDepositLockedAmount ?? 0) > 0;

  return (
    <>
      <section className="space-y-3 rounded-[18px] border border-line-subtle bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <AppIcon name="shield-check" size="sm" className="text-primary-text" />
              <h2 className="text-[15px] font-bold text-ink">
                {t('wallet:securityDeposit.title')}
              </h2>
              <StatusBadge
                label={t(`wallet:securityDeposit.modes.${modeKey}`)}
                tone={
                  modeKey === 'FixedRequired' || modeKey === 'ProgressiveReserve'
                    ? 'info'
                    : modeKey === 'Exempt'
                      ? 'neutral'
                      : 'warning'
                }
              />
            </div>
            <p className="text-[12.5px] text-ink-muted">
              {t('wallet:securityDeposit.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setErrorText(null);
                setAmountInput('');
                setModalMode('deposit');
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink transition hover:border-primary/50 hover:text-primary-text"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('wallet:securityDeposit.depositBtn')}</span>
            </button>
            <button
              type="button"
              disabled={(summary?.securityDepositFreeBalance ?? 0) <= 0 || hasLocked || hasShortfall}
              onClick={() => {
                setErrorText(null);
                setAmountInput('');
                setModalMode('refund');
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 text-[12.5px] font-bold text-ink-secondary transition hover:border-line hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AppIcon name="lock" size="xs" />
              <span>{t('wallet:securityDeposit.refundBtn')}</span>
            </button>
          </div>
        </div>

        {hasGap && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
            <div className="flex items-center gap-2">
              <AppIcon name="shieldWarning" size="xs" />
              <span>
                {hasShortfall
                  ? t('wallet:securityDeposit.shortfallBanner', {
                      amount: fmtMoney(summary?.securityDepositShortfallAmount ?? 0, currencyCode),
                    })
                  : t('wallet:securityDeposit.replenishBanner', {
                      amount: fmtMoney(summary?.replenishmentGapAmount ?? 0, currencyCode),
                    })}
              </span>
            </div>
            {summary?.replenishDueAtUtc && (
              <span dir="ltr" className="font-mono text-[11.5px] tabular-nums">
                {new Date(summary.replenishDueAtUtc).toLocaleDateString()}
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-ink-muted">
              {t('wallet:securityDeposit.totalBalance')}
            </p>
            <p dir="ltr" className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
              {fmtMoney(summary?.securityDepositBalance ?? 0, currencyCode)}
            </p>
          </div>
          <div
            className={`rounded-[12px] border p-3 ${
              hasLocked
                ? 'border-warning-border bg-warning-soft'
                : 'border-line-subtle bg-surface-subtle'
            }`}
          >
            <p className="text-[11.5px] font-semibold text-ink-muted">
              {t('wallet:securityDeposit.lockedAmount')}
            </p>
            <p dir="ltr" className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
              {fmtMoney(summary?.securityDepositLockedAmount ?? 0, currencyCode)}
            </p>
          </div>
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-ink-muted">
              {t('wallet:securityDeposit.freeAmount')}
            </p>
            <p dir="ltr" className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
              {fmtMoney(summary?.securityDepositFreeBalance ?? 0, currencyCode)}
            </p>
          </div>
          <div
            className={`rounded-[12px] border p-3 ${
              hasShortfall
                ? 'border-danger-border bg-danger-subtle'
                : 'border-line-subtle bg-surface-subtle'
            }`}
          >
            <p className="text-[11.5px] font-semibold text-ink-muted">
              {summary?.effectivePolicy?.requiredAmount != null
                ? t('wallet:securityDeposit.requiredAmount')
                : t('wallet:securityDeposit.shortfallAmount')}
            </p>
            <p dir="ltr" className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
              {summary?.effectivePolicy?.requiredAmount != null
                ? fmtMoney(summary.effectivePolicy.requiredAmount, currencyCode)
                : fmtMoney(summary?.securityDepositShortfallAmount ?? 0, currencyCode)}
            </p>
          </div>
        </div>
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
        onClose={() => setModalMode(null)}
        footer={
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubmit()}
              className="inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent disabled:opacity-50"
            >
              {busy
                ? t('wallet:actions.submitting')
                : modalMode === 'deposit'
                  ? t('wallet:securityDeposit.depositBtn')
                  : t('wallet:securityDeposit.refundBtn')}
            </button>
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
            >
              {t('wallet:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {errorText && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {errorText}
            </div>
          )}
          <div className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12.5px] text-ink-secondary">
            {modalMode === 'deposit'
              ? `${t('wallet:balances.available')}: ${fmtMoney(summary?.availableBalance ?? 0, currencyCode)}`
              : `${t('wallet:securityDeposit.freeAmount')}: ${fmtMoney(summary?.securityDepositFreeBalance ?? 0, currencyCode)}`}
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-bold text-ink">
              {t('wallet:securityDeposit.amountLabel')} ({currencyCode})
            </label>
            <input
              type="number"
              min="1"
              dir="ltr"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-line bg-surface px-3 font-mono text-[13px] text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-bold text-ink">
              {t('wallet:securityDeposit.noteLabel')}
            </label>
            <input
              type="text"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
            />
          </div>
        </div>
      </CenteredModal>
    </>
  );
}
