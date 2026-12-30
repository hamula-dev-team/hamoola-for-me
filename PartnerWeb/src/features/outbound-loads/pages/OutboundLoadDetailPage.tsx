import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { DispatchOrderWaybillModal } from '../../execution/components/DispatchOrderWaybillModal.tsx';
import { fetchPartnerCatalogBundle } from '../../marketplace/api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';
import {
  acceptOutboundBid,
  closeOutboundBidding,
  getOutboundLoadById,
  getOutboundMarketplaceOverview,
  publishOutboundLoad,
  rejectOutboundBid,
} from '../api/outboundLoadsApi.ts';
import type {
  OutboundLoadDetailDto,
  OutboundMarketplaceBidDto,
  OutboundMarketplaceOverviewDto,
} from '../types/outboundLoads.types.ts';

export function OutboundLoadDetailPage() {
  const { loadId } = useParams<{ loadId: string }>();
  const { t, i18n } = useTranslation(['outboundLoads', 'common']);
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const arrow = lang === 'en' ? '→' : '←';
  const { showToast } = useToast();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );

  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [detail, setDetail] = useState<OutboundLoadDetailDto | null>(null);
  const [overview, setOverview] = useState<OutboundMarketplaceOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waybillOpen, setWaybillOpen] = useState(false);
  const [confirmAcceptBid, setConfirmAcceptBid] = useState<OutboundMarketplaceBidDto | null>(null);

  const loadAll = useCallback(
    async (signal?: AbortSignal) => {
      if (!loadId) return;
      setLoading(true);
      setError(null);
      try {
        const [catSettled, detSettled, ovSettled] = await Promise.allSettled([
          fetchPartnerCatalogBundle(actor, signal),
          getOutboundLoadById(loadId, actor, signal),
          getOutboundMarketplaceOverview(loadId, actor, signal),
        ]);
        if (signal?.aborted) return;
        if (catSettled.status === 'fulfilled') setCatalogs(catSettled.value);
        if (detSettled.status === 'fulfilled') {
          setDetail(detSettled.value);
        } else {
          const err = detSettled.reason;
          if ((err as Error)?.name === 'AbortError') return;
          setError(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'));
        }
        if (ovSettled.status === 'fulfilled') setOverview(ovSettled.value);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [actor, loadId, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const cityName = useCallback(
    (cityId: string | null | undefined, fallback?: string | null) => {
      if (cityId && catalogs) {
        const found = catalogs.cities.find((c) => c.cityId === cityId);
        if (found) return lang === 'en' ? found.nameEn : found.nameAr;
      }
      return fallback || '—';
    },
    [catalogs, lang],
  );

  const handlePublishNow = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await publishOutboundLoad(
        detail.loadId,
        {
          pricingMode: detail.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook',
          audience: 'AllProviders',
          distributionScope: 'OpenMarketplaceOnly',
          biddingDeadlineUtc: detail.isNegotiable
            ? new Date(Date.now() + 48 * 3600_000).toISOString()
            : null,
          idempotencyKey: `out-pub-${detail.loadId}-${Date.now()}`,
          rowVersion: detail.rowVersion,
        },
        actor,
      );
      showToast(t('outboundLoads:detail.publishedNow'), 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseBidding = async () => {
    if (!detail || !overview?.currentCycle) return;
    setBusy(true);
    try {
      await closeOutboundBidding(
        detail.loadId,
        overview.currentCycle.cycleVersion,
        null,
        actor,
      );
      showToast(t('outboundLoads:detail.biddingClosed'), 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAccept = async () => {
    if (!confirmAcceptBid || !overview?.currentCycle) return;
    setBusy(true);
    try {
      await acceptOutboundBid(
        overview.currentCycle.publishingCycleId,
        confirmAcceptBid.bidId,
        `out-acc-${confirmAcceptBid.bidId}-${Date.now()}`,
        actor,
      );
      setConfirmAcceptBid(null);
      showToast(t('outboundLoads:detail.bidAccepted'), 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectBid = async (bid: OutboundMarketplaceBidDto) => {
    if (!overview?.currentCycle) return;
    setBusy(true);
    try {
      await rejectOutboundBid(
        overview.currentCycle.publishingCycleId,
        bid.bidId,
        null,
        actor,
      );
      showToast(t('outboundLoads:detail.bidRejected'), 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const pickup = detail?.locations.find((l) => l.locationType === 'Pickup');
  const dropoff = detail?.locations.find((l) => l.locationType === 'Dropoff');
  const originLabel = `${cityName(pickup?.cityId, pickup?.customCityName)}${pickup?.facilityName ? ` — ${pickup.facilityName}` : ''}`;
  const destLabel = `${cityName(dropoff?.cityId, dropoff?.customCityName)}${dropoff?.facilityName ? ` — ${dropoff.facilityName}` : ''}`;
  const acceptedBid = overview?.bids.find((b) => b.bidStatus === 'Accepted');
  const cargoCategoryName = useMemo(() => {
    if (!detail?.primaryCargoCategoryId || !catalogs) return null;
    const found = catalogs.cargoCategories.find((c) => c.cargoCategoryId === detail.primaryCargoCategoryId);
    return found ? (lang === 'en' ? found.nameEn : found.nameAr) : null;
  }, [catalogs, detail, lang]);

  const breadcrumb = t('outboundLoads:breadcrumbDetail', { returnObjects: true }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              to="/outbound-loads"
              className="inline-flex items-center gap-1 text-[12.5px] font-bold text-primary-text hover:underline"
            >
              <AppIcon name="arrow-back" size="xs" />
              <span>{t('outboundLoads:actions.backToList')}</span>
            </Link>
            <h1 dir="ltr" className="mt-1 font-mono text-[22px] font-extrabold text-ink">
              {detail?.publicLoadNumber ?? '—'}
            </h1>
            {detail && (
              <p className="mt-0.5 text-[13.5px] font-semibold text-ink-secondary">
                {cityName(pickup?.cityId, pickup?.customCityName)} {arrow}{' '}
                {cityName(dropoff?.cityId, dropoff?.customCityName)}
              </p>
            )}
          </div>

          {detail && (
            <div className="flex flex-wrap items-center gap-2">
              {detail.loadStatus === 'Draft' && (
                <>
                  <Link
                    to={`/outbound-loads/${detail.loadId}/edit`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
                  >
                    <AppIcon name="edit" size="xs" />
                    <span>{t('outboundLoads:actions.editDraft')}</span>
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublishNow()}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    <span>{t('outboundLoads:detail.publishNow')}</span>
                  </button>
                </>
              )}
              {detail.loadStatus === 'Published' && overview?.currentCycle && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCloseBidding()}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-warning-border bg-warning-bg px-3.5 text-[13px] font-bold text-warning-strong disabled:opacity-50"
                >
                  <span>{t('outboundLoads:detail.closeBidding')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setWaybillOpen(true)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                <AppIcon name="file-text" size="xs" />
                <span>{t('outboundLoads:actions.printBlindWaybill')}</span>
              </button>
            </div>
          )}
        </header>

        {loading ? (
          <div className="partner-surface-card h-64 animate-pulse rounded-[16px]" />
        ) : error || !detail ? (
          <div
            role="alert"
            className="rounded-[14px] border border-danger-border bg-danger-bg p-4 text-[13.5px] font-semibold text-danger-strong"
          >
            {error || t('common:errors.apiUnavailable')}
          </div>
        ) : (
          <>
            {/* Private Client Banner (ONLY shown here to the owning Partner, NEVER printed on Waybill) */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-chip icon-chip--primary">
                  <AppIcon name="lock" size="sm" />
                </span>
                <div>
                  <p className="text-[11.5px] font-bold text-primary-text">
                    {t('outboundLoads:detail.privateClientBadge')}
                  </p>
                  <p className="text-[15px] font-extrabold text-ink">
                    {detail.externalClientName || '—'}
                    {detail.externalClientReference ? (
                      <span dir="ltr" className="ms-2 font-mono text-[12.5px] text-ink-secondary">
                        ({detail.externalClientReference})
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
              <StatusBadge
                tone={
                  detail.loadStatus === 'InTransit' || detail.loadStatus === 'Completed' || detail.loadStatus === 'EscrowFunded'
                    ? 'success'
                    : detail.loadStatus === 'Published'
                      ? 'info'
                      : 'warning'
                }
                label={t(`outboundLoads:statuses.${detail.loadStatus}`, { defaultValue: detail.loadStatus })}
              />
            </section>

            {/* Load Summary Cards */}
            <section className="grid gap-4 md:grid-cols-3">
              <div className="partner-surface-card rounded-[16px] p-4">
                <p className="text-[12px] font-bold text-ink-muted">{t('outboundLoads:editor.originCity')}</p>
                <p className="mt-1 text-[14px] font-extrabold text-ink">{originLabel}</p>
                {pickup?.addressLine && <p className="mt-0.5 text-[12px] text-ink-secondary">{pickup.addressLine}</p>}
                {detail.pickupWindowStartUtc && (
                  <p dir="ltr" className="mt-1 text-[11.5px] tabular-nums text-ink-muted">
                    {formatUtcTimestamp(detail.pickupWindowStartUtc, lang)}
                  </p>
                )}
              </div>

              <div className="partner-surface-card rounded-[16px] p-4">
                <p className="text-[12px] font-bold text-ink-muted">{t('outboundLoads:editor.destCity')}</p>
                <p className="mt-1 text-[14px] font-extrabold text-ink">{destLabel}</p>
                {dropoff?.addressLine && <p className="mt-0.5 text-[12px] text-ink-secondary">{dropoff.addressLine}</p>}
                {detail.deliveryDeadlineUtc && (
                  <p dir="ltr" className="mt-1 text-[11.5px] tabular-nums text-ink-muted">
                    {formatUtcTimestamp(detail.deliveryDeadlineUtc, lang)}
                  </p>
                )}
              </div>

              <div className="partner-surface-card rounded-[16px] p-4">
                <p className="text-[12px] font-bold text-ink-muted">{t('outboundLoads:columns.cargoPrice')}</p>
                <p dir="ltr" className="mt-1 text-[18px] font-extrabold tabular-nums text-ink">
                  {detail.freightPriceAmount != null && detail.loadCurrency
                    ? formatMoneyAmount(detail.freightPriceAmount, detail.loadCurrency, lang)
                    : '—'}
                </p>
                <p className="mt-0.5 text-[12px] text-ink-secondary">
                  {cargoCategoryName ?? '—'}
                  {detail.estimatedTotalWeightKg != null
                    ? ` • ${(detail.estimatedTotalWeightKg / 1000).toFixed(1)} T`
                    : ''}
                </p>
              </div>
            </section>

            {/* Subcontractor Bids Comparison */}
            <section className="partner-surface-card space-y-3 rounded-[16px] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15.5px] font-extrabold text-ink">
                  {t('outboundLoads:detail.bidsTitle')} ({overview?.bids.length ?? 0})
                </h2>
              </div>

              {!overview || overview.bids.length === 0 ? (
                <p className="rounded-[12px] border border-line-subtle bg-surface-subtle p-6 text-center text-[13px] font-semibold text-ink-secondary">
                  {t('outboundLoads:detail.noBids')}
                </p>
              ) : (
                <div className="space-y-3">
                  {overview.bids.map((bid) => {
                    const rel = bid.carrierReliability;
                    return (
                      <div
                        key={bid.bidId}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-line-subtle bg-surface-subtle p-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-extrabold text-ink">
                              {bid.bidderDisplayName || bid.bidderAccountId.slice(0, 8)}
                            </span>
                            <StatusBadge
                              tone={
                                bid.bidStatus === 'Accepted'
                                  ? 'success'
                                  : bid.bidStatus === 'Pending'
                                    ? 'info'
                                    : 'neutral'
                              }
                              label={bid.bidStatus}
                            />
                            {rel && (
                              <span className="rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
                                {rel.isSampleSufficient
                                  ? `${t('outboundLoads:detail.completionRate')} ${rel.completionRatePercent ?? 0}% • ${t('outboundLoads:detail.cleanEpod')} ${rel.cleanEpodRatePercent ?? 0}%`
                                  : t('outboundLoads:detail.reliabilityNew')}
                              </span>
                            )}
                          </div>
                          {bid.proposedVehicleSummary && (
                            <p className="text-[12.5px] font-semibold text-ink-secondary">
                              {bid.proposedVehicleSummary}
                            </p>
                          )}
                          {bid.driverNotes && (
                            <p className="text-[12px] text-ink-muted">{bid.driverNotes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <p dir="ltr" className="text-[17px] font-extrabold tabular-nums text-ink">
                            {formatMoneyAmount(bid.offeredAmount, bid.loadCurrency, lang)}
                          </p>
                          {bid.bidStatus === 'Pending' && detail.loadStatus === 'Published' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmAcceptBid(bid)}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                              >
                                <span>{t('outboundLoads:detail.acceptBid')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRejectBid(bid)}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border border-danger-border bg-surface px-3 text-[12.5px] font-bold text-danger-strong hover:bg-danger-bg disabled:opacity-50"
                              >
                                <span>{t('outboundLoads:detail.rejectBid')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Confirm Accept Bid Modal */}
      <CenteredModal
        open={Boolean(confirmAcceptBid)}
        onClose={() => setConfirmAcceptBid(null)}
        title={t('outboundLoads:detail.confirmAcceptTitle')}
        closeAriaLabel={lang === 'ar' ? 'إغلاق' : 'Close'}
      >
        <div className="space-y-4">
          <p className="text-[13.5px] text-ink-secondary">
            {t('outboundLoads:detail.confirmAcceptBody')}
          </p>
          {confirmAcceptBid && (
            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[13px] font-bold text-ink">
              <span dir="ltr" className="tabular-nums">
                {formatMoneyAmount(confirmAcceptBid.offeredAmount, confirmAcceptBid.loadCurrency, lang)}
              </span>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmAcceptBid(null)}
              className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink"
            >
              {t('common:actions.cancel', { defaultValue: lang === 'ar' ? 'إلغاء' : 'Cancel' })}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirmAccept()}
              className="min-h-[38px] cursor-pointer rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              {t('outboundLoads:detail.confirmAcceptCta')}
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* Blind Waybill Modal — STRICTLY OMITS externalClientName & externalClientReference! */}
      {detail && (
        <DispatchOrderWaybillModal
          open={waybillOpen}
          onClose={() => setWaybillOpen(false)}
          data={{
            publicLoadNumber: detail.publicLoadNumber,
            statusLabel: t(`outboundLoads:statuses.${detail.loadStatus}`, {
              defaultValue: detail.loadStatus,
            }),
            isOutbound: true,
            issuerName: lang === 'ar' ? 'شريك النقل المنسّق (منصة حمولة)' : 'Coordinating Transport Partner (Hamoola)',
            carrierName:
              acceptedBid?.bidderDisplayName ??
              (lang === 'ar' ? 'قيد اختيار الناقل الفرعي' : 'Subcontractor Pending Selection'),
            originSummary: originLabel,
            destinationSummary: destLabel,
            pickupWindowUtc: detail.pickupWindowStartUtc,
            deliveryDeadlineUtc: detail.deliveryDeadlineUtc,
            cargoSummary: cargoCategoryName,
            weightKg: detail.estimatedTotalWeightKg,
            handlingInstructions: detail.handlingInstructions,
            agreedFreightAmount: acceptedBid?.offeredAmount ?? detail.freightPriceAmount,
            currencyCode: acceptedBid?.loadCurrency ?? detail.loadCurrency,
            escrowReference: detail.loadId,
          }}
        />
      )}
    </PartnerShell>
  );
}
