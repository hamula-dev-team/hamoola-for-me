import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadDetailDto,
  OwnerMarketplaceOverviewDto,
  PublishLoadRequest,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';
import { resolveStopDisplayLabel } from '../utils/draftMappers.ts';

type ConfirmAction = 'closeBidding' | 'republish' | null;

const REPUBLISHABLE_CYCLE_STATUSES = new Set([
  'BiddingExpired',
  'BiddingClosed',
  'ClosedByAdmin',
]);

function formatTimestamp(iso: string | null | undefined, lang: 'ar' | 'en'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-SA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getBidStatusTone(status: string): StatusBadgeTone {
  if (status === 'Accepted') return 'success';
  if (status === 'Pending') return 'info';
  if (status === 'DisqualifiedByAdmin' || status === 'Rejected') return 'danger';
  return 'neutral';
}

function getCycleStatusTone(status: string): StatusBadgeTone {
  if (status === 'Published' || status === 'Awarded') return 'success';
  if (status === 'BiddingExpired' || status === 'BiddingClosed') return 'warning';
  if (status === 'ClosedByAdmin' || status === 'Cancelled') return 'danger';
  return 'neutral';
}

export function ActiveLoadMarketplacePage() {
  const { loadId } = useParams<{ loadId: string }>();
  const { i18n, t } = useTranslation(['loads', 'common']);
  const lang: 'ar' | 'en' = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();
  const { actorUserId, ownerAccountId } = useShipperSession();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [load, setLoad] = useState<LoadDetailDto | null>(null);
  const [overview, setOverview] = useState<OwnerMarketplaceOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'notFound' | 'forbidden' | 'failed'>('none');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [mutating, setMutating] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const fetchOverview = useCallback(
    async (withSpinner = false) => {
      if (!loadId) {
        setErrorState('notFound');
        setLoading(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (withSpinner) {
        setLoading(true);
      }

      try {
        const [bundle, detail, marketOverview] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.getById(loadId, { actorUserId, ownerAccountId }, false, controller.signal),
          shipperLoadsApi.getMarketplaceOverview(loadId, { actorUserId, ownerAccountId }, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        setCatalogs(bundle);
        setLoad(detail);
        setOverview(marketOverview);
        setErrorState('none');
      } catch (err) {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (err instanceof ShipperApiError) {
          if (err.kind === 'notFound') {
            setErrorState('notFound');
          } else if (err.kind === 'forbidden') {
            setErrorState('forbidden');
          } else if (!overview) {
            setErrorState('failed');
          } else {
            pushToast('error', err.message || t('common:errors.serverError'));
          }
        } else if (!overview) {
          setErrorState('failed');
        } else {
          pushToast('error', t('common:errors.serverError'));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [actorUserId, loadId, overview, ownerAccountId, pushToast, t],
  );

  useEffect(() => {
    if (!loadId) {
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [bundle, detail, marketOverview] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.getById(loadId, { actorUserId, ownerAccountId }, false, controller.signal),
          shipperLoadsApi.getMarketplaceOverview(loadId, { actorUserId, ownerAccountId }, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setCatalogs(bundle);
        setLoad(detail);
        setOverview(marketOverview);
        setErrorState('none');
      } catch (err) {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (err instanceof ShipperApiError) {
          if (err.kind === 'notFound') setErrorState('notFound');
          else if (err.kind === 'forbidden') setErrorState('forbidden');
          else setErrorState('failed');
        } else {
          setErrorState('failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      controller.abort();
    };
  }, [actorUserId, loadId, ownerAccountId]);

  const handleConfirmAction = async () => {
    if (!loadId || !overview || !confirmAction) return;
    setMutating(true);
    const controller = new AbortController();

    try {
      if (confirmAction === 'closeBidding') {
        const res = await shipperLoadsApi.closeBidding(
          loadId,
          { cycleVersion: overview.currentCycle.cycleVersion },
          { actorUserId, ownerAccountId },
          controller.signal,
        );
        pushToast(
          'success',
          t('loads:marketplace.toasts.biddingClosed', { cycleNumber: res.cycleNumber }),
        );
      } else {
        const pricingMode =
          overview.currentCycle.pricingMode === 'FixedPriceInstantBook'
            ? 'FixedPriceInstantBook'
            : 'OpenBidding';
        const audience =
          overview.currentCycle.audience === 'IndependentDriversOnly' ||
          overview.currentCycle.audience === 'TransportPartnersOnly'
            ? overview.currentCycle.audience
            : 'AllProviders';
        const payload: PublishLoadRequest = {
          pricingMode,
          audience,
          distributionScope: 'OpenMarketplaceOnly',
          biddingDeadlineUtc: null,
          idempotencyKey: null,
          rowVersion: load?.rowVersion ?? null,
        };
        const res = await shipperLoadsApi.republish(
          loadId,
          payload,
          { actorUserId, ownerAccountId },
          controller.signal,
        );
        pushToast(
          'success',
          t('loads:marketplace.toasts.republished', { cycleNumber: res.cycleNumber }),
        );
      }

      setConfirmAction(null);
      await fetchOverview(false);
    } catch (err) {
      if (err instanceof ShipperApiError) {
        const msg =
          err.kind === 'conflict'
            ? err.message || t('common:errors.conflict')
            : err.message || t('common:errors.serverError');
        pushToast('error', msg);
        if (err.kind === 'conflict') {
          await fetchOverview(false);
        }
      } else {
        pushToast('error', t('common:errors.serverError'));
      }
      setConfirmAction(null);
    } finally {
      setMutating(false);
    }
  };

  const pickupStop = load?.locations?.find((l) => l.locationType === 'Pickup');
  const dropoffStop = load?.locations?.find((l) => l.locationType === 'Dropoff');
  const routeLabel = load
    ? `${resolveStopDisplayLabel(
        {
          regionId: pickupStop?.regionId ?? null,
          cityId: pickupStop?.cityId ?? null,
          hubId: pickupStop?.logisticsHubId ?? null,
          customCityName: pickupStop?.customCityName ?? null,
        },
        catalogs,
        lang,
      )} ← ${resolveStopDisplayLabel(
        {
          regionId: dropoffStop?.regionId ?? null,
          cityId: dropoffStop?.cityId ?? null,
          hubId: dropoffStop?.logisticsHubId ?? null,
          customCityName: dropoffStop?.customCityName ?? null,
        },
        catalogs,
        lang,
      )}`
    : '';

  const currentCycle = overview?.currentCycle ?? null;
  const activeHolds = overview?.activeHolds ?? [];
  const hasActiveHold = load?.loadStatus === 'Suspended' || activeHolds.length > 0;

  const canCloseBidding =
    Boolean(currentCycle) &&
    currentCycle?.cycleStatus === 'Published' &&
    currentCycle?.pricingMode === 'OpenBidding' &&
    !hasActiveHold;

  const isRepublishCycleStatus = Boolean(
    currentCycle && REPUBLISHABLE_CYCLE_STATUSES.has(currentCycle.cycleStatus),
  );
  const showRepublishControl = isRepublishCycleStatus || hasActiveHold;
  const canRepublish = isRepublishCycleStatus && !hasActiveHold;

  return (
    <ShipperShell
      breadcrumb={[
        t('common:nav.groups.loads'),
        t('loads:page.activeLoadsTitle'),
        load?.publicLoadNumber ?? t('loads:marketplace.breadcrumbFallback'),
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-ink" dir="ltr">
                {load?.publicLoadNumber ?? '—'}
              </h1>
              {load && (
                <StatusBadge
                  label={
                    load.loadStatus === 'Suspended'
                      ? t('loads:table.suspendedBadge')
                      : load.loadStatus === 'Published'
                        ? t('loads:table.publishedBadge')
                        : load.loadStatus
                  }
                  tone={load.loadStatus === 'Suspended' ? 'warning' : 'success'}
                  showDot
                />
              )}
              {currentCycle && (
                <StatusBadge
                  label={t(
                    `loads:marketplace.cycleStatuses.${currentCycle.cycleStatus}`,
                    currentCycle.cycleStatus,
                  )}
                  tone={getCycleStatusTone(currentCycle.cycleStatus)}
                />
              )}
            </div>
            {routeLabel && (
              <p className="text-[13.5px] font-medium text-ink-muted">{routeLabel}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/loads/active')}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary"
            >
              <span>{t('loads:marketplace.backToActive')}</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchOverview(true)}
              disabled={loading || mutating}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AppIcon name="refresh" size="sm" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : errorState === 'notFound' ? (
          <EmptyState
            icon="alertTriangle"
            title={t('common:errors.notFound')}
            description={t('loads:empty.activeDesc')}
            actionLabel={t('loads:marketplace.backToActive')}
            onAction={() => navigate('/loads/active')}
          />
        ) : errorState === 'forbidden' ? (
          <EmptyState
            icon="shieldWarning"
            title={t('common:errors.forbidden')}
            description={t('common:errors.serverError')}
            actionLabel={t('loads:marketplace.backToActive')}
            onAction={() => navigate('/loads/active')}
          />
        ) : errorState === 'failed' || !overview || !currentCycle ? (
          <EmptyState
            icon="alertTriangle"
            title={t('common:errors.apiUnavailable')}
            description={t('common:errors.serverError')}
            actionLabel={t('common:actions.retry')}
            onAction={() => void fetchOverview(true)}
          />
        ) : (
          <>
            {hasActiveHold && (
              <div
                role="alert"
                className="rounded-[16px] border border-warning-border bg-warning-soft p-4 text-warning-strong"
              >
                <div className="flex items-start gap-3">
                  <AppIcon name="shieldWarning" size="md" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="text-[15px] font-bold">
                      {t('loads:marketplace.holdBannerTitle', {
                        count: Math.max(activeHolds.length, 1),
                      })}
                    </h2>
                    <p className="text-[13.5px]">
                      {t('loads:marketplace.holdBlocksRepublishNote')}
                    </p>
                    {activeHolds.length > 0 && (
                      <ul className="space-y-1.5 pt-1 text-[13px]">
                        {activeHolds.map((hold) => (
                          <li
                            key={hold.holdId}
                            className="rounded-[10px] border border-warning-border/60 bg-surface/70 px-3 py-2 text-ink"
                          >
                            <span className="font-bold">
                              {t(
                                `loads:marketplace.holdCategories.${hold.holdCategory}`,
                                hold.holdCategory,
                              )}
                            </span>{' '}
                            <span className="font-mono text-[12px] text-ink-muted">
                              ({hold.reasonCode})
                            </span>
                            {hold.reasonNotes ? ` — ${hold.reasonNotes}` : ''}
                            <span className="ms-2 text-[12px] text-ink-muted">
                              [{formatTimestamp(hold.placedAtUtc, lang)}]
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label={t('loads:marketplace.kpiCycleLabel')}
                value={`#${currentCycle.cycleNumber}`}
                subtitle={t('loads:marketplace.kpiCycleSub', {
                  version: currentCycle.cycleVersion,
                })}
                icon="layers"
                tone="teal"
              />
              <KpiCard
                label={t('loads:marketplace.kpiPhaseLabel')}
                value={t(
                  `loads:marketplace.cycleStatuses.${currentCycle.cycleStatus}`,
                  currentCycle.cycleStatus,
                )}
                subtitle={t(
                  `loads:marketplace.phases.${currentCycle.currentDistributionPhase}`,
                  currentCycle.currentDistributionPhase,
                )}
                icon="globe"
                tone={hasActiveHold ? 'amber' : 'default'}
              />
              <KpiCard
                label={t('loads:marketplace.kpiDeadlineLabel')}
                value={formatTimestamp(currentCycle.biddingDeadlineUtc, lang)}
                icon="clock"
                tone="copper"
              />
              <KpiCard
                label={t('loads:marketplace.kpiBidsLabel')}
                value={overview.bids.length}
                subtitle={t('loads:marketplace.kpiBidsSub')}
                icon="coins"
                tone="emerald"
              />
            </div>

            {(canCloseBidding || showRepublishControl) && (
              <div className="shipper-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4">
                <div className="space-y-0.5">
                  <h2 className="text-[15px] font-bold text-ink">
                    {t('loads:marketplace.actionsTitle')}
                  </h2>
                  {hasActiveHold && (
                    <p className="text-[13px] font-medium text-warning-strong">
                      {t('loads:marketplace.republishBlockedHint')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {canCloseBidding && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('closeBidding')}
                      disabled={mutating}
                      className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-4 text-[13.5px] font-bold text-warning-strong hover:bg-warning hover:text-on-accent disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <AppIcon name="lock" size="sm" />
                      <span>{t('loads:marketplace.closeBiddingBtn')}</span>
                    </button>
                  )}

                  {showRepublishControl && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('republish')}
                      disabled={!canRepublish || mutating}
                      title={
                        hasActiveHold
                          ? t('loads:marketplace.republishBlockedHint')
                          : undefined
                      }
                      className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <AppIcon name="refresh" size="sm" />
                      <span>{t('loads:marketplace.republishBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <section className="shipper-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <div className="border-b border-line-subtle px-5 py-4">
                <h2 className="text-[16px] font-bold text-ink">
                  {t('loads:marketplace.bidsSectionTitle')}
                </h2>
                <p className="mt-0.5 text-[13px] text-ink-muted">
                  {t('loads:marketplace.bidsPrivacyNote')}
                </p>
              </div>

              {overview.bids.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon="coins"
                    title={t('loads:marketplace.emptyBidsTitle')}
                    description={t('loads:marketplace.emptyBidsDesc')}
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-start">
                    <thead>
                      <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colBidder')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colAmount')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colVehicle')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colStatus')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colUpdated')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle text-[13.5px]">
                      {overview.bids.map((bid) => (
                        <tr key={bid.bidId}>
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-ink">
                              {bid.bidderDisplayName}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-muted">
                              <span>
                                {t(
                                  `loads:marketplace.bidderTypes.${bid.bidderType}`,
                                  bid.bidderType,
                                )}
                              </span>
                              {bid.isNetworkMemberAtSubmission && (
                                <StatusBadge
                                  label={t('loads:marketplace.networkMemberBadge')}
                                  tone="info"
                                />
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-bold tabular-nums text-ink">
                            {bid.offeredAmount.toLocaleString()} {bid.currencyCode}
                          </td>
                          <td className="px-4 py-3.5 text-ink-secondary">
                            <div>{bid.proposedVehicleSummary || '—'}</div>
                            {bid.driverNotes && (
                              <div className="mt-0.5 text-[12.5px] text-ink-muted">
                                {bid.driverNotes}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge
                              label={t(
                                `loads:marketplace.bidStatuses.${bid.bidStatus}`,
                                bid.bidStatus,
                              )}
                              tone={getBidStatusTone(bid.bidStatus)}
                              showDot
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {bid.isEdited && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge
                                    label={t('loads:marketplace.bidEditedBadge')}
                                    tone="warning"
                                  />
                                  {bid.lastRevisedAtUtc && (
                                    <span className="text-[12px] text-ink-muted">
                                      {t('loads:marketplace.lastRevisedAt', {
                                        date: formatTimestamp(
                                          bid.lastRevisedAtUtc,
                                          lang,
                                        ),
                                      })}
                                    </span>
                                  )}
                                </div>
                              )}
                              <span className="text-[12px] text-ink-muted">
                                {t('loads:marketplace.submittedAt', {
                                  date: formatTimestamp(bid.createdAtUtc, lang),
                                })}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmAction === 'closeBidding'}
        tone="warning"
        title={t('loads:marketplace.closeBiddingConfirmTitle')}
        description={t('loads:marketplace.closeBiddingConfirmDesc', {
          cycleNumber: currentCycle?.cycleNumber ?? 1,
        })}
        confirmLabel={t('common:actions.confirm')}
        cancelLabel={t('common:actions.cancel')}
        busy={mutating}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'republish'}
        tone="neutral"
        title={t('loads:marketplace.republishConfirmTitle')}
        description={t('loads:marketplace.republishConfirmDesc', {
          nextCycle: (currentCycle?.cycleNumber ?? 0) + 1,
        })}
        confirmLabel={t('common:actions.confirm')}
        cancelLabel={t('common:actions.cancel')}
        busy={mutating}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setConfirmAction(null)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ShipperShell>
  );
}
