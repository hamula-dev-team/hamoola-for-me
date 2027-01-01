import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PartnerApiError,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../../shared/keyboard/useEscapeLayer.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { withdrawMarketplaceBid } from '../api/marketplaceApi.ts';
import type { BidDto } from '../types/marketplace.types.ts';
import { formatMoneyAmount, type UiLang } from '../utils/marketplaceFormatting.ts';

export interface WithdrawBidModalProps {
  bid: BidDto | null;
  lang: UiLang;
  actor: PartnerActorHeadersContext;
  onClose: () => void;
  onWithdrawn: (updated: BidDto) => void;
  onConflictRefresh?: () => void;
}

export function WithdrawBidModal({
  bid,
  lang,
  actor,
  onClose,
  onWithdrawn,
  onConflictRefresh,
}: WithdrawBidModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const [withdrawalReason, setWithdrawalReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const open = Boolean(bid);
  useActiveWorkScope(open, 'partner-withdraw-bid');
  useEscapeLayer({
    active: open,
    canDismiss: !submitting,
    onDismiss: onClose,
  });
  useFocusRestore(open);

  if (!bid) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const updated = await withdrawMarketplaceBid(
        bid.bidId,
        {
          bidVersion: bid.bidVersion,
          withdrawalReason: withdrawalReason.trim() || null,
        },
        actor,
      );
      onWithdrawn(updated);
    } catch (err) {
      if (err instanceof PartnerApiError) {
        if (err.kind === 'conflict') {
          onConflictRefresh?.();
        }
        setErrorMessage(err.message || t(`common:errors.${err.kind}`));
      } else {
        setErrorMessage(t('common:errors.apiUnavailable'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('marketplace:bidding.withdrawTitle')}
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="partner-modal-panel w-full max-w-md overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-bold text-ink">
              {t('marketplace:bidding.withdrawTitle')}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-semibold text-ink-muted">
              <span dir="ltr" className="font-bold text-ink tabular-nums">
                {formatMoneyAmount(bid.offeredAmount, bid.loadCurrency, lang)}
              </span>{' '}
              •{' '}
              <span dir="ltr" className="font-mono">
                v{bid.bidVersion}
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('common:actions.close')}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </header>

        <form onSubmit={handleConfirm} className="space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft p-3 text-[13px] font-semibold text-warning-strong">
            <AppIcon
              name="shieldWarning"
              size="sm"
              className="mt-0.5 shrink-0"
            />
            <span>{t('marketplace:bidding.withdrawConfirmText')}</span>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[13px] font-semibold text-danger-strong"
            >
              <AppIcon
                name="alertTriangle"
                size="sm"
                className="mt-0.5 shrink-0"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="withdraw-bid-reason"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.withdrawalReason')}
            </label>
            <input
              id="withdraw-bid-reason"
              type="text"
              autoFocus
              maxLength={250}
              disabled={submitting}
              value={withdrawalReason}
              onChange={(e) => setWithdrawalReason(e.target.value)}
              placeholder={t('marketplace:bidding.withdrawalReasonPlaceholder')}
              className="partner-input px-3.5 text-[13.5px]"
            />
          </div>

          <footer className="flex flex-wrap items-center justify-center gap-2.5 border-t border-line-subtle pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-ink disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-danger px-5 text-[13.5px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-60"
            >
              <span>
                {submitting
                  ? t('marketplace:bidding.submitting')
                  : t('marketplace:bidding.withdrawAction')}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
