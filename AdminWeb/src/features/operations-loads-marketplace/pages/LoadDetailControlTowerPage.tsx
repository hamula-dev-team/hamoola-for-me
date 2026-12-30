import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import {
  deriveAdminPortalRole,
  useAdminStore,
} from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  PhaseStepperTimeline,
  type PhaseStepItem,
} from '../../../shared/components/ui/PhaseStepperTimeline.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { AdminLoadExecutionTab } from '../../operations-execution/index.ts';
import { loadsMarketplaceApi } from '../api/loadsMarketplaceApi.ts';
import { CargoAttachmentGallery } from '../components/CargoAttachmentGallery.tsx';
import { LoadRouteMapCard } from '../components/LoadRouteMapCard.tsx';
import { validateAdminReason } from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatDateTimeShort,
  formatMoney,
  type HoldCategory,
  type LoadOperationRecordDto,
  type MarketplaceFieldError,
} from '../types/loadsMarketplace.types.ts';

type DetailTabKey = 'overview' | 'cargo' | 'cycles' | 'award' | 'execution' | 'media' | 'audit';

const DETAIL_TABS: readonly DetailTabKey[] = [
  'overview',
  'cargo',
  'cycles',
  'award',
  'execution',
  'media',
  'audit',
] as const;

type PendingAction =
  | { kind: 'placeHold'; category: Extract<HoldCategory, 'Operational' | 'Financial'> }
  | { kind: 'liftHold'; holdId: string; version: number }
  | { kind: 'closeCycle'; cycleId: string; version: number }
  | { kind: 'disqualifyBid'; bidId: string; version: number }
  | { kind: 'quarantineAttachment'; attachmentId: string; reason: string }
  | null;

function isDetailTab(v: string | null): v is DetailTabKey {
  return (
    v === 'overview' ||
    v === 'cargo' ||
    v === 'cycles' ||
    v === 'award' ||
    v === 'execution' ||
    v === 'media' ||
    v === 'audit'
  );
}

function buildLifecycleSteps(
  load: LoadOperationRecordDto,
  t: (k: string) => string,
): PhaseStepItem[] {
  const isException =
    load.loadStatus === 'Suspended' ||
    load.loadStatus === 'Disputed' ||
    load.loadStatus === 'Cancelled';
  const orderMap: Record<string, number> = {
    Draft: 0,
    Published: 2,
    Suspended: 2,
    EscrowFunded: 3,
    Disputed: 3,
    InTransit: 4,
    Completed: 5,
    Cancelled: 2,
  };
  const currentIdx = orderMap[load.loadStatus] ?? 1;

  const defs: Array<{ id: string; code: string; label: string }> = [
    { id: 'intake', code: '1', label: t('loadsMarketplace:detail.phaseIntake') },
    { id: 'publish', code: '2', label: t('loadsMarketplace:detail.phasePublish') },
    { id: 'bidding', code: '3', label: t('loadsMarketplace:detail.phaseBidding') },
    { id: 'award', code: '4', label: t('loadsMarketplace:detail.phaseAward') },
    { id: 'transit', code: '5', label: t('loadsMarketplace:detail.phaseTransit') },
    { id: 'complete', code: '6', label: t('loadsMarketplace:detail.phaseComplete') },
  ];

  return defs.map((step, idx) => ({
    ...step,
    status:
      load.loadStatus === 'Completed' || idx < currentIdx
        ? 'completed'
        : idx === currentIdx
          ? isException
            ? 'exception'
            : 'active'
          : 'pending',
  }));
}

/** Dedicated full-page Load Control Tower (`/operations/loads-marketplace/:loadId`) with 6 clean tabs. */
export function LoadDetailControlTowerPage() {
  const { loadId = '' } = useParams<{ loadId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation(['loadsMarketplace', 'common']);
  const { currentStaff } = useAdminStore();
  const role = deriveAdminPortalRole(
    currentStaff.roles,
    currentStaff.departmentCode,
  );

  const tabParam = searchParams.get('tab');
  const activeTab: DetailTabKey = isDetailTab(tabParam) ? tabParam : 'overview';

  const setActiveTab = (tab: DetailTabKey) => {
    setSearchParams(tab === 'overview' ? {} : { tab }, { replace: true });
  };

  const [load, setLoad] = useState<LoadOperationRecordDto | null>(null);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [holdReason, setHoldReason] = useState('');
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [holdModalCategory, setHoldModalCategory] = useState<
    Extract<HoldCategory, 'Operational' | 'Financial'>
  >('Operational');
  const [liftModalHold, setLiftModalHold] = useState<{
    holdId: string;
    version: number;
    category: HoldCategory;
  } | null>(null);
  const [cycleReason, setCycleReason] = useState('');
  const [selectedBidId, setSelectedBidId] = useState<string | null>(null);
  const [bidReason, setBidReason] = useState('');
  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const canManageOperational = role === 'SuperAdmin' || role === 'Admin';
  const canManageFinancial = role === 'SuperAdmin' || role === 'FinanceAdmin';
  const isFinanceOnly = role === 'FinanceAdmin';

  const openPlaceHoldModal = (defaultCat?: Extract<HoldCategory, 'Operational' | 'Financial'>) => {
    const resolved =
      defaultCat ?? (canManageOperational ? 'Operational' : 'Financial');
    setHoldModalCategory(resolved);
    setHoldReason('');
    setFieldError(null);
    setHoldModalOpen(true);
  };

  const openLiftHoldModal = (holdId: string, version: number, category: HoldCategory) => {
    setHoldReason('');
    setFieldError(null);
    setLiftModalHold({ holdId, version, category });
  };

  const submitPlaceHold = async () => {
    if (!load) return;
    const err = validateAdminReason('holdReason', holdReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const updated = await loadsMarketplaceApi.placeHold(load.loadId, {
        concurrencyVersion: load.draftVersion,
        holdCategory: holdModalCategory,
        reasonCode: holdModalCategory === 'Financial' ? 'FINANCIAL_HOLD' : 'ADMIN_HOLD',
        reasonNotes: holdReason.trim(),
      });
      setLoad(updated);
      setHoldReason('');
      setHoldModalOpen(false);
      pushToast(
        'info',
        t(
          holdModalCategory === 'Financial'
            ? 'loadsMarketplace:toasts.financialHoldPlaced'
            : 'loadsMarketplace:toasts.operationalHoldPlaced',
        ),
      );
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  const submitLiftHold = async () => {
    if (!load || !liftModalHold) return;
    const err = validateAdminReason('holdReason', holdReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const updated = await loadsMarketplaceApi.liftHold(load.loadId, liftModalHold.holdId, {
        concurrencyVersion: liftModalHold.version,
        liftNotes: holdReason.trim(),
      });
      setLoad(updated);
      setHoldReason('');
      setLiftModalHold(null);
      pushToast('success', t('loadsMarketplace:toasts.holdLifted'));
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!loadId) {
      queueMicrotask(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setNotFound(true);
      });
      return () => controller.abort();
    }

    Promise.allSettled([
      loadsMarketplaceApi.getLoadDetails(loadId, controller.signal),
      currenciesApi.listPublicActiveCurrencies(),
    ]).then(([loadRes, curRes]) => {
      if (controller.signal.aborted) return;
      if (loadRes.status === 'fulfilled') {
        setLoad(loadRes.value);
      } else {
        setLoad(null);
        setNotFound(true);
      }
      if (curRes.status === 'fulfilled') {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) {
          next[c.currencyCode] = c.decimalPlaces;
        }
        setDecimalsMap(next);
      }
      setLoading(false);
    });

    return () => controller.abort();
  }, [loadId]);

  const reloadLoad = async () => {
    if (!loadId) return;
    setLoading(true);
    try {
      const detailed = await loadsMarketplaceApi.getLoadDetails(loadId);
      setLoad(detailed);
      setNotFound(false);
      setActionError(null);
    } catch {
      setActionError(t('common:errors.unknown'));
    } finally {
      setLoading(false);
    }
  };

  const handleMutationError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        pushToast('error', t('loadsMarketplace:toasts.conflictReloaded'));
        void reloadLoad();
        return;
      }
      if (err.kind === 'forbidden') {
        setActionError(t('common:errors.http.forbidden'));
        return;
      }
      if (err.kind === 'validation' && err.message) {
        setActionError(err.message);
        return;
      }
    }
    setActionError(t('common:errors.unknown'));
  };

  const executeConfirmedAction = async () => {
    if (!load || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setBusy(true);
    setActionError(null);
    try {
      let updated: LoadOperationRecordDto | null = null;
      if (action.kind === 'placeHold') {
        updated = await loadsMarketplaceApi.placeHold(load.loadId, {
          concurrencyVersion: load.draftVersion,
          holdCategory: action.category,
          reasonCode: action.category === 'Financial' ? 'FINANCIAL_HOLD' : 'ADMIN_HOLD',
          reasonNotes: holdReason,
        });
        setHoldReason('');
        pushToast(
          'info',
          t(
            action.category === 'Financial'
              ? 'loadsMarketplace:toasts.financialHoldPlaced'
              : 'loadsMarketplace:toasts.operationalHoldPlaced',
          ),
        );
      } else if (action.kind === 'liftHold') {
        updated = await loadsMarketplaceApi.liftHold(load.loadId, action.holdId, {
          concurrencyVersion: action.version,
          liftNotes: holdReason,
        });
        setHoldReason('');
        pushToast('success', t('loadsMarketplace:toasts.holdLifted'));
      } else if (action.kind === 'closeCycle') {
        updated = await loadsMarketplaceApi.closeCycleByAdmin(load.loadId, action.cycleId, {
          concurrencyVersion: action.version,
          reasonCode: 'CLOSED_BY_ADMIN',
          notes: cycleReason,
        });
        setCycleReason('');
        pushToast('info', t('loadsMarketplace:toasts.cycleClosed'));
      } else if (action.kind === 'disqualifyBid') {
        updated = await loadsMarketplaceApi.disqualifyBid(load.loadId, action.bidId, {
          concurrencyVersion: action.version,
          reason: bidReason,
        });
        setSelectedBidId(null);
        setBidReason('');
        pushToast('info', t('loadsMarketplace:toasts.bidDisqualified'));
      } else if (action.kind === 'quarantineAttachment') {
        updated = await loadsMarketplaceApi.quarantineAttachment(
          load.loadId,
          action.attachmentId,
          { reason: action.reason },
        );
        pushToast('info', t('loadsMarketplace:toasts.attachmentQuarantined'));
      }
      if (updated) {
        setLoad(updated);
      }
    } catch (err) {
      handleMutationError(err);
    } finally {
      setBusy(false);
    }
  };

  const activeHolds = (load?.holds ?? []).filter((h) => h.isActive);
  const weightTon = load ? Math.round((load.estimatedTotalWeightKg / 1000) * 10) / 10 : 0;
  const currency = load?.currencyCode ?? 'YER';
  const roleLabel = (actorRole: string) =>
    t(`loadsMarketplace:actorRoles.${actorRole}`, { defaultValue: actorRole });

  const tabCount = (key: DetailTabKey): number | null => {
    if (!load) return null;
    switch (key) {
      case 'cargo':
        return (load.items ?? []).length;
      case 'cycles':
        return (load.bids ?? []).length;
      case 'award':
        return (load.linkedReversals ?? []).length + (load.linkedDisputes ?? []).length;
      case 'media':
        return (load.attachments ?? []).length;
      case 'audit':
        return (load.statusHistory ?? []).length;
      default:
        return null;
    }
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.marketplace'),
        t('loadsMarketplace:pageTitle'),
        load ? load.publicLoadNumber : t('loadsMarketplace:detail.pageBreadcrumb'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
      syncVersionLabel={t('loadsMarketplace:syncLabel')}
    >
      <div className="space-y-4">
        {/* Top Action & Identity Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/operations/loads-marketplace')}
              className="btn-secondary inline-flex h-10 items-center gap-2 px-3.5 text-[13px]"
            >
              <AppIcon name="chevronRight" size="xs" className="ltr:rotate-180" />
              <span>{t('loadsMarketplace:actions.backToList')}</span>
            </button>

            {load && (
              <>
                <h1
                  dir="ltr"
                  className="font-mono text-[22px] font-bold tracking-tight text-ink tabular-nums"
                >
                  {load.publicLoadNumber}
                </h1>
                <StatusBadge
                  label={t(`loadsMarketplace:loadStatuses.${load.loadStatus}`)}
                  tone={
                    load.loadStatus === 'Disputed' || load.loadStatus === 'Cancelled'
                      ? 'danger'
                      : load.loadStatus === 'Suspended'
                        ? 'warning'
                        : load.loadStatus === 'Completed' ||
                            load.loadStatus === 'EscrowFunded' ||
                            load.loadStatus === 'InTransit'
                          ? 'success'
                          : 'info'
                  }
                  showDot
                  pulseDot={load.loadStatus === 'Disputed'}
                />
                {load.isRestrictedOrHazardous && (
                  <StatusBadge label={t('loadsMarketplace:badges.restrictedHazmat')} tone="danger" />
                )}
                {load.requiresSpecialPermit && (
                  <StatusBadge label={t('loadsMarketplace:badges.specialPermit')} tone="warning" />
                )}
                {(load.hasActivePreHold || Boolean(load.activeCycle?.preHoldOperationId)) && (
                  <StatusBadge
                    label={t('loadsMarketplace:badges.preHoldFunded')}
                    tone="success"
                    showDot
                  />
                )}
                {load.creationBatchId && (
                  <Link
                    to={`/operations/loads-marketplace?batchId=${encodeURIComponent(load.creationBatchId)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-info-border bg-info-soft px-2.5 py-1 text-[11.5px] font-bold text-info-strong transition hover:opacity-85"
                  >
                    <AppIcon name="layers" size="xs" />
                    <span>
                      {t('loadsMarketplace:badges.batchSequence', {
                        seq: load.batchSequenceNumber ?? 1,
                      })}
                    </span>
                  </Link>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {role === 'FinanceAdmin' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-soft px-3 py-1 text-[11.5px] font-bold text-primary-text">
                <AppIcon name="lock" size="xs" />
                <span>{t('loadsMarketplace:badges.financialHoldOnly')}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => void reloadLoad()}
              className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-[12.5px]"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {loading && (
          <div className="admin-surface-card space-y-4 p-6">
            <div className="h-12 w-full animate-pulse rounded-[12px] bg-canvas" />
            <div className="h-64 w-full animate-pulse rounded-[12px] bg-canvas" />
          </div>
        )}

        {!loading && (notFound || !load) && (
          <EmptyState
            icon="layers"
            title={t('loadsMarketplace:detail.notFoundTitle')}
            description={t('loadsMarketplace:detail.notFoundDescription')}
            actionLabel={t('loadsMarketplace:actions.backToList')}
            onAction={() => navigate('/operations/loads-marketplace')}
          />
        )}

        {!loading && load && (
          <>
            {actionError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-strong"
              >
                {actionError}
              </div>
            )}

            {/* Always-Visible Lifecycle Stepper + Key Summary */}
            <section className="admin-surface-card space-y-3.5 p-4">
              <PhaseStepperTimeline
                steps={buildLifecycleSteps(load, t)}
                ariaLabel={t('loadsMarketplace:pageTitle')}
              />
              <div className="grid grid-cols-2 gap-3 border-t border-line-subtle pt-3 lg:grid-cols-5">
                <div>
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('loadsMarketplace:columns.route')}
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-ink">
                    {load.originLabel} {i18n.language === 'en' ? '→' : '←'} {load.destinationLabel}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('loadsMarketplace:columns.cargoSpec')}
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-ink">{load.cargoCategoryName}</p>
                  <p className="text-[11.5px] text-ink-muted tabular-nums">
                    {t('loadsMarketplace:units.weightTon', { value: weightTon })}
                    {load.estimatedTotalVolumeCbm
                      ? ` • ${t('loadsMarketplace:units.volumeCbm', { value: load.estimatedTotalVolumeCbm })}`
                      : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('loadsMarketplace:detail.vehicleSpecsTitle')}
                  </p>
                  <p className="mt-0.5 text-[13px] font-bold text-ink">
                    {load.truckSpecificationLabel || t('loadsMarketplace:detail.notSpecified')}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('loadsMarketplace:columns.price')}
                  </p>
                  <p className="mt-0.5 text-[14px] font-bold text-primary-text">
                    {typeof load.freightPriceAmount === 'number' && load.freightPriceAmount > 0 ? (
                      <span dir="ltr" className="inline-block tabular-nums">
                        {formatMoney(load.freightPriceAmount, decimalsMap, currency)}
                      </span>
                    ) : (
                      t('loadsMarketplace:pricingModes.OpenBidding')
                    )}
                  </p>
                  <p className="text-[11.5px] text-ink-muted">
                    {load.isNegotiable
                      ? t('loadsMarketplace:pricingModes.OpenBidding')
                      : t('loadsMarketplace:pricingModes.FixedPriceInstantBook')}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('loadsMarketplace:detail.pickupWindow')}
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-bold text-ink">
                    <span dir="ltr" className="inline-block tabular-nums">
                      {formatDateTimeShort(load.pickupWindowStartUtc, i18n.language)}
                    </span>
                  </p>
                  {load.deliveryDeadlineUtc && (
                    <p className="text-[11.5px] text-ink-muted">
                      {t('loadsMarketplace:detail.deliveryDeadline')}:{' '}
                      <span dir="ltr" className="inline-block tabular-nums">
                        {formatDateTimeShort(load.deliveryDeadlineUtc, i18n.language)}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 7 Compact Horizontal Underline Tabs */}
            <div className="border-b border-line">
              <nav
                aria-label={t('loadsMarketplace:pageTitle')}
                className="flex flex-nowrap gap-1 overflow-x-auto"
              >
                {DETAIL_TABS.map((key) => {
                  const isSelected = activeTab === key;
                  const count = tabCount(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTab(key)}
                      className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-[13px] font-bold transition ${
                        isSelected
                          ? 'text-primary-text after:absolute after:inset-x-2 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-primary'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span>{t(`loadsMarketplace:detail.tabs.${key}`)}</span>
                      {count !== null && count > 0 && (
                        <span
                          dir="ltr"
                          className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                            isSelected
                              ? 'bg-primary-soft text-primary-text'
                              : 'bg-canvas text-ink-muted'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* 2-Column Layout with Compact Persistent Side Column */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0 space-y-4">
                {/* TAB 1: Overview & Map */}
                {activeTab === 'overview' && (
                  <>
                    <LoadRouteMapCard
                      stops={load.stops ?? []}
                      estimatedDistanceKm={load.estimatedDistanceKm}
                    />

                    {(load.stops ?? []).length > 0 && (
                      <section className="admin-surface-card space-y-3 p-5">
                        <div className="flex items-center gap-3">
                          <span className="icon-chip icon-chip--bronze">
                            <AppIcon name="mapPin" size="sm" />
                          </span>
                          <h2 className="text-[15px] font-bold text-ink">
                            {t('loadsMarketplace:detail.stopsTitle')}
                          </h2>
                        </div>
                        <ol className="space-y-2.5">
                          {(load.stops ?? []).map((stop) => (
                            <li
                              key={stop.loadLocationId}
                              className="flex flex-wrap items-start justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary-text tabular-nums">
                                    {stop.sequenceOrder}
                                  </span>
                                  <span className="font-bold text-ink">{stop.label}</span>
                                  {stop.districtLabel && (
                                    <span className="text-[12.5px] text-ink-muted">
                                      • {stop.districtLabel}
                                    </span>
                                  )}
                                </div>
                                {(stop.facilityName || stop.addressLine) && (
                                  <p className="ps-8 text-[12.5px] text-ink-secondary">
                                    {[stop.facilityName, stop.addressLine]
                                      .filter(Boolean)
                                      .join(' — ')}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge
                                  label={
                                    stop.locationType === 'Pickup'
                                      ? t('loadsMarketplace:detail.stopPickup')
                                      : stop.locationType === 'Dropoff'
                                        ? t('loadsMarketplace:detail.stopDropoff')
                                        : t('loadsMarketplace:detail.stopWaypoint')
                                  }
                                  tone={stop.locationType === 'Pickup' ? 'info' : 'warning'}
                                />
                              </div>
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}

                    {/* Quick linked cases callout when active */}
                    {((load.linkedReversals ?? []).length > 0 ||
                      (load.linkedDisputes ?? []).length > 0) && (
                      <section className="admin-surface-card space-y-3 p-5">
                        <h2 className="text-[15px] font-bold text-ink">
                          {t('loadsMarketplace:detail.linkedCasesTitle')}
                        </h2>
                        <div className="flex flex-wrap gap-2.5">
                          {(load.linkedReversals ?? []).map((rv) => (
                            <Link
                              key={rv.caseId}
                              to={`/operations/loads-marketplace/reversals/${encodeURIComponent(rv.caseId)}`}
                              className="btn-warning-soft inline-flex h-10 items-center gap-2 px-4 text-[12.5px]"
                            >
                              <AppIcon name="refresh" size="xs" />
                              <span>
                                {t(`loadsMarketplace:reversalStatuses.${rv.status}`, {
                                  defaultValue: rv.status,
                                })}
                              </span>
                            </Link>
                          ))}
                          {(load.linkedDisputes ?? []).map((dp) => (
                            <Link
                              key={dp.caseId}
                              to={`/operations/loads-marketplace/disputes/${encodeURIComponent(dp.caseId)}`}
                              className="btn-danger-soft inline-flex h-10 items-center gap-2 px-4 text-[12.5px]"
                            >
                              <AppIcon name="alertTriangle" size="xs" />
                              <span dir="ltr" className="font-mono">
                                {dp.code}
                              </span>
                              <span>
                                •{' '}
                                {t(`loadsMarketplace:disputeStatuses.${dp.status}`, {
                                  defaultValue: dp.status,
                                })}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {/* TAB 2: Cargo, Vehicle & Handling Terms (Consolidated Single Card) */}
                {activeTab === 'cargo' && (
                  <section className="admin-surface-card space-y-5 p-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="icon-chip icon-chip--bronze">
                            <AppIcon name="truck" size="sm" />
                          </span>
                          <h2 className="text-[14px] font-bold text-ink">
                            {t('loadsMarketplace:detail.vehicleSpecsTitle')}
                          </h2>
                        </div>
                        <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13.5px] font-bold text-ink">
                          {load.truckSpecificationLabel || t('loadsMarketplace:detail.notSpecified')}
                        </p>
                        {load.tempControlMode && (
                          <div className="inline-flex items-center gap-2 rounded-[10px] border border-info-border bg-info-soft px-3 py-1.5 text-[12px] font-semibold text-info-strong">
                            <span>{t('loadsMarketplace:detail.tempControl')}:</span>
                            <span dir="ltr" className="tabular-nums">
                              {load.requiredTempMinC ?? '—'}°C — {load.requiredTempMaxC ?? '—'}°C
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-[14px] font-bold text-ink">
                          {t('loadsMarketplace:detail.handlingTitle')}
                        </h2>
                        {(load.handlingRequirements ?? []).length === 0 ? (
                          <p className="text-[12.5px] text-ink-muted">
                            {t('loadsMarketplace:detail.noHandlingReqs')}
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {(load.handlingRequirements ?? []).map((hr) => (
                              <StatusBadge
                                key={hr.requirementId}
                                label={`${hr.requirementName} (${hr.isMandatory ? t('loadsMarketplace:detail.mandatory') : t('loadsMarketplace:detail.optional')})`}
                                tone={hr.isMandatory ? 'warning' : 'neutral'}
                              />
                            ))}
                          </div>
                        )}
                        {load.handlingInstructions && (
                          <p className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px] leading-relaxed text-ink-body">
                            {load.handlingInstructions}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-line-subtle pt-4">
                      <div className="flex items-center gap-2">
                        <span className="icon-chip icon-chip--copper">
                          <AppIcon name="packageBox" size="sm" />
                        </span>
                        <h2 className="text-[14px] font-bold text-ink">
                          {t('loadsMarketplace:detail.cargoItemsTitle')}
                        </h2>
                      </div>

                      {(load.items ?? []).length === 0 ? (
                        <p className="text-[12.5px] text-ink-muted">
                          {t('loadsMarketplace:detail.noItems')}
                        </p>
                      ) : (
                        <div className="admin-table-shell">
                          <table className="admin-data-table min-w-[600px]">
                            <thead>
                              <tr>
                                <th scope="col" className="col-start">
                                  {t('loadsMarketplace:detail.itemColDesc')}
                                </th>
                                <th scope="col">{t('loadsMarketplace:detail.itemColQty')}</th>
                                <th scope="col">{t('loadsMarketplace:detail.itemColWeight')}</th>
                                <th scope="col">{t('loadsMarketplace:detail.itemColVolume')}</th>
                                <th scope="col">{t('loadsMarketplace:detail.itemColFlags')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(load.items ?? []).map((it) => (
                                <tr key={it.loadItemId}>
                                  <td className="col-start">
                                    <div className="font-semibold text-ink">
                                      {it.itemDescription || it.cargoItemTypeName || '—'}
                                    </div>
                                    {it.cargoItemTypeName && it.itemDescription && (
                                      <div className="text-[12px] text-ink-muted">
                                        {it.cargoItemTypeName}
                                      </div>
                                    )}
                                  </td>
                                  <td className="tabular-nums">
                                    {it.quantity ?? '—'} {it.packagingUnitLabel ?? ''}
                                  </td>
                                  <td className="tabular-nums">
                                    {it.totalItemWeightKg
                                      ? t('loadsMarketplace:units.weightKg', {
                                          value: it.totalItemWeightKg,
                                        })
                                      : it.unitWeightKg
                                        ? t('loadsMarketplace:units.weightKg', {
                                            value: it.unitWeightKg,
                                          })
                                        : '—'}
                                  </td>
                                  <td className="tabular-nums text-[12.5px] text-ink-secondary">
                                    {it.lengthCm && it.widthCm && it.heightCm
                                      ? t('loadsMarketplace:units.dimsCm', {
                                          l: it.lengthCm,
                                          w: it.widthCm,
                                          h: it.heightCm,
                                        })
                                      : it.unitVolumeCbm
                                        ? t('loadsMarketplace:units.volumeCbm', {
                                            value: it.unitVolumeCbm,
                                          })
                                        : '—'}
                                  </td>
                                  <td>
                                    <div className="flex flex-wrap justify-center gap-1">
                                      {it.isRestrictedOrHazardous && (
                                        <StatusBadge
                                          label={t('loadsMarketplace:badges.restrictedHazmat')}
                                          tone="danger"
                                        />
                                      )}
                                      <StatusBadge
                                        label={
                                          it.isStackable
                                            ? t('loadsMarketplace:detail.stackable')
                                            : t('loadsMarketplace:detail.nonStackable')
                                        }
                                        tone="neutral"
                                      />
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* TAB 3: Cycles & Bids */}
                {activeTab === 'cycles' && (
                  <section className="admin-surface-card space-y-4 p-5">
                    <div className="flex items-center gap-3">
                      <span className="icon-chip icon-chip--primary">
                        <AppIcon name="layers" size="sm" />
                      </span>
                      <h2 className="text-[15px] font-bold text-ink">
                        {t('loadsMarketplace:drawer.cyclesAndBidsTitle')}
                      </h2>
                    </div>

                    <div className="space-y-2.5">
                      {(load.cycles ?? []).map((cycle) => {
                        const isOpen =
                          cycle.cycleStatus === 'Published' || cycle.cycleStatus === 'Suspended';
                        return (
                          <div
                            key={cycle.publishingCycleId}
                            className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-ink">
                                #{cycle.cycleNumber} •{' '}
                                {t(`loadsMarketplace:pricingModes.${cycle.pricingMode}`)}
                              </span>
                              <StatusBadge
                                label={t(`loadsMarketplace:cycleStatuses.${cycle.cycleStatus}`)}
                                tone={
                                  cycle.cycleStatus === 'Published'
                                    ? 'info'
                                    : cycle.cycleStatus === 'Awarded'
                                      ? 'success'
                                      : cycle.cycleStatus === 'ClosedByAdmin'
                                        ? 'danger'
                                        : 'neutral'
                                }
                                showDot
                              />
                            </div>

                            {isOpen && canManageOperational && (
                              <div className="flex flex-col gap-2 border-t border-line-subtle pt-2.5 sm:flex-row">
                                <input
                                  type="text"
                                  value={cycleReason}
                                  onChange={(e) => {
                                    setFieldError(null);
                                    setCycleReason(e.target.value);
                                  }}
                                  placeholder={t('loadsMarketplace:drawer.closeCycleReasonLabel')}
                                  className="admin-input h-9 flex-1 text-[12.5px]"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    const err = validateAdminReason('cycleReason', cycleReason, 5);
                                    if (err) {
                                      setFieldError(err);
                                      return;
                                    }
                                    setPendingAction({
                                      kind: 'closeCycle',
                                      cycleId: cycle.publishingCycleId,
                                      version: cycle.cycleVersion,
                                    });
                                  }}
                                  className="btn-danger-soft h-9 px-3.5 text-[12.5px]"
                                >
                                  {t('loadsMarketplace:actions.closeCycle')}
                                </button>
                              </div>
                            )}
                            {fieldError?.field === 'cycleReason' && (
                              <p className="text-[12px] font-semibold text-danger">
                                {t(fieldError.messageKey)}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {isFinanceOnly && (
                      <p className="rounded-[10px] border border-info-border bg-info-soft px-3.5 py-2 text-[12px] font-semibold text-info-strong">
                        {t('loadsMarketplace:drawer.bidRevisionsHiddenForFinance')}
                      </p>
                    )}

                    {(load.bids ?? []).length === 0 ? (
                      <p className="text-[13px] text-ink-muted">
                        {t('loadsMarketplace:drawer.noBids')}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {(load.bids ?? []).map((b) => (
                          <div
                            key={b.bidId}
                            className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-ink">{b.bidderDisplayName}</span>
                                <StatusBadge
                                  label={t(`loadsMarketplace:bidStatuses.${b.bidStatus}`)}
                                  tone={
                                    b.bidStatus === 'Accepted'
                                      ? 'success'
                                      : b.bidStatus === 'DisqualifiedByAdmin'
                                        ? 'danger'
                                        : 'neutral'
                                  }
                                />
                              </div>
                              <span
                                dir="ltr"
                                className="text-[15px] font-bold text-primary-text tabular-nums"
                              >
                                {formatMoney(b.offeredAmount, decimalsMap, b.currencyCode)}
                              </span>
                            </div>

                            {!isFinanceOnly && b.revisions && b.revisions.length > 0 && (
                              <div className="space-y-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
                                <p className="text-[12px] font-bold text-ink-secondary">
                                  {t('loadsMarketplace:drawer.bidRevisionsHistoryTitle')} (
                                  {b.revisions.length})
                                </p>
                                <ul className="space-y-1 text-[12px] text-ink-body">
                                  {b.revisions.map((rev) => (
                                    <li
                                      key={rev.revisionId}
                                      className="flex flex-wrap items-center justify-between gap-2"
                                    >
                                      <span>
                                        #{rev.revisionNumber}:{' '}
                                        <span dir="ltr" className="font-semibold tabular-nums">
                                          {formatMoney(
                                            rev.previousAmount,
                                            decimalsMap,
                                            b.currencyCode,
                                          )}
                                        </span>{' '}
                                        {i18n.language === 'en' ? '→' : '←'}{' '}
                                        <span
                                          dir="ltr"
                                          className="font-bold text-primary-text tabular-nums"
                                        >
                                          {formatMoney(rev.newAmount, decimalsMap, b.currencyCode)}
                                        </span>
                                        {rev.changeReason ? ` — ${rev.changeReason}` : ''}
                                      </span>
                                      <span
                                        dir="ltr"
                                        className="text-[11px] text-ink-muted tabular-nums"
                                      >
                                        {formatDateTimeShort(rev.revisedAtUtc, i18n.language)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {canManageOperational && b.bidStatus === 'Pending' && (
                              <div className="border-t border-line-subtle pt-2.5">
                                {selectedBidId === b.bidId ? (
                                  <div className="flex flex-col gap-2 sm:flex-row">
                                    <input
                                      type="text"
                                      value={bidReason}
                                      onChange={(e) => {
                                        setFieldError(null);
                                        setBidReason(e.target.value);
                                      }}
                                      placeholder={t(
                                        'loadsMarketplace:drawer.disqualifyReasonLabel',
                                      )}
                                      className="admin-input h-9 flex-1 text-[12.5px]"
                                    />
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        const err = validateAdminReason(
                                          'bidReason',
                                          bidReason,
                                          10,
                                        );
                                        if (err) {
                                          setFieldError(err);
                                          return;
                                        }
                                        setPendingAction({
                                          kind: 'disqualifyBid',
                                          bidId: b.bidId,
                                          version: b.bidVersion,
                                        });
                                      }}
                                      className="btn-danger h-9 px-3.5 text-[12px]"
                                    >
                                      {t('loadsMarketplace:actions.disqualifyBid')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedBidId(null)}
                                      className="btn-ghost h-9 px-3 text-[12px]"
                                    >
                                      {t('loadsMarketplace:actions.cancel')}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedBidId(b.bidId);
                                      setBidReason('');
                                    }}
                                    className="cursor-pointer text-[12px] font-bold text-danger hover:underline"
                                  >
                                    {t('loadsMarketplace:actions.disqualifyBid')}
                                  </button>
                                )}
                                {fieldError?.field === 'bidReason' &&
                                  selectedBidId === b.bidId && (
                                    <p className="mt-1 text-[12px] font-semibold text-danger">
                                      {t(fieldError.messageKey)}
                                    </p>
                                  )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* TAB 4: Award, Held Freight Escrow & Linked Cases */}
                {activeTab === 'award' && (
                  <section className="admin-surface-card space-y-4 p-5">
                    <div className="flex items-center gap-3">
                      <span className="icon-chip icon-chip--success">
                        <AppIcon name="wallet" size="sm" />
                      </span>
                      <h2 className="text-[15px] font-bold text-ink">
                        {t('loadsMarketplace:detail.awardAndEscrowTitle')}
                      </h2>
                    </div>

                    {!load.activeAward ? (
                      <p className="text-[13px] text-ink-muted">
                        {t('loadsMarketplace:detail.noAwardYet')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                          <span className="text-[11.5px] font-semibold text-ink-muted">
                            {t('loadsMarketplace:detail.winningProvider')}
                          </span>
                          <p className="mt-1 font-bold text-ink">
                            {load.activeAward.winningProviderDisplayName}
                          </p>
                        </div>
                        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                          <span className="text-[11.5px] font-semibold text-ink-muted">
                            {t('loadsMarketplace:detail.agreedFreight')}
                          </span>
                          <p className="mt-1 font-bold text-ink">
                            <span dir="ltr" className="inline-block tabular-nums">
                              {formatMoney(
                                load.activeAward.agreedFreightAmount,
                                decimalsMap,
                                load.activeAward.currencyCode,
                              )}
                            </span>
                          </p>
                        </div>
                        <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-3.5">
                          <span className="text-[11.5px] font-semibold text-success-strong">
                            {t('loadsMarketplace:detail.totalEscrowHeld')}
                          </span>
                          <p className="mt-1 font-bold text-success-strong">
                            <span dir="ltr" className="inline-block tabular-nums">
                              {formatMoney(
                                load.activeAward.totalOwnerEscrowAmount,
                                decimalsMap,
                                load.activeAward.currencyCode,
                              )}
                            </span>
                          </p>
                        </div>
                        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                          <span className="text-[11.5px] font-semibold text-ink-muted">
                            {t('loadsMarketplace:detail.providerNetPayout')}
                          </span>
                          <p className="mt-1 font-bold text-ink">
                            <span dir="ltr" className="inline-block tabular-nums">
                              {formatMoney(
                                load.activeAward.estimatedNetPayoutAmount,
                                decimalsMap,
                                load.activeAward.currencyCode,
                              )}
                            </span>
                          </p>
                        </div>
                      </div>
                    )}

                    {((load.linkedReversals ?? []).length > 0 ||
                      (load.linkedDisputes ?? []).length > 0) && (
                      <div className="space-y-3 border-t border-line-subtle pt-4">
                        <h3 className="text-[13.5px] font-bold text-ink">
                          {t('loadsMarketplace:detail.linkedCasesTitle')}
                        </h3>
                        <div className="space-y-2.5">
                          {(load.linkedReversals ?? []).map((rv) => (
                            <div
                              key={rv.caseId}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-warning-border bg-warning-soft/40 p-3.5"
                            >
                              <div>
                                <p className="text-[13px] font-bold text-warning-strong">
                                  {t(`loadsMarketplace:reversalStatuses.${rv.status}`, {
                                    defaultValue: rv.status,
                                  })}
                                </p>
                                <p className="text-[12px] text-ink-secondary">
                                  {rv.categoryOrReason}
                                </p>
                              </div>
                              <Link
                                to={`/operations/loads-marketplace/reversals/${encodeURIComponent(rv.caseId)}`}
                                className="btn-warning-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px]"
                              >
                                <AppIcon name="maximize" size="xs" />
                                <span>{t('loadsMarketplace:detail.openCasePage')}</span>
                              </Link>
                            </div>
                          ))}
                          {(load.linkedDisputes ?? []).map((dp) => (
                            <div
                              key={dp.caseId}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-danger-border bg-danger-soft/40 p-3.5"
                            >
                              <div>
                                <p className="text-[13px] font-bold text-danger-strong">
                                  <span dir="ltr" className="font-mono">
                                    {dp.code}
                                  </span>{' '}
                                  •{' '}
                                  {t(`loadsMarketplace:disputeStatuses.${dp.status}`, {
                                    defaultValue: dp.status,
                                  })}
                                </p>
                                <p className="text-[12px] text-ink-secondary">
                                  {t(
                                    `loadsMarketplace:disputeCategories.${dp.categoryOrReason}`,
                                    { defaultValue: dp.categoryOrReason },
                                  )}
                                </p>
                              </div>
                              <Link
                                to={`/operations/loads-marketplace/disputes/${encodeURIComponent(dp.caseId)}`}
                                className="btn-danger-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px]"
                              >
                                <AppIcon name="maximize" size="xs" />
                                <span>{t('loadsMarketplace:detail.openCasePage')}</span>
                              </Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* TAB 5: Execution & ePOD (PH06-PH09) */}
                {activeTab === 'execution' && (
                  <AdminLoadExecutionTab
                    loadId={load.loadId}
                    onNotifySuccess={(msg) => pushToast('success', msg)}
                    onNotifyError={(msg) => pushToast('error', msg)}
                    onMutated={() => {
                      void loadsMarketplaceApi
                        .getLoadDetails(load.loadId)
                        .then((fresh) => setLoad(fresh))
                        .catch(() => {});
                    }}
                  />
                )}

                {/* TAB 6: Real Photo Gallery & Documents */}
                {activeTab === 'media' && (
                  <CargoAttachmentGallery
                    loadId={load.loadId}
                    attachments={load.attachments ?? []}
                    canManageOperational={canManageOperational}
                    busy={busy}
                    onRequestQuarantine={(attachmentId, reason) =>
                      setPendingAction({
                        kind: 'quarantineAttachment',
                        attachmentId,
                        reason,
                      })
                    }
                  />
                )}

                {/* TAB 6: Status History & Audit */}
                {activeTab === 'audit' && (
                  <section className="admin-surface-card space-y-4 p-5">
                    <div className="flex items-center gap-3">
                      <span className="icon-chip icon-chip--info">
                        <AppIcon name="clock" size="sm" />
                      </span>
                      <h2 className="text-[15px] font-bold text-ink">
                        {t('loadsMarketplace:drawer.statusHistoryTitle')}
                      </h2>
                    </div>

                    {(load.statusHistory ?? []).length === 0 ? (
                      <p className="text-[13px] text-ink-muted">
                        {t('loadsMarketplace:drawer.noStatusHistory')}
                      </p>
                    ) : (
                      <ol className="relative space-y-0 border-s-2 border-line-subtle ps-5">
                        {(load.statusHistory ?? []).map((sh) => {
                          const dotClass =
                            sh.toStatus === 'Completed' || sh.toStatus === 'EscrowFunded'
                              ? 'bg-success'
                              : sh.toStatus === 'Disputed' || sh.toStatus === 'Cancelled'
                                ? 'bg-danger'
                                : sh.toStatus === 'Suspended'
                                  ? 'bg-warning'
                                  : 'bg-primary';
                          return (
                            <li
                              key={sh.historyId}
                              className="relative border-b border-line-subtle/60 py-2.5 last:border-b-0"
                            >
                              <span
                                aria-hidden="true"
                                className={`absolute -start-[25px] top-3.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${dotClass}`}
                              />
                              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                                <span className="font-bold text-ink">
                                  {sh.fromStatus
                                    ? `${t(`loadsMarketplace:loadStatuses.${sh.fromStatus}`)} ${i18n.language === 'en' ? '→' : '←'} `
                                    : ''}
                                  {t(`loadsMarketplace:loadStatuses.${sh.toStatus}`)}
                                </span>
                                <span
                                  dir="ltr"
                                  className="text-[11.5px] font-medium text-ink-muted tabular-nums"
                                >
                                  {formatDateTimeShort(sh.occurredAtUtc, i18n.language)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[12px] text-ink-secondary">
                                {roleLabel(sh.actorRole)}
                                {sh.reasonNotes ? ` • ${sh.reasonNotes}` : ''}
                              </p>
                            </li>
                          );
                        })}
                      </ol>
                    )}

                    <details className="rounded-[10px] border border-line-subtle bg-canvas p-3">
                      <summary className="cursor-pointer text-[12px] font-bold text-ink-muted">
                        {t('loadsMarketplace:detail.technicalRefSummary')}
                      </summary>
                      <pre
                        dir="ltr"
                        className="mt-2 max-h-60 overflow-auto text-[11px] text-ink-secondary"
                      >
                        {JSON.stringify(
                          {
                            loadId: load.loadId,
                            publicLoadNumber: load.publicLoadNumber,
                            draftVersion: load.draftVersion,
                            ownerAccountId: load.ownerAccountId,
                            activeCycleId: load.activeCycle?.publishingCycleId ?? null,
                            awardId: load.activeAward?.awardId ?? null,
                            escrowOperationId: load.activeAward?.escrowOperationId ?? null,
                          },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                  </section>
                )}
              </div>

              {/* Persistent Sticky Side Column (320px compact) */}
              <aside className="space-y-4">
                <section className="admin-surface-card space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <span className="icon-chip icon-chip--primary">
                      <AppIcon name="user" size="sm" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-bold text-ink">
                        {t('loadsMarketplace:detail.ownerAccountTitle')}
                      </h2>
                      <p className="text-[12px] text-ink-muted">
                        {t(`loadsMarketplace:sources.${load.loadSource}`)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[15px] font-bold text-ink">{load.ownerDisplayName}</p>
                  {load.shipperReferenceNumber && (
                    <p className="text-[12.5px] text-ink-secondary">
                      {t('loadsMarketplace:detail.referenceNumber')}:{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        {load.shipperReferenceNumber}
                      </span>
                    </p>
                  )}
                  <div
                    className={`flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[12px] font-semibold ${
                      load.hasActiveComplianceHold || load.isCrValid === false
                        ? 'border-warning-border bg-warning-soft text-warning-strong'
                        : 'border-success-border bg-success-soft text-success-strong'
                    }`}
                  >
                    <AppIcon name="shieldCheck" size="xs" className="mt-0.5 shrink-0" />
                    <span>
                      {load.hasActiveComplianceHold || load.isCrValid === false
                        ? t('loadsMarketplace:badges.crExpiredNotice')
                        : t('loadsMarketplace:badges.crValid')}
                    </span>
                  </div>

                  {canManageFinancial && (
                    <Link
                      to={`/finance/reports/user-statement/${encodeURIComponent(load.ownerAccountId)}`}
                      className="btn-obsidian-soft flex h-10 w-full items-center justify-center gap-2 text-[12.5px]"
                    >
                      <AppIcon name="wallet" size="xs" />
                      <span>{t('loadsMarketplace:actions.viewFinancialStatement')}</span>
                    </Link>
                  )}

                  <div className="space-y-1 border-t border-line-subtle pt-3 text-[12px] text-ink-muted">
                    <div className="flex justify-between gap-2">
                      <span>{t('loadsMarketplace:detail.createdAt')}</span>
                      <span dir="ltr" className="tabular-nums">
                        {formatDateTimeShort(load.createdAtUtc, i18n.language)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>{t('loadsMarketplace:detail.updatedAt')}</span>
                      <span dir="ltr" className="tabular-nums">
                        {formatDateTimeShort(load.updatedAtUtc, i18n.language)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Active Holds & Progressive-Disclosure Modal Trigger */}
                <section className="admin-surface-card space-y-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`icon-chip ${
                          activeHolds.some((h) => h.holdCategory === 'Financial')
                            ? 'icon-chip--danger'
                            : activeHolds.length > 0
                              ? 'icon-chip--warning'
                              : 'icon-chip--obsidian'
                        }`}
                      >
                        <AppIcon name="shieldWarning" size="sm" />
                      </span>
                      <h2 className="text-[14px] font-bold text-ink">
                        {t('loadsMarketplace:drawer.activeHoldsTitle')}
                      </h2>
                    </div>
                    {activeHolds.length > 0 && (
                      <StatusBadge
                        label={String(activeHolds.length)}
                        tone={activeHolds.some((h) => h.holdCategory === 'Financial') ? 'danger' : 'warning'}
                      />
                    )}
                  </div>

                  {activeHolds.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">
                      {t('loadsMarketplace:drawer.noActiveHolds')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeHolds.map((h) => {
                        const canLift =
                          role === 'SuperAdmin' ||
                          (h.holdCategory === 'Operational' && role === 'Admin') ||
                          (h.holdCategory === 'Financial' && role === 'FinanceAdmin');
                        return (
                          <div
                            key={h.holdId}
                            className={`space-y-2 rounded-[10px] border p-3 ${
                              h.holdCategory === 'Financial'
                                ? 'border-danger-border bg-danger-subtle'
                                : 'border-warning-border bg-warning-soft/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <StatusBadge
                                label={t(`loadsMarketplace:holdCategories.${h.holdCategory}`)}
                                tone={h.holdCategory === 'Financial' ? 'danger' : 'warning'}
                              />
                              <span className="text-[11px] text-ink-muted">
                                {h.placedByActorName ?? roleLabel(h.placedByRole)}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-ink-body">{h.reasonNotes}</p>
                            {canLift && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  openLiftHoldModal(h.holdId, h.concurrencyVersion, h.holdCategory)
                                }
                                className="btn-secondary h-8 w-full text-[12px]"
                              >
                                {t('loadsMarketplace:detail.liftHoldShort')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(canManageOperational || canManageFinancial) &&
                    load.loadStatus !== 'Completed' &&
                    load.loadStatus !== 'Cancelled' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openPlaceHoldModal()}
                        className="btn-secondary flex h-9 w-full items-center justify-center gap-1.5 text-[12.5px]"
                      >
                        <AppIcon name="shieldWarning" size="xs" />
                        <span>{t('loadsMarketplace:detail.addHold')}</span>
                      </button>
                    )}
                </section>
              </aside>
            </div>
          </>
        )}
      </div>

      <CenteredModal
        open={holdModalOpen}
        size="md"
        title={t('loadsMarketplace:detail.holdModalTitle')}
        subtitle={load?.publicLoadNumber}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setHoldModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setHoldModalOpen(false)}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              {t('loadsMarketplace:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitPlaceHold()}
              className={`${holdModalCategory === 'Financial' ? 'btn-danger' : 'btn-warning-soft'} h-9 px-4 text-[12.5px]`}
            >
              {t('loadsMarketplace:actions.confirmExecute')}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-ink-secondary">
            {t('loadsMarketplace:actions.confirmHoldDesc')}
          </p>
          {canManageOperational && canManageFinancial && (
            <div className="space-y-1.5">
              <span className="block text-[12.5px] font-bold text-ink">
                {t('loadsMarketplace:detail.holdTypeLabel')}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHoldModalCategory('Operational')}
                  className={`h-10 cursor-pointer rounded-[10px] border text-[12.5px] font-bold transition ${
                    holdModalCategory === 'Operational'
                      ? 'border-warning-border bg-warning-soft text-warning-strong'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-subtle'
                  }`}
                >
                  {t('loadsMarketplace:actions.placeOperationalHold')}
                </button>
                <button
                  type="button"
                  onClick={() => setHoldModalCategory('Financial')}
                  className={`h-10 cursor-pointer rounded-[10px] border text-[12.5px] font-bold transition ${
                    holdModalCategory === 'Financial'
                      ? 'border-danger-border bg-danger-soft text-danger-strong'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-subtle'
                  }`}
                >
                  {t('loadsMarketplace:actions.placeFinancialHold')}
                </button>
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="modal-place-hold-reason"
              className="block text-[12.5px] font-bold text-ink"
            >
              {t('loadsMarketplace:drawer.holdReasonLabel')}
            </label>
            <textarea
              id="modal-place-hold-reason"
              name="holdReason"
              rows={3}
              value={holdReason}
              onChange={(e) => {
                setFieldError(null);
                setHoldReason(e.target.value);
              }}
              placeholder={t('loadsMarketplace:drawer.holdReasonPlaceholder')}
              className="admin-input w-full resize-y py-2 text-[13px]"
            />
            {fieldError?.field === 'holdReason' && (
              <p className="text-[12px] font-semibold text-danger">
                {t(fieldError.messageKey)}
              </p>
            )}
          </div>
        </div>
      </CenteredModal>

      <CenteredModal
        open={liftModalHold !== null}
        size="md"
        title={t('loadsMarketplace:detail.liftHoldModalTitle')}
        subtitle={
          liftModalHold
            ? t(`loadsMarketplace:holdCategories.${liftModalHold.category}`)
            : undefined
        }
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setLiftModalHold(null)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setLiftModalHold(null)}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              {t('loadsMarketplace:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitLiftHold()}
              className="inline-flex h-9 cursor-pointer items-center rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent disabled:opacity-50"
            >
              {t('loadsMarketplace:detail.liftHoldShort')}
            </button>
          </div>
        }
      >
        <div className="space-y-1.5">
          <label
            htmlFor="modal-lift-hold-reason"
            className="block text-[12.5px] font-bold text-ink"
          >
            {t('loadsMarketplace:drawer.holdReasonLabel')}
          </label>
          <textarea
            id="modal-lift-hold-reason"
            name="liftHoldReason"
            rows={3}
            value={holdReason}
            onChange={(e) => {
              setFieldError(null);
              setHoldReason(e.target.value);
            }}
            placeholder={t('loadsMarketplace:drawer.holdReasonPlaceholder')}
            className="admin-input w-full resize-y py-2 text-[13px]"
          />
          {fieldError?.field === 'holdReason' && (
            <p className="text-[12px] font-semibold text-danger">
              {t(fieldError.messageKey)}
            </p>
          )}
        </div>
      </CenteredModal>

      <ConfirmDialog
        open={pendingAction !== null}
        tone={pendingAction?.kind === 'liftHold' ? 'warning' : 'danger'}
        title={
          pendingAction?.kind === 'closeCycle'
            ? t('loadsMarketplace:actions.confirmCloseCycleTitle')
            : pendingAction?.kind === 'disqualifyBid'
              ? t('loadsMarketplace:actions.confirmDisqualifyBidTitle')
              : t('loadsMarketplace:actions.confirmHoldTitle')
        }
        description={
          pendingAction?.kind === 'closeCycle'
            ? t('loadsMarketplace:actions.confirmCloseCycleDesc')
            : pendingAction?.kind === 'disqualifyBid'
              ? t('loadsMarketplace:actions.confirmDisqualifyBidDesc')
              : t('loadsMarketplace:actions.confirmHoldDesc')
        }
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={() => void executeConfirmedAction()}
        onCancel={() => setPendingAction(null)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
