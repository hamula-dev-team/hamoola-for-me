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
import { formatCurrencyLabel } from '../../../shared/utils/currencyLabels.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import {
  OpenDisputeModal,
  ReversalRequestModal,
} from '../components/AwardActionModals.tsx';
import { DispatchOrderWaybillModal } from '../components/DispatchOrderWaybillModal.tsx';
import { DispatchDocumentsCard } from '../components/DispatchDocumentsCard.tsx';
import { LoadAttachmentsSection } from '../components/LoadAttachmentsSection.tsx';
import { ShipperExecutionPanel } from '../components/ShipperExecutionPanel.tsx';
import type {
  LoadAttachmentDto,
  LoadAwardDto,
  LoadDetailDto,
  LoadDispatchDocumentsDto,
  OwnerMarketplaceBidDto,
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
  const [activeAward, setActiveAward] = useState<LoadAwardDto | null>(null);
  const [attachments, setAttachments] = useState<LoadAttachmentDto[]>([]);
  const [dispatchDocs, setDispatchDocs] = useState<LoadDispatchDocumentsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'notFound' | 'forbidden' | 'failed'>('none');
  const [bidSortMode, setBidSortMode] = useState<'price' | 'reliability'>('price');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [acceptingBid, setAcceptingBid] = useState<OwnerMarketplaceBidDto | null>(null);
  const [rejectingBid, setRejectingBid] = useState<OwnerMarketplaceBidDto | null>(null);
  const [reversalModalOpen, setReversalModalOpen] = useState(false);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [waybillModalOpen, setWaybillModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'execution' | 'award' | 'bids' | 'attachments' | null>(null);
  const [reversalResponseNotes, setReversalResponseNotes] = useState('');
  const [mutating, setMutating] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const acceptBidIdempotencyRef = useRef<{ bidId: string; key: string } | null>(null);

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
        const [bundle, detail, marketOverview, loadAttachments, dispatchDocsDto] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.getById(loadId, { actorUserId, ownerAccountId }, false, controller.signal),
          shipperLoadsApi.getMarketplaceOverview(loadId, { actorUserId, ownerAccountId }, controller.signal),
          shipperLoadsApi
            .listAttachments(loadId, { actorUserId, ownerAccountId })
            .catch(() => []),
          shipperLoadsApi
            .getDispatchDocuments(loadId, { actorUserId, ownerAccountId }, controller.signal)
            .catch(() => null),
        ]);
        const shouldFetchAward =
          detail.loadStatus === 'EscrowFunded' ||
          detail.loadStatus === 'InTransit' ||
          detail.loadStatus === 'Disputed' ||
          detail.loadStatus === 'Completed' ||
          detail.loadStatus === 'Cancelled' ||
          marketOverview.currentCycle?.cycleStatus === 'Awarded';
        const awardDto = shouldFetchAward
          ? await shipperLoadsApi
              .getActiveAward(loadId, { actorUserId, ownerAccountId }, controller.signal)
              .catch(() => null)
          : null;
        if (controller.signal.aborted) return;

        setCatalogs(bundle);
        setLoad(detail);
        setOverview(marketOverview);
        setActiveAward(awardDto);
        setAttachments(Array.isArray(loadAttachments) ? loadAttachments : []);
        setDispatchDocs(dispatchDocsDto);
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
        const [bundle, detail, marketOverview, loadAttachments, dispatchDocsDto] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.getById(loadId, { actorUserId, ownerAccountId }, false, controller.signal),
          shipperLoadsApi.getMarketplaceOverview(loadId, { actorUserId, ownerAccountId }, controller.signal),
          shipperLoadsApi
            .listAttachments(loadId, { actorUserId, ownerAccountId })
            .catch(() => []),
          shipperLoadsApi
            .getDispatchDocuments(loadId, { actorUserId, ownerAccountId }, controller.signal)
            .catch(() => null),
        ]);
        const shouldFetchAward =
          detail.loadStatus === 'EscrowFunded' ||
          detail.loadStatus === 'InTransit' ||
          detail.loadStatus === 'Disputed' ||
          detail.loadStatus === 'Completed' ||
          detail.loadStatus === 'Cancelled' ||
          marketOverview.currentCycle?.cycleStatus === 'Awarded';
        const awardDto = shouldFetchAward
          ? await shipperLoadsApi
              .getActiveAward(loadId, { actorUserId, ownerAccountId }, controller.signal)
              .catch(() => null)
          : null;
        if (controller.signal.aborted) return;
        setCatalogs(bundle);
        setLoad(detail);
        setOverview(marketOverview);
        setActiveAward(awardDto);
        setAttachments(Array.isArray(loadAttachments) ? loadAttachments : []);
        setDispatchDocs(dispatchDocsDto);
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

  const handleAcceptBidConfirm = async () => {
    if (!overview || !acceptingBid) return;
    setMutating(true);
    try {
      const currentAttempt = acceptBidIdempotencyRef.current;
      const idempotencyKey =
        currentAttempt && currentAttempt.bidId === acceptingBid.bidId
          ? currentAttempt.key
          : typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `accept-${acceptingBid.bidId}-${Date.now()}`;
      acceptBidIdempotencyRef.current = { bidId: acceptingBid.bidId, key: idempotencyKey };

      await shipperLoadsApi.acceptBid(
        overview.currentCycle.publishingCycleId,
        acceptingBid.bidId,
        {
          expectedCycleVersion: overview.currentCycle.cycleVersion,
          expectedBidVersion: acceptingBid.bidVersion,
          idempotencyKey,
        },
        { actorUserId, ownerAccountId },
      );
      acceptBidIdempotencyRef.current = null;
      pushToast('success', t('loads:marketplace.toasts.bidAccepted'));
      setAcceptingBid(null);
      await fetchOverview(false);
    } catch (err) {
      if (err instanceof ShipperApiError) {
        if (err.code === 'Marketplace.Awards.ProviderTemporarilyUnavailable') {
          acceptBidIdempotencyRef.current = null;
          pushToast('error', t('loads:marketplace.errors.providerTemporarilyUnavailable'));
          await fetchOverview(false);
        } else {
          const isAmbiguous =
            err.kind === 'apiUnavailable' ||
            err.kind === 'serverError' ||
            err.httpStatus === 408 ||
            err.httpStatus === 429 ||
            (err.httpStatus !== undefined && err.httpStatus >= 500);
          if (!isAmbiguous) {
            acceptBidIdempotencyRef.current = null;
          }
          pushToast(
            'error',
            isAmbiguous
              ? t('loads:marketplace.errors.acceptOutcomePending')
              : err.message || t('common:errors.serverError'),
          );
          if (err.kind === 'conflict') {
            await fetchOverview(false);
          }
        }
      } else {
        pushToast('error', t('loads:marketplace.errors.acceptOutcomePending'));
      }
      setAcceptingBid(null);
    } finally {
      setMutating(false);
    }
  };

  const handleRejectBidConfirm = async () => {
    if (!overview || !rejectingBid) return;
    setMutating(true);
    try {
      await shipperLoadsApi.rejectBid(
        overview.currentCycle.publishingCycleId,
        rejectingBid.bidId,
        { expectedBidVersion: rejectingBid.bidVersion },
        { actorUserId, ownerAccountId },
      );
      pushToast('success', t('loads:marketplace.toasts.bidRejected'));
      setRejectingBid(null);
      await fetchOverview(false);
    } catch (err) {
      if (err instanceof ShipperApiError) {
        pushToast('error', err.message || t('common:errors.serverError'));
        if (err.kind === 'conflict') {
          await fetchOverview(false);
        }
      } else {
        pushToast('error', t('common:errors.serverError'));
      }
      setRejectingBid(null);
    } finally {
      setMutating(false);
    }
  };

  const handleSubmitReversal = async (reasonCode: string, reasonDetails: string) => {
    if (!activeAward) return;
    setMutating(true);
    try {
      await shipperLoadsApi.submitReversal(
        activeAward.awardId,
        { reasonCode, reasonDetails },
        { actorUserId, ownerAccountId },
      );
      pushToast('success', t('loads:marketplace.toasts.reversalSubmitted'));
      setReversalModalOpen(false);
      await fetchOverview(false);
    } catch (err) {
      pushToast(
        'error',
        err instanceof ShipperApiError
          ? err.message || t('common:errors.serverError')
          : t('common:errors.serverError'),
      );
    } finally {
      setMutating(false);
    }
  };

  const handleOpenDispute = async (disputeCategory: string, claimSummary: string) => {
    if (!activeAward) return;
    setMutating(true);
    try {
      const created = await shipperLoadsApi.openDispute(
        {
          awardId: activeAward.awardId,
          disputeCategory,
          claimSummary,
        },
        { actorUserId, ownerAccountId },
      );
      pushToast(
        'success',
        t('loads:marketplace.toasts.disputeOpened', { code: created.disputeCode }),
      );
      setDisputeModalOpen(false);
      await fetchOverview(false);
    } catch (err) {
      pushToast(
        'error',
        err instanceof ShipperApiError
          ? err.message || t('common:errors.serverError')
          : t('common:errors.serverError'),
      );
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
      )} ${lang === 'en' ? '→' : '←'} ${resolveStopDisplayLabel(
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
  const isExecutionStage = Boolean(
    load && ['EscrowFunded', 'InTransit', 'Completed', 'Disputed'].includes(load.loadStatus),
  );
  const showBidsTab = !(activeAward?.awardSource === 'InstantBook' && (overview?.bids.length ?? 0) === 0);
  const resolvedTab: 'execution' | 'award' | 'bids' | 'attachments' =
    activeTab ?? (isExecutionStage ? 'execution' : 'bids');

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
                  label={t(`loads:table.loadStatuses.${load.loadStatus}`, {
                    defaultValue: load.loadStatus,
                  })}
                  tone={
                    load.loadStatus === 'Disputed' || load.loadStatus === 'Cancelled'
                      ? 'danger'
                      : load.loadStatus === 'Suspended'
                        ? 'warning'
                        : load.loadStatus === 'Published'
                          ? 'info'
                          : 'success'
                  }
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
            {load && (
              <button
                type="button"
                onClick={() => setWaybillModalOpen(true)}
                className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                <AppIcon name="fileText" size="sm" />
                <span>{lang === 'en' ? 'Dispatch Waybill' : 'بوليصة الشحن'}</span>
              </button>
            )}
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

            {isExecutionStage && (
              <nav
                aria-label={lang === 'en' ? 'Load workspace sections' : 'أقسام ملف الحمولة'}
                className="flex flex-wrap gap-2 border-b border-line pb-2"
              >
                {(
                  [
                    { key: 'execution' as const, label: lang === 'en' ? 'Execution & Delivery' : 'التنفيذ وإثبات التسليم' },
                    ...(activeAward ? [{ key: 'award' as const, label: lang === 'en' ? 'Assignment & Escrow' : 'الإسناد وتأكيد الدفع' }] : []),
                    ...(showBidsTab ? [{ key: 'bids' as const, label: lang === 'en' ? `Bids (${overview.bids.length})` : `العروض (${overview.bids.length})` }] : []),
                    { key: 'attachments' as const, label: lang === 'en' ? `Attachments (${attachments.length})` : `المرفقات (${attachments.length})` },
                  ]
                ).map((tabItem) => {
                  const isActive = resolvedTab === tabItem.key;
                  return (
                    <button
                      key={tabItem.key}
                      type="button"
                      onClick={() => setActiveTab(tabItem.key)}
                      className={`min-h-[38px] cursor-pointer rounded-[11px] px-4 text-[13px] font-bold transition-colors ${
                        isActive
                          ? 'bg-primary text-on-accent'
                          : 'border border-line-subtle bg-surface text-ink-secondary hover:border-primary hover:text-ink'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  );
                })}
              </nav>
            )}

            {(!isExecutionStage || resolvedTab === 'bids') && (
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
            )}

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

            {activeAward && (!isExecutionStage || resolvedTab === 'award') && (
              <section className="shipper-surface-card space-y-4 rounded-[16px] border border-primary/30 bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-[16px] font-bold text-ink">
                      {t('loads:marketplace.awardSectionTitle')}
                    </h2>
                    <StatusBadge
                      label={t(
                        `loads:marketplace.awardStatuses.${activeAward.awardStatus}`,
                        activeAward.awardStatus,
                      )}
                      tone={
                        activeAward.awardStatus === 'ActiveEscrowFunded'
                          ? 'success'
                          : activeAward.awardStatus === 'Disputed'
                            ? 'danger'
                            : 'warning'
                      }
                      showDot
                    />
                    {activeAward.activeDisputeCode && (
                      <StatusBadge
                        label={`${t('loads:marketplace.activeDisputeBadge')}: ${activeAward.activeDisputeCode}`}
                        tone="danger"
                        showDot
                      />
                    )}
                  </div>
                  {activeAward.awardStatus === 'ActiveEscrowFunded' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!activeAward.activeReversalRequestId && (
                        <button
                          type="button"
                          onClick={() => setReversalModalOpen(true)}
                          disabled={mutating}
                          className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-warning-border bg-warning-soft px-3.5 text-[13px] font-bold text-warning-strong hover:bg-warning hover:text-on-accent"
                        >
                          <span>{t('loads:marketplace.requestReversalBtn')}</span>
                        </button>
                      )}
                      {!activeAward.activeDisputeId && (
                        <button
                          type="button"
                          onClick={() => setDisputeModalOpen(true)}
                          disabled={mutating}
                          className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 text-[13px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent"
                        >
                          <span>{t('loads:marketplace.openDisputeBtn')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {activeAward.activeReversalRequestId && (
                  <div className="space-y-2.5 rounded-[12px] border border-warning-border bg-warning-soft/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-warning-strong">
                        <AppIcon name="alertTriangle" size="sm" />
                        <span className="text-[13.5px] font-bold">
                          {activeAward.activeReversalStatus === 'PendingCounterpartyResponse' &&
                          activeAward.activeReversalRequestedByRole === 'WinningProvider'
                            ? t('loads:marketplace.reversalPendingYourResponse')
                            : t('loads:marketplace.reversalActiveHeading')}
                        </span>
                      </div>
                      <StatusBadge
                        label={t(
                          `loads:marketplace.reversalStatuses.${activeAward.activeReversalStatus ?? ''}`,
                          { defaultValue: activeAward.activeReversalStatus ?? '' },
                        )}
                        tone="warning"
                      />
                    </div>
                    {activeAward.activeReversalReasonDetails && (
                      <p className="text-[13px] font-medium text-ink">
                        {activeAward.activeReversalReasonDetails}
                      </p>
                    )}
                    {activeAward.activeReversalStatus === 'PendingCounterpartyResponse' &&
                      activeAward.activeReversalRequestedByRole === 'WinningProvider' && (
                        <div className="space-y-2 border-t border-warning-border/60 pt-2.5">
                          <input
                            type="text"
                            maxLength={300}
                            disabled={mutating}
                            value={reversalResponseNotes}
                            onChange={(e) => setReversalResponseNotes(e.target.value)}
                            placeholder={t('loads:marketplace.reversalResponseNotesPlaceholder')}
                            className="shipper-input px-3 text-[13px]"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => {
                                if (!activeAward.activeReversalRequestId) return;
                                setMutating(true);
                                void shipperLoadsApi
                                  .respondToReversal(
                                    activeAward.activeReversalRequestId,
                                    {
                                      expectedVersion: activeAward.activeReversalVersion ?? 1,
                                      approve: true,
                                      notes: reversalResponseNotes.trim() || null,
                                    },
                                    { actorUserId, ownerAccountId },
                                  )
                                  .then(() => {
                                    setReversalResponseNotes('');
                                    pushToast('success', t('loads:marketplace.toasts.reversalApproved'));
                                    return fetchOverview(false);
                                  })
                                  .catch((err) => {
                                    pushToast(
                                      'error',
                                      err instanceof ShipperApiError
                                        ? err.message || t(`common:errors.${err.kind}`)
                                        : t('common:errors.serverError'),
                                    );
                                  })
                                  .finally(() => setMutating(false));
                              }}
                              className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                            >
                              <AppIcon name="check" size="xs" />
                              <span>{t('loads:marketplace.approveReversalBtn')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => {
                                if (!activeAward.activeReversalRequestId) return;
                                setMutating(true);
                                void shipperLoadsApi
                                  .respondToReversal(
                                    activeAward.activeReversalRequestId,
                                    {
                                      expectedVersion: activeAward.activeReversalVersion ?? 1,
                                      approve: false,
                                      notes: reversalResponseNotes.trim() || null,
                                    },
                                    { actorUserId, ownerAccountId },
                                  )
                                  .then(() => {
                                    setReversalResponseNotes('');
                                    pushToast('success', t('loads:marketplace.toasts.reversalRejected'));
                                    return fetchOverview(false);
                                  })
                                  .catch((err) => {
                                    pushToast(
                                      'error',
                                      err instanceof ShipperApiError
                                        ? err.message || t(`common:errors.${err.kind}`)
                                        : t('common:errors.serverError'),
                                    );
                                  })
                                  .finally(() => setMutating(false));
                              }}
                              className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent disabled:opacity-50"
                            >
                              <AppIcon name="close" size="xs" />
                              <span>{t('loads:marketplace.rejectReversalBtn')}</span>
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                    <p className="text-[12px] font-semibold text-ink-muted">
                      {t('loads:marketplace.winningCarrierLabel')}
                    </p>
                    <p className="mt-1 text-[14px] font-bold text-ink">
                      {activeAward.winningProviderDisplayName ||
                        t(
                          `loads:marketplace.bidderTypes.${activeAward.winningProviderType}`,
                          activeAward.winningProviderType,
                        )}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                    <p className="text-[12px] font-semibold text-ink-muted">
                      {t('loads:marketplace.awardSource')}
                    </p>
                    <p className="mt-1 text-[14px] font-bold text-ink">
                      {t(
                        `loads:marketplace.awardSources.${activeAward.awardSource}`,
                        activeAward.awardSource,
                      )}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                    <p className="text-[12px] font-semibold text-ink-muted">
                      {t('loads:marketplace.agreedFreight')}
                    </p>
                    <p className="mt-1 text-[14px] font-bold tabular-nums text-ink">
                      <bdi dir="ltr">{activeAward.agreedFreightAmount.toLocaleString()} {activeAward.loadCurrency}</bdi>
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                    <p className="text-[12px] font-semibold text-ink-muted">
                      {t('loads:marketplace.ownerFee')}
                    </p>
                    <p className="mt-1 text-[14px] font-bold tabular-nums text-ink">
                      <bdi dir="ltr">{activeAward.ownerFeeAmount.toLocaleString()} {activeAward.loadCurrency}</bdi>
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-primary/25 bg-primary-soft/40 p-3.5">
                    <p className="text-[12px] font-semibold text-primary-text">
                      {t('loads:marketplace.totalEscrowHeld')}
                    </p>
                    <p className="mt-1 text-[15px] font-extrabold tabular-nums text-primary-text">
                      <bdi dir="ltr">{activeAward.totalOwnerEscrowAmount.toLocaleString()} {activeAward.loadCurrency}</bdi>
                    </p>
                  </div>
                </div>
              </section>
            )}

            {showBidsTab && (!isExecutionStage || resolvedTab === 'bids') && (
            <section className="shipper-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
                <div>
                  <h2 className="text-[16px] font-bold text-ink">
                    {t('loads:marketplace.bidsSectionTitle')}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    {t('loads:marketplace.bidsPrivacyNote')}
                  </p>
                </div>
                {overview.bids.length > 1 && (
                  <div className="flex items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle p-1 text-[12px] font-bold">
                    <button
                      type="button"
                      onClick={() => setBidSortMode('price')}
                      className={`min-h-[32px] cursor-pointer rounded-[8px] px-3 transition ${
                        bidSortMode === 'price'
                          ? 'bg-primary text-on-accent'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t('loads:marketplace.sortByPrice')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBidSortMode('reliability')}
                      className={`min-h-[32px] cursor-pointer rounded-[8px] px-3 transition ${
                        bidSortMode === 'reliability'
                          ? 'bg-primary text-on-accent'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t('loads:marketplace.sortByReliability')}
                    </button>
                  </div>
                )}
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
                        <th className="px-4 py-3 text-start">
                          {t('loads:marketplace.colActions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle text-[13.5px]">
                      {[...overview.bids]
                        .sort((a, b) => {
                          if (bidSortMode === 'reliability') {
                            const scoreA =
                              (a.carrierReliability?.isSampleSufficient
                                ? (a.carrierReliability.completionRatePercent ?? 0)
                                : -1) +
                              (a.carrierReliability?.isRatingSampleSufficient
                                ? (a.carrierReliability.averageRating ?? 0) * 10
                                : 0);
                            const scoreB =
                              (b.carrierReliability?.isSampleSufficient
                                ? (b.carrierReliability.completionRatePercent ?? 0)
                                : -1) +
                              (b.carrierReliability?.isRatingSampleSufficient
                                ? (b.carrierReliability.averageRating ?? 0) * 10
                                : 0);
                            if (scoreB !== scoreA) return scoreB - scoreA;
                          }
                          return a.offeredAmount - b.offeredAmount;
                        })
                        .map((bid) => (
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
                            {bid.carrierReliability && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <StatusBadge
                                  tone={
                                    bid.carrierReliability.reliabilityTier === 'HighReliability'
                                      ? 'success'
                                      : bid.carrierReliability.reliabilityTier === 'SteadyPerformance'
                                        ? 'info'
                                        : bid.carrierReliability.reliabilityTier === 'UnderMonitoring'
                                          ? 'warning'
                                          : 'neutral'
                                  }
                                  label={
                                    bid.carrierReliability.isSampleSufficient &&
                                    bid.carrierReliability.completionRatePercent !== null
                                      ? `${t(`loads:marketplace.reliabilityTiers.${bid.carrierReliability.reliabilityTier}`, { defaultValue: bid.carrierReliability.reliabilityTier })} • ${t('loads:marketplace.reliabilityCompletion', { rate: bid.carrierReliability.completionRatePercent })}`
                                      : t('loads:marketplace.reliabilityTiers.NewVerified')
                                  }
                                />
                                {bid.carrierReliability.isRatingSampleSufficient &&
                                  bid.carrierReliability.averageRating !== null && (
                                    <span
                                      dir="ltr"
                                      className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-warning-strong"
                                    >
                                      ★ {bid.carrierReliability.averageRating.toFixed(1)}{' '}
                                      <span dir="auto" className="font-semibold">
                                        {t('loads:marketplace.reliabilityReviews', {
                                          count: bid.carrierReliability.publishedRatingsCount,
                                        })}
                                      </span>
                                    </span>
                                  )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-bold tabular-nums text-ink">
                            <bdi dir="auto">{bid.offeredAmount.toLocaleString('en-US')} {formatCurrencyLabel(bid.currencyCode, lang)}</bdi>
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
                          <td className="px-4 py-3.5">
                            {bid.bidStatus === 'Pending' &&
                            currentCycle.cycleStatus === 'Published' &&
                            !hasActiveHold &&
                            !activeAward ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setAcceptingBid(bid)}
                                  disabled={mutating}
                                  className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <AppIcon name="check" size="xs" />
                                  <span>{t('loads:marketplace.acceptBidBtn')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectingBid(bid)}
                                  disabled={mutating}
                                  className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 text-[12.5px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <AppIcon name="close" size="xs" />
                                  <span>{t('loads:marketplace.rejectBidBtn')}</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[12px] text-ink-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            )}

            {/* Live PH06-PH09 Execution, Delivery OTP, ePOD & Post-Closure Claims */}
            {isExecutionStage && resolvedTab === 'execution' && load && (
              <div className="space-y-4">
                {dispatchDocs && dispatchDocs.items.some((i) => i.requirementStage === 'RequiredBeforeDispatch' && i.status !== 'Satisfied') && (
                  <DispatchDocumentsCard
                    loadId={load.loadId}
                    dispatchDocs={dispatchDocs}
                    lang={lang}
                    onRefresh={() => fetchOverview(false)}
                    onNotify={(tone, msg) => pushToast(tone, msg)}
                  />
                )}
                <ShipperExecutionPanel
                  loadId={load.loadId}
                  actor={{ actorUserId, ownerAccountId }}
                  lang={lang}
                  onNotifySuccess={(msg) => pushToast('success', msg)}
                  onNotifyError={(msg) => pushToast('error', msg)}
                  onLifecycleMutated={() => void fetchOverview(false)}
                />
              </div>
            )}

            {/* Published Load Attachments (Photos & Protected Documents) */}
            {(!isExecutionStage || resolvedTab === 'attachments') && (
            <div className="space-y-4">
              {dispatchDocs && dispatchDocs.items.length > 0 && load && (
                <DispatchDocumentsCard
                  loadId={load.loadId}
                  dispatchDocs={dispatchDocs}
                  lang={lang}
                  onRefresh={() => fetchOverview(false)}
                  onNotify={(tone, msg) => pushToast(tone, msg)}
                />
              )}
              <section className="shipper-surface-card rounded-[16px] border border-line-subtle bg-surface p-5">
                <div className="mb-4 border-b border-line-subtle pb-3">
                  <h2 className="text-[16px] font-bold text-ink">
                    {t('loads:editor.attachments.stepTitle')}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {t('loads:editor.attachments.stepDescription')}
                  </p>
                </div>
                <LoadAttachmentsSection
                  attachments={attachments}
                  documentTypes={catalogs?.cargo.documentTypes ?? []}
                  lang={lang}
                  isEditing={false}
                  uploading={false}
                  cargoPhotoRequired={false}
                  isEscrowFunded={
                    Boolean(activeAward && activeAward.awardStatus === 'ActiveEscrowFunded') ||
                    Boolean(load && ['EscrowFunded', 'InTransit', 'Completed', 'Disputed'].includes(load.loadStatus))
                  }
                  limits={{
                    maxPhotos: catalogs?.governance?.limits?.maxCargoPhotosPerLoad ?? 6,
                    maxDocs: catalogs?.governance?.limits?.maxSupportingDocsPerLoad ?? 5,
                    maxPhotoSizeMb: catalogs?.governance?.limits?.maxCargoPhotoSizeMb ?? 10,
                    maxDocSizeMb: catalogs?.governance?.limits?.maxSupportingDocSizeMb ?? 25,
                  }}
                />
              </section>
            </div>
            )}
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

      <ConfirmDialog
        open={Boolean(acceptingBid)}
        tone="neutral"
        title={t('loads:marketplace.acceptBidConfirmTitle')}
        description={(() => {
          const freight = acceptingBid?.offeredAmount ?? 0;
          const rate = currentCycle?.ownerCommissionRateSnapshot ?? 0;
          const fee = Math.round(freight * rate * 100) / 100;
          const total = Math.round((freight + fee) * 100) / 100;
          return t('loads:marketplace.acceptBidConfirmDescDetailed', {
            bidder: acceptingBid?.bidderDisplayName ?? '',
            freight: freight.toLocaleString(),
            rate: `${Number((rate * 100).toFixed(2))}%`,
            fee: fee.toLocaleString(),
            total: total.toLocaleString(),
            currency: acceptingBid?.currencyCode ?? '',
          });
        })()}
        confirmLabel={t('loads:marketplace.acceptBidBtn')}
        cancelLabel={t('common:actions.cancel')}
        busy={mutating}
        onConfirm={() => void handleAcceptBidConfirm()}
        onCancel={() => setAcceptingBid(null)}
      />

      <ConfirmDialog
        open={Boolean(rejectingBid)}
        tone="danger"
        title={t('loads:marketplace.rejectBidConfirmTitle')}
        description={t('loads:marketplace.rejectBidConfirmDesc', {
          bidder: rejectingBid?.bidderDisplayName ?? '',
          amount: (rejectingBid?.offeredAmount ?? 0).toLocaleString(),
          currency: rejectingBid?.currencyCode ?? '',
        })}
        confirmLabel={t('loads:marketplace.rejectBidBtn')}
        cancelLabel={t('common:actions.cancel')}
        busy={mutating}
        onConfirm={() => void handleRejectBidConfirm()}
        onCancel={() => setRejectingBid(null)}
      />

      <ReversalRequestModal
        open={reversalModalOpen}
        busy={mutating}
        onClose={() => setReversalModalOpen(false)}
        onSubmit={(code, details) => void handleSubmitReversal(code, details)}
      />

      <OpenDisputeModal
        open={disputeModalOpen}
        busy={mutating}
        onClose={() => setDisputeModalOpen(false)}
        onSubmit={(category, summary) => void handleOpenDispute(category, summary)}
      />

      {load && (
        <DispatchOrderWaybillModal
          open={waybillModalOpen}
          onClose={() => setWaybillModalOpen(false)}
          data={{
            publicLoadNumber: load.publicLoadNumber,
            statusLabel: t(`loads:table.loadStatuses.${load.loadStatus}`, {
              defaultValue: load.loadStatus,
            }),
            isAwardedOrFunded: Boolean(activeAward) || ['EscrowFunded', 'InTransit', 'Completed', 'Disputed'].includes(load.loadStatus),
            shipperName: lang === 'en' ? 'Verified Shipper Account' : 'الشاحن الموثّق',
            carrierName:
              activeAward?.winningProviderDisplayName ||
              (activeAward?.winningProviderType
                ? t(`loads:marketplace.bidderTypes.${activeAward.winningProviderType}`, {
                    defaultValue: lang === 'en' ? 'Verified Carrier' : 'شريك نقل موثّق',
                  })
                : lang === 'en'
                  ? 'Pending Carrier Award'
                  : 'بانتظار إسناد الحمولة لشريك نقل'),
            originCityLabel: resolveStopDisplayLabel(
              {
                regionId: pickupStop?.regionId ?? null,
                cityId: pickupStop?.cityId ?? null,
                hubId: pickupStop?.logisticsHubId ?? null,
                customCityName: pickupStop?.customCityName ?? null,
              },
              catalogs,
              lang,
            ),
            originFacility: pickupStop?.facilityName,
            originAddress: pickupStop?.addressLine,
            originContactName: pickupStop?.contactName,
            originContactPhone: pickupStop?.contactPhone,
            destinationCityLabel: resolveStopDisplayLabel(
              {
                regionId: dropoffStop?.regionId ?? null,
                cityId: dropoffStop?.cityId ?? null,
                hubId: dropoffStop?.logisticsHubId ?? null,
                customCityName: dropoffStop?.customCityName ?? null,
              },
              catalogs,
              lang,
            ),
            destinationFacility: dropoffStop?.facilityName,
            destinationAddress: dropoffStop?.addressLine,
            destinationContactName: dropoffStop?.contactName,
            destinationContactPhone: dropoffStop?.contactPhone,
            pickupWindowUtc: load.pickupWindowStartUtc,
            deliveryDeadlineUtc: load.deliveryDeadlineUtc,
            cargoCategoryLabel: load.customCargoCategoryName,
            weightKg: load.estimatedTotalWeightKg,
            handlingInstructions: load.handlingInstructions,
            agreedFreightAmount: activeAward?.agreedFreightAmount ?? load.freightPriceAmount,
            currencyCode: activeAward?.loadCurrency ?? load.loadCurrency,
            escrowReference: activeAward?.escrowOperationId ?? load.loadId,
          }}
        />
      )}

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
