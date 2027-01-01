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
import { submitMarketplaceBid } from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type {
  BidDto,
  MarketplaceLoadSummaryDto,
} from '../types/marketplace.types.ts';
import { formatMoneyAmount, type UiLang } from '../utils/marketplaceFormatting.ts';
import {
  clearBidDraft,
  readBidDraft,
  saveBidDraft,
} from '../utils/bidDraftStorage.ts';
import {
  buildSecurityDepositWalletUrl,
  resolveSecurityDepositBlockInfo,
} from '../utils/securityDepositErrors.ts';

export interface SubmitBidModalProps {
  load: MarketplaceLoadSummaryDto | null;
  lang: UiLang;
  catalogs: PartnerCatalogBundle | null;
  actor: PartnerActorHeadersContext;
  onClose: () => void;
  onSubmitted: (bid: BidDto) => void;
  onRefreshTerms?: () => void;
}

type BidFormError = {
  field: 'offeredAmount' | 'proposedTruckTypeId' | 'disclosure' | 'server';
  message: string;
  securityDepositCanFund?: boolean;
  securityDepositBlocked?: boolean;
  securityDepositUnavailable?: boolean;
  disclosureRefreshNeeded?: boolean;
} | null;

function createIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `bid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function SubmitBidModal({
  load,
  lang,
  catalogs,
  actor,
  onClose,
  onSubmitted,
  onRefreshTerms,
}: SubmitBidModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const location = useLocation();
  const initialDraft = load
    ? readBidDraft(actor.partnerAccountId, load.publishingCycleId)
    : null;
  const [offeredAmount, setOfferedAmount] = useState(
    () => initialDraft?.offeredAmount ?? '',
  );
  const [proposedTruckTypeId, setProposedTruckTypeId] = useState(
    () => initialDraft?.proposedTruckTypeId ?? '',
  );
  const [proposedBodyTypeId, setProposedBodyTypeId] = useState(
    () => initialDraft?.proposedBodyTypeId ?? '',
  );
  const [proposedTrailerTypeId, setProposedTrailerTypeId] = useState(
    () => initialDraft?.proposedTrailerTypeId ?? '',
  );
  const [proposedVehicleSummary, setProposedVehicleSummary] = useState(
    () => initialDraft?.proposedVehicleSummary ?? '',
  );
  const [driverNotes, setDriverNotes] = useState(
    () => initialDraft?.driverNotes ?? '',
  );
  const [draftRestored] = useState(() => Boolean(initialDraft));
  const [idempotencyKey] = useState(createIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [reviewStep, setReviewStep] = useState(false);
  const [disclosureAck, setDisclosureAck] = useState(false);
  const [formError, setFormError] = useState<BidFormError>(null);
  const [retriedCommissionRate, setRetriedCommissionRate] = useState<number | null>(null);
  const [retryingCommission, setRetryingCommission] = useState(false);

  const open = Boolean(load);
  useActiveWorkScope(open, 'partner-submit-bid');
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
      onRefreshTerms?.();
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

  if (!load) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewStep) {
      const numericAmount = Number(offeredAmount.trim());
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setFormError({
          field: 'offeredAmount',
          message: t('marketplace:bidding.validation.amountRequired'),
        });
        return;
      }
      if ((proposedBodyTypeId || proposedTrailerTypeId) && !proposedTruckTypeId) {
        setFormError({
          field: 'proposedTruckTypeId',
          message: t('marketplace:bidding.validation.truckRequiredForAttachment'),
        });
        return;
      }
      setFormError(null);
      setReviewStep(true);
      return;
    }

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

    if (load.requiresDisclosureAcknowledgement && !disclosureAck) {
      setFormError({
        field: 'disclosure',
        message: t('marketplace:disclosure.requiredError'),
      });
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const created = await submitMarketplaceBid(
        load.publishingCycleId,
        {
          offeredAmount: numericAmount,
          proposedTruckTypeId: proposedTruckTypeId || null,
          proposedBodyTypeId: proposedBodyTypeId || null,
          proposedTrailerTypeId: proposedTrailerTypeId || null,
          proposedVehicleSummary: proposedVehicleSummary.trim() || null,
          driverNotes: driverNotes.trim() || null,
          idempotencyKey,
          disclosureAcknowledged: Boolean(load.requiresDisclosureAcknowledgement && disclosureAck),
          disclosureSnapshotHash: load.requiresDisclosureAcknowledgement ? (load.disclosureSnapshotHash ?? null) : null,
        },
        actor,
      );
      clearBidDraft(actor.partnerAccountId, load.publishingCycleId);
      onSubmitted(created);
    } catch (err) {
      if (err instanceof PartnerApiError) {
        const depositBlock = resolveSecurityDepositBlockInfo(err.code);
        const isDisclosureRefresh =
          err.code === 'Marketplace.Disclosure.SnapshotMismatch'
          || err.code === 'Marketplace.Disclosure.SnapshotHashRequired';
        if (isDisclosureRefresh) {
          setDisclosureAck(false);
        }
        setFormError({
          field: 'server',
          message: depositBlock
            ? t(depositBlock.i18nKey)
            : err.message || t(`common:errors.${err.kind}`),
          securityDepositCanFund: depositBlock?.canFundDeposit,
          securityDepositBlocked: Boolean(depositBlock?.canFundDeposit),
          securityDepositUnavailable: Boolean(depositBlock && !depositBlock.canFundDeposit),
          disclosureRefreshNeeded: isDisclosureRefresh,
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
      aria-label={t('marketplace:bidding.submitTitle')}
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
              {t(reviewStep ? 'marketplace:bidding.reviewTitle' : 'marketplace:bidding.submitTitle')}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-semibold text-ink-muted">
              {t('marketplace:bidding.loadNumber')}:{' '}
              <span dir="ltr" className="font-mono text-ink">
                {load.publicLoadNumber}
              </span>{' '}
              • {t('marketplace:bidding.currencyLabel')}:{' '}
              <span dir="ltr" className="font-bold text-primary-text">
                {load.loadCurrency}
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
          {draftRestored && !formError && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[12px] border border-primary-border bg-primary-soft p-3 text-[12.5px] font-semibold text-primary-text"
            >
              <AppIcon name="info" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('marketplace:bidding.securityDepositErrors.draftRestoredBanner')}</span>
            </div>
          )}

          {formError?.field === 'server' && (
            <div
              role="alert"
              className="space-y-2 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[13px] font-semibold text-danger-strong"
            >
              <div className="flex items-start gap-2.5">
                <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                <span>{formError.message}</span>
              </div>
              {formError.securityDepositCanFund && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-danger-border/60 pt-2 text-[12px]">
                  <span className="font-medium text-ink-secondary">
                    {t('marketplace:bidding.securityDepositErrors.contextPreservedHint')}
                  </span>
                  <Link
                    to={buildSecurityDepositWalletUrl(
                      load.loadCurrency,
                      `${location.pathname}${location.search}`,
                    )}
                    onClick={() => {
                      saveBidDraft(actor.partnerAccountId, {
                        publishingCycleId: load.publishingCycleId,
                        offeredAmount,
                        proposedTruckTypeId,
                        proposedBodyTypeId,
                        proposedTrailerTypeId,
                        proposedVehicleSummary,
                        driverNotes,
                      });
                    }}
                    className="partner-btn-press inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    <AppIcon name="shield-check" size="xs" />
                    <span>{t('marketplace:bidding.securityDepositErrors.goToDeposit')}</span>
                  </Link>
                </div>
              )}
              {formError.disclosureRefreshNeeded && onRefreshTerms && (
                <div className="flex justify-end border-t border-danger-border/60 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setDisclosureAck(false);
                      onRefreshTerms();
                    }}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary/50"
                  >
                    <AppIcon name="refresh" size="xs" />
                    <span>{t('marketplace:disclosure.refreshTerms')}</span>
                  </button>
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

          {reviewStep ? (
            <section aria-live="polite" className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-ink-muted">
                  {t('marketplace:search.card.originLabel')} {lang === 'en' ? '→' : '←'} {t('marketplace:search.card.destinationLabel')}
                </span>
                <span className="truncate text-[13px] font-bold text-ink">
                  {lang === 'en' ? load.originDisplayEn : load.originDisplayAr}{' '}
                  {lang === 'en' ? '→' : '←'}{' '}
                  {lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line-subtle pt-3">
                <span className="text-[12px] font-semibold text-ink-muted">{t('marketplace:bidding.offeredAmount')}</span>
                <span dir="ltr" className="font-mono text-[16px] font-extrabold text-primary-text tabular-nums">
                  {formatMoneyAmount(parsedAmount, load.loadCurrency, lang)}
                </span>
              </div>
              {hasCommissionRate && estimatedCommission !== null && estimatedNetPayout !== null && ratePctLabel !== null ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-semibold text-ink-muted">
                      {t('marketplace:bidding.commissionPreviewLabel', { rate: ratePctLabel })}
                    </span>
                    <span dir="ltr" className="font-mono text-[13px] font-bold text-ink-secondary tabular-nums">
                      − {estimatedCommission.toLocaleString()} {load.loadCurrency}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-success-border bg-success-soft/50 px-3 py-2">
                    <span className="text-[12.5px] font-bold text-success-strong">
                      {t('marketplace:bidding.netPayoutPreviewLabel')}
                    </span>
                    <span dir="ltr" className="font-mono text-[14.5px] font-extrabold text-success-strong tabular-nums">
                      {estimatedNetPayout.toLocaleString()} {load.loadCurrency}
                    </span>
                  </div>
                </>
              ) : (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong"
                >
                  <span>{t('marketplace:bidding.commissionUnavailable')}</span>
                  <button
                    type="button"
                    disabled={retryingCommission}
                    onClick={() => void handleRetryCommission()}
                    className="cursor-pointer rounded-[8px] border border-warning-border bg-surface px-2.5 py-1 text-[11.5px] font-bold text-warning-strong hover:bg-surface-subtle disabled:opacity-50"
                  >
                    {t(retryingCommission ? 'marketplace:bidding.commissionRetrying' : 'marketplace:bidding.commissionRetry')}
                  </button>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-ink-muted">{t('marketplace:bidding.truckType')}</span>
                <span className="text-[13px] font-semibold text-ink">{catalogs?.trucks.find((item) => item.truckTypeId === proposedTruckTypeId)?.[lang === 'en' ? 'nameEn' : 'nameAr'] ?? t('marketplace:bidding.keepUnspecified')}</span>
              </div>
              {driverNotes.trim() && (
                <div className="border-t border-line-subtle pt-3">
                  <p className="text-[12px] font-semibold text-ink-muted">{t('marketplace:bidding.driverNotes')}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] text-ink">{driverNotes.trim()}</p>
                </div>
              )}
              <p className="pt-1 text-[12px] font-semibold text-ink-muted">{t('marketplace:bidding.reviewHint')}</p>
              {load.requiresDisclosureAcknowledgement && (
                <label className="mt-2 flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[12.5px] font-semibold text-danger-strong">
                  <input
                    type="checkbox"
                    checked={disclosureAck}
                    disabled={submitting}
                    onChange={(e) => {
                      setFormError(null);
                      setDisclosureAck(e.target.checked);
                    }}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>{t('marketplace:disclosure.checkboxLabel')}</span>
                </label>
              )}
              {formError?.field === 'disclosure' && (
                <p className="text-[12px] font-semibold text-danger-strong">
                  {formError.message}
                </p>
              )}
            </section>
          ) : (
          <>
          <div>
            <label
              htmlFor="submit-bid-amount"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('marketplace:bidding.offeredAmount')} ({load.loadCurrency})
            </label>
            <input
              id="submit-bid-amount"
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
              placeholder={t('marketplace:bidding.offeredAmountPlaceholder')}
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
                      fee: `${estimatedCommission.toLocaleString()} ${load.loadCurrency}`,
                    })}
                  </span>
                  <span className="font-bold text-success-strong">
                    {t('marketplace:bidding.netPayoutInline', {
                      net: `${estimatedNetPayout.toLocaleString()} ${load.loadCurrency}`,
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
                htmlFor="submit-bid-truck"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.truckType')}
              </label>
              <SearchableSelect
                id="submit-bid-truck"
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
                htmlFor="submit-bid-body"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.bodyType')}
              </label>
              <SearchableSelect
                id="submit-bid-body"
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
                htmlFor="submit-bid-trailer"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('marketplace:bidding.trailerType')}
              </label>
              <SearchableSelect
                id="submit-bid-trailer"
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
              htmlFor="submit-bid-vehicle-summary"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.vehicleSummary')}
            </label>
            <input
              id="submit-bid-vehicle-summary"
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
              htmlFor="submit-bid-notes"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('marketplace:bidding.driverNotes')}
            </label>
            <textarea
              id="submit-bid-notes"
              rows={3}
              maxLength={500}
              disabled={submitting}
              value={driverNotes}
              onChange={(e) => setDriverNotes(e.target.value)}
              placeholder={t('marketplace:bidding.driverNotesPlaceholder')}
              className="partner-input min-h-[84px] px-3.5 py-2.5 text-[13.5px]"
            />
          </div>
          </>
          )}

          <footer className="flex flex-wrap items-center justify-center gap-2.5 border-t border-line-subtle pt-4">
            {reviewStep && (
              <button type="button" disabled={submitting} onClick={() => setReviewStep(false)} className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-ink disabled:opacity-50">
                {t('marketplace:bidding.editBid')}
              </button>
            )}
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
              disabled={submitting || Boolean(formError?.securityDepositBlocked) || (reviewStep && !hasCommissionRate)}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              <AppIcon name="coins" size="sm" />
              <span>
                {submitting
                  ? t('marketplace:bidding.submitting')
                  : t(reviewStep ? 'marketplace:bidding.confirmSubmitAction' : 'marketplace:bidding.reviewAction')}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
