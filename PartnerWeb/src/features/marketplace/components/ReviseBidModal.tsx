import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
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
import { reviseMarketplaceBid } from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type { BidDto } from '../types/marketplace.types.ts';
import type { UiLang } from '../utils/marketplaceFormatting.ts';
import {
  buildSecurityDepositWalletUrl,
  resolveSecurityDepositBlockInfo,
} from '../utils/securityDepositErrors.ts';

export interface ReviseBidModalProps {
  bid: BidDto | null;
  lang: UiLang;
  catalogs: PartnerCatalogBundle | null;
  actor: PartnerActorHeadersContext;
  onClose: () => void;
  onRevised: (updated: BidDto) => void;
  onConflictRefresh?: () => void;
}

type ReviseFormError = {
  field: 'offeredAmount' | 'proposedTruckTypeId' | 'server';
  message: string;
  securityDepositCanFund?: boolean;
  securityDepositBlocked?: boolean;
  securityDepositUnavailable?: boolean;
} | null;

export function ReviseBidModal({
  bid,
  lang,
  catalogs,
  actor,
  onClose,
  onRevised,
  onConflictRefresh,
}: ReviseBidModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const location = useLocation();
  const [offeredAmount, setOfferedAmount] = useState(
    bid ? String(bid.offeredAmount) : '',
  );
  const [proposedTruckTypeId, setProposedTruckTypeId] = useState(
    bid?.proposedTruckTypeId ?? '',
  );
  const [proposedBodyTypeId, setProposedBodyTypeId] = useState(
    bid?.proposedBodyTypeId ?? '',
  );
  const [proposedTrailerTypeId, setProposedTrailerTypeId] = useState(
    bid?.proposedTrailerTypeId ?? '',
  );
  const [proposedVehicleSummary, setProposedVehicleSummary] = useState(
    bid?.proposedVehicleSummary ?? '',
  );
  const [driverNotes, setDriverNotes] = useState(bid?.driverNotes ?? '');
  const [changeReason, setChangeReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<ReviseFormError>(null);
  const [retriedCommissionRate, setRetriedCommissionRate] = useState<number | null>(null);
  const [retryingCommission, setRetryingCommission] = useState(false);

  const open = Boolean(bid);
  useActiveWorkScope(open, 'partner-revise-bid');
  const commissionRate =
    typeof retriedCommissionRate === 'number' && Number.isFinite(retriedCommissionRate)
      ? retriedCommissionRate
      : typeof catalogs?.providerCommissionRate === 'number' &&
          Number.isFinite(catalogs.providerCommissionRate)
        ? catalogs.providerCommissionRate
        : null;
  const hasCommissionRate = commissionRate !== null;
  const parsedAmount = Number(offeredAmount.trim());
  const hasValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const estimatedCommission =
    hasValidAmount && commissionRate !== null
      ? Math.round(parsedAmount * commissionRate * 100) / 100
      : null;
  const estimatedNetPayout =
    hasValidAmount && estimatedCommission !== null
      ? Math.max(0, Math.round((parsedAmount - estimatedCommission) * 100) / 100)
      : null;
  const ratePctLabel =
    commissionRate !== null
      ? `${Number((commissionRate * 100).toFixed(2))}%`
      : null;

  const handleRetryCommission = async () => {
    setRetryingCommission(true);
    try {
      const refreshed = await fetchPartnerCatalogBundle(actor, undefined, true);
      if (
        typeof refreshed.providerCommissionRate === 'number' &&
        Number.isFinite(refreshed.providerCommissionRate)
      ) {
        setRetriedCommissionRate(refreshed.providerCommissionRate);
      }
      onConflictRefresh?.();
    } catch {
      // Keep unavailable state visible; never fall back to 0%.
    } finally {
      setRetryingCommission(false);
    }
  };
  useEscapeLayer({
    active: open,
    canDismiss: !submitting,
    onDismiss: onClose,
  });
  useFocusRestore(open);

  if (!bid) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(offeredAmount.trim());
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError({
        field: 'offeredAmount',
        message: t('marketplace:bidding.validation.amountRequired'),
      });
      return;
    }

    if (
      (proposedBodyTypeId || proposedTrailerTypeId) &&
      !proposedTruckTypeId
    ) {
      setFormError({
        field: 'proposedTruckTypeId',
        message: t('marketplace:bidding.validation.truckRequiredForAttachment'),
      });
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const updated = await reviseMarketplaceBid(
        bid.bidId,
        {
          bidVersion: bid.bidVersion,
          offeredAmount: numericAmount,
          proposedTruckTypeId: proposedTruckTypeId || null,
          proposedBodyTypeId: proposedBodyTypeId || null,
          proposedTrailerTypeId: proposedTrailerTypeId || null,
          proposedVehicleSummary: proposedVehicleSummary.trim() || null,
          driverNotes: driverNotes.trim() || null,
          changeReason: changeReason.trim() || null,
        },
        actor,
      );
      onRevised(updated);
    } catch (err) {
      if (err instanceof PartnerApiError) {
        if (err.kind === 'conflict') {
          onConflictRefresh?.();
        }
        const depositBlock = resolveSecurityDepositBlockInfo(err.code);
        setFormError({
          field: 'server',
          message: depositBlock
            ? t(depositBlock.i18nKey)
            : err.message || t(`common:errors.${err.kind}`),
          securityDepositCanFund: depositBlock?.canFundDeposit,
          securityDepositBlocked: Boolean(depositBlock?.canFundDeposit),
          securityDepositUnavailable: Boolean(depositBlock && !depositBlock.canFundDeposit),
        });
      } else {
        setFormError({
          field: 'server',
          message: t('common:errors.apiUnavailable'),
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('marketplace:bidding.reviseTitle')}
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="partner-modal-panel w-full max-w-xl overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-bold text-ink">
              {t('marketplace:bidding.reviseTitle')}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-semibold text-ink-muted">
              {t('marketplace:bidding.currentVersion')}:{' '}
              <span dir="ltr" className="font-mono font-bold text-primary-text">
                v{bid.bidVersion}
              </span>{' '}
              • {t('marketplace:bidding.currencyLabel')}:{' '}
              <span dir="ltr" className="font-bold text-ink">
                {bid.loadCurrency}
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {formError?.field === 'server' && (
            <div
              role="alert"
              className="space-y-2 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[13px] font-semibold text-danger-strong"
            >
              <div className="flex items-start gap-2.5">
                <AppIcon
                  name="alertTriangle"
                  size="sm"
                  className="mt-0.5 shrink-0"
                />
                <span>{formError.message}</span>
              </div>
              {formError.securityDepositCanFund && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-danger-border/60 pt-2 text-[12px]">
                  <span className="font-medium text-ink-secondary">
                    {t('marketplace:bidding.securityDepositErrors.contextPreservedHint')}
                  </span>
                  <Link
                    to={buildSecurityDepositWalletUrl(
                      bid.loadCurrency,
                      `${location.pathname}${location.search}`,
                    )}
                    className="partner-btn-press inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    <AppIcon name="shield-check" size="xs" />
                    <span>{t('marketplace:bidding.securityDepositErrors.goToDeposit')}</span>
                  </Link>
                </div>
              )}
              {formError.securityDepositUnavailable && (
                <div className="flex justify-end border-t border-danger-border/60 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormError(null)}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary/50"
                  >
                    <AppIcon name="refresh" size="xs" />
                    <span>{t('common:actions.retry')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="revise-bid-amount"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('marketplace:bidding.offeredAmount')} ({bid.loadCurrency})
            </label>
            <input
              id="revise-bid-amount"
              type="number"
              step="0.01"
              min="0"
              autoFocus
              dir="ltr"
              disabled={submitting}
              value={offeredAmount}
              onFocus={() => setFormError(null)}
              onChange={(e) => {
                setFormError(null);
                setOfferedAmount(e.target.value);
              }}
              className={`partner-input px-3.5 text-[15px] font-bold tabular-nums ${
                formError?.field === 'offeredAmount' ? 'partner-input--error' : ''
              }`}
            />
            {formError?.field === 'offeredAmount' && (
              <p className="mt-1 text-[12px] font-semibold text-danger-strong">
                {formError.message}
              </p>
            )}
            <div className="mt-2 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px]">
              {!hasCommissionRate || ratePctLabel === null ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-warning-strong">
                  <span className="font-semibold">{t('marketplace:bidding.commissionUnavailable')}</span>
                  <button
                    type="button"
                    disabled={retryingCommission}
                    onClick={() => void handleRetryCommission()}
                    className="cursor-pointer rounded-[8px] border border-warning-border bg-surface px-2.5 py-1 text-[11.5px] font-bold text-warning-strong hover:bg-surface-subtle disabled:opacity-50"
                  >
                    {t(retryingCommission ? 'marketplace:bidding.commissionRetrying' : 'marketplace:bidding.commissionRetry')}
                  </button>
                </div>
              ) : hasValidAmount && estimatedCommission !== null && estimatedNetPayout !== null ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ink-muted">
                    {t('marketplace:bidding.commissionPreviewInline', {
                      rate: ratePctLabel,
                      fee: `${estimatedCommission.toLocaleString()} ${bid.loadCurrency}`,
                    })}
                  </span>
                  <span className="font-bold text-success-strong">
                    {t('marketplace:bidding.netPayoutInline', {
                      net: `${estimatedNetPayout.toLocaleString()} ${bid.loadCurrency}`,
                    })}
                  </span>
                </div>
              ) : (
                <span className="text-ink-muted">
                  {t('marketplace:bidding.commissionRateDisclosure', { rate: ratePctLabel })}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="revise-bid-truck"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.truckType')}
              </label>
              <SearchableSelect
                id="revise-bid-truck"
                disabled={submitting}
                value={proposedTruckTypeId}
                onFocus={() => setFormError(null)}
                onValueChange={(value) => {
                  setFormError(null);
                  setProposedTruckTypeId(value);
                }}
                className={`partner-input px-3 text-[13px] ${
                  formError?.field === 'proposedTruckTypeId'
                    ? 'partner-input--error'
                    : ''
                }`}
              >
                <option value="">
                  {t('marketplace:bidding.keepUnspecified')}
                </option>
                {(catalogs?.trucks ?? []).map((truck) => (
                  <option key={truck.truckTypeId} value={truck.truckTypeId}>
                    {lang === 'en' ? truck.nameEn : truck.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label
                htmlFor="revise-bid-body"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.bodyType')}
              </label>
              <SearchableSelect
                id="revise-bid-body"
                disabled={submitting}
                value={proposedBodyTypeId}
                onFocus={() => setFormError(null)}
                onValueChange={(value) => {
                  setFormError(null);
                  setProposedBodyTypeId(value);
                }}
                className="partner-input px-3 text-[13px]"
              >
                <option value="">{t('marketplace:bidding.none')}</option>
                {(catalogs?.bodies ?? []).map((body) => (
                  <option key={body.bodyTypeId} value={body.bodyTypeId}>
                    {lang === 'en' ? body.nameEn : body.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label
                htmlFor="revise-bid-trailer"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.trailerType')}
              </label>
              <SearchableSelect
                id="revise-bid-trailer"
                disabled={submitting}
                value={proposedTrailerTypeId}
                onFocus={() => setFormError(null)}
                onValueChange={(value) => {
                  setFormError(null);
                  setProposedTrailerTypeId(value);
                }}
                className="partner-input px-3 text-[13px]"
              >
                <option value="">{t('marketplace:bidding.none')}</option>
                {(catalogs?.trailers ?? []).map((trailer) => (
                  <option
                    key={trailer.trailerTypeId}
                    value={trailer.trailerTypeId}
                  >
                    {lang === 'en' ? trailer.nameEn : trailer.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>
          </div>

          {formError?.field === 'proposedTruckTypeId' && (
            <p className="text-[12px] font-semibold text-danger-strong">
              {formError.message}
            </p>
          )}

          <div>
            <label
              htmlFor="revise-bid-vehicle-summary"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.vehicleSummary')}
            </label>
            <input
              id="revise-bid-vehicle-summary"
              type="text"
              maxLength={160}
              disabled={submitting}
              value={proposedVehicleSummary}
              onChange={(e) => setProposedVehicleSummary(e.target.value)}
              placeholder={t('marketplace:bidding.vehicleSummaryPlaceholder')}
              className="partner-input px-3.5 text-[13.5px]"
            />
          </div>

          <div>
            <label
              htmlFor="revise-bid-notes"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.driverNotes')}
            </label>
            <textarea
              id="revise-bid-notes"
              rows={2}
              maxLength={500}
              disabled={submitting}
              value={driverNotes}
              onChange={(e) => setDriverNotes(e.target.value)}
              placeholder={t('marketplace:bidding.driverNotesPlaceholder')}
              className="partner-input min-h-[72px] px-3.5 py-2.5 text-[13.5px]"
            />
          </div>

          <div>
            <label
              htmlFor="revise-bid-reason"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.changeReason')}
            </label>
            <input
              id="revise-bid-reason"
              type="text"
              maxLength={250}
              disabled={submitting}
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder={t('marketplace:bidding.changeReasonPlaceholder')}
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
              disabled={submitting || Boolean(formError?.securityDepositBlocked) || !hasCommissionRate}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              <AppIcon name="edit" size="sm" />
              <span>
                {submitting
                  ? t('marketplace:bidding.submitting')
                  : t('marketplace:bidding.reviseAction')}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
