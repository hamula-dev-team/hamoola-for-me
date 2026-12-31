import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  downloadPartnerCsv,
  formatCsvUtcDate,
} from '../../../shared/utils/exportPartnerCsv.ts';
import {
  getCarrierReliability,
  listMyExecutionAssignments,
} from '../api/executionApi.ts';
import type {
  CarrierReliabilityDto,
  TripAssignmentSummaryDto,
} from '../types/execution.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';

type ExecutionFilterKey =
  | 'All'
  | 'PendingAssignment'
  | 'Assigned'
  | 'InTransit'
  | 'ArrivedAtDropoff'
  | 'DeliveryProofPending'
  | 'Completed'
  | 'Exceptions'
  | 'FinancialHold';

const FILTER_KEYS: readonly ExecutionFilterKey[] = [
  'All',
  'PendingAssignment',
  'Assigned',
  'InTransit',
  'ArrivedAtDropoff',
  'DeliveryProofPending',
  'Completed',
  'Exceptions',
  'FinancialHold',
];

function statusTone(status: string): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'PendingAssignment':
    case 'DeliveryProofPending':
      return 'warning';
    case 'CancelledByReversal':
    case 'TerminatedByAdmin':
      return 'danger';
    case 'InTransit':
    case 'ArrivedAtDropoff':
    case 'Assigned':
    case 'EnRouteToPickup':
    case 'ArrivedAtPickup':
    case 'LoadingStarted':
      return 'info';
    default:
      return 'neutral';
  }
}

export function ExecutionTripsPage() {
  const { t, i18n } = useTranslation(['execution', 'common']);
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const arrow = lang === 'en' ? '→' : '←';

  const [statusFilter, setStatusFilter] = useState<ExecutionFilterKey>('All');
  const [search, setSearch] = useState('');
  const [allItems, setAllItems] = useState<TripAssignmentSummaryDto[]>([]);
  const [reliability, setReliability] = useState<CarrierReliabilityDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [listSettled, relSettled] = await Promise.allSettled([
          listMyExecutionAssignments({ status: 'All', search, page: 1, pageSize: 100 }, actor, signal),
          getCarrierReliability(actor.partnerAccountId, actor, signal),
        ]);
        if (signal?.aborted) return;
        if (relSettled.status === 'fulfilled') setReliability(relSettled.value);
        if (listSettled.status === 'fulfilled') {
          setAllItems(listSettled.value.items);
        } else {
          const err = listSettled.reason;
          if ((err as Error)?.name === 'AbortError') return;
          const isGenericServerErr = err instanceof PartnerApiError && (err.httpStatus ?? 0) >= 500;
          setError(
            isGenericServerErr
              ? t('common:errors.apiUnavailable')
              : err instanceof PartnerApiError
                ? err.message
                : t('common:errors.apiUnavailable'),
          );
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [actor, search, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const filterCounts = useMemo(() => {
    const counts: Record<ExecutionFilterKey, number> = {
      All: allItems.length,
      PendingAssignment: 0,
      Assigned: 0,
      InTransit: 0,
      ArrivedAtDropoff: 0,
      DeliveryProofPending: 0,
      Completed: 0,
      Exceptions: 0,
      FinancialHold: 0,
    };
    for (const item of allItems) {
      if (item.executionStatus in counts) {
        counts[item.executionStatus as ExecutionFilterKey] += 1;
      }
      if (item.hasActiveException) counts.Exceptions += 1;
      if (item.hasOpenDispute || item.hasActiveReversal) counts.FinancialHold += 1;
    }
    return counts;
  }, [allItems]);

  const visibleItems = useMemo(() => {
    if (statusFilter === 'All') return allItems;
    if (statusFilter === 'Exceptions') return allItems.filter((i) => i.hasActiveException);
    if (statusFilter === 'FinancialHold') {
      return allItems.filter((i) => i.hasOpenDispute || i.hasActiveReversal);
    }
    return allItems.filter((i) => i.executionStatus === statusFilter);
  }, [allItems, statusFilter]);

  const stats = useMemo(() => {
    const needsAssign = allItems.filter((i) => i.executionStatus === 'PendingAssignment').length;
    const onRoad = allItems.filter((i) =>
      ['Assigned', 'EnRouteToPickup', 'ArrivedAtPickup', 'LoadingStarted', 'InTransit', 'ArrivedAtDropoff'].includes(
        i.executionStatus,
      ),
    ).length;
    const exceptions = allItems.filter((i) => i.hasActiveException).length;
    return { total: allItems.length, needsAssign, onRoad, exceptions };
  }, [allItems]);

  const resolveActionLabel = (item: TripAssignmentSummaryDto) => {
    if (item.executionStatus === 'PendingAssignment') {
      return t('execution:actions.assignCrew', { defaultValue: lang === 'en' ? 'Assign Crew' : 'تعيين سائق وشاحنة' });
    }
    if (item.executionStatus === 'ArrivedAtDropoff' || item.executionStatus === 'DeliveryProofPending') {
      return t('execution:actions.submitDelivery', { defaultValue: lang === 'en' ? 'Delivery Proof' : 'توثيق التسليم' });
    }
    if (item.executionStatus === 'Completed') {
      return t('execution:actions.viewReceipt', { defaultValue: lang === 'en' ? 'View Receipt' : 'عرض الإيصال' });
    }
    return t('execution:actions.trackTrip', { defaultValue: lang === 'en' ? 'Track Trip' : 'متابعة الرحلة' });
  };

  const breadcrumb = t('execution:breadcrumbList', { returnObjects: true }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-4">
        {/* Clean Header + Quiet Reliability Pill */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="truck" size="md" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[21px] font-extrabold text-ink">
                  {t('execution:pageTitle')}
                </h1>
                {reliability?.isSampleSufficient && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-[11.5px] font-bold text-success-strong">
                    <AppIcon name="shield-check" size="xs" />
                    <span>
                      {t('execution:reliability.completionRate')}{' '}
                      <span dir="ltr" className="tabular-nums">{reliability.completionRatePercent ?? 0}%</span>
                      {' • '}
                      {t('execution:resolvedTripsLabel', {
                        count: reliability.resolvedTripsCount,
                        defaultValue: `${reliability.resolvedTripsCount} رحلات محسومة`,
                      })}
                    </span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-ink-secondary">
                {t('execution:pageSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadPartnerCsv(
                  [
                    'PublicLoadNumber',
                    'Origin',
                    'Destination',
                    'ExecutionStatus',
                    'OwnerDisplayName',
                    'DriverName',
                    'DriverPhone',
                    'VehiclePlate',
                    'ProofStatus',
                    'HasActiveException',
                    'AgreedFreightAmount',
                    'EstimatedNetPayoutAmount',
                    'Currency',
                    'PickupWindowUtc',
                    'CompletedAtUtc',
                  ],
                  visibleItems.map((item) => [
                    item.publicLoadNumber,
                    (lang === 'en' ? item.originDisplayEn : item.originDisplayAr) ?? '',
                    (lang === 'en' ? item.destinationDisplayEn : item.destinationDisplayAr) ?? '',
                    item.executionStatus,
                    item.ownerDisplayName,
                    item.assignedDriverName ?? '',
                    item.assignedDriverPhone ?? '',
                    item.assignedVehiclePlate ?? '',
                    item.proofStatus,
                    item.hasActiveException ? 'Yes' : 'No',
                    item.agreedFreightAmount,
                    item.estimatedNetPayoutAmount,
                    item.currencyCode,
                    formatCsvUtcDate(item.pickupWindowStartUtc),
                    formatCsvUtcDate(item.completedAtUtc),
                  ]),
                  `hamoola-partner-trips-${new Date().toISOString().slice(0, 10)}.csv`,
                );
              }}
              disabled={visibleItems.length === 0}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              <AppIcon name="file-text" size="xs" />
              <span>{lang === 'en' ? 'Export Data' : 'تصدير البيانات'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('execution:refresh')}</span>
            </button>
          </div>
        </header>

        {/* Clean Uniform-Border Interactive KPI Row (tight alignment, zero dead whitespace) */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setStatusFilter('All')}
            className={`partner-surface-card flex cursor-pointer items-center gap-3 rounded-[14px] p-3.5 text-start transition-colors hover:border-primary ${
              statusFilter === 'All' ? 'border-primary' : ''
            }`}
          >
            <span className="icon-chip icon-chip--primary shrink-0">
              <AppIcon name="truck" size="sm" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-ink-muted">{t('execution:kpi.totalTrips')}</p>
              <p dir="ltr" className="mt-0.5 text-[22px] font-extrabold tabular-nums text-ink">{stats.total}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('PendingAssignment')}
            className={`partner-surface-card flex cursor-pointer items-center gap-3 rounded-[14px] p-3.5 text-start transition-colors hover:border-primary ${
              statusFilter === 'PendingAssignment' ? 'border-primary' : ''
            }`}
          >
            <span className="icon-chip icon-chip--warning shrink-0">
              <AppIcon name="clock" size="sm" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-ink-muted">{t('execution:kpi.needsAssignment')}</p>
              <p dir="ltr" className="mt-0.5 text-[22px] font-extrabold tabular-nums text-warning-strong">{stats.needsAssign}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('InTransit')}
            className={`partner-surface-card flex cursor-pointer items-center gap-3 rounded-[14px] p-3.5 text-start transition-colors hover:border-primary ${
              statusFilter === 'InTransit' ? 'border-primary' : ''
            }`}
          >
            <span className="icon-chip icon-chip--info shrink-0">
              <AppIcon name="mapPin" size="sm" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-ink-muted">{t('execution:kpi.activeTransit')}</p>
              <p dir="ltr" className="mt-0.5 text-[22px] font-extrabold tabular-nums text-primary-text">{stats.onRoad}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('Exceptions')}
            className={`partner-surface-card flex cursor-pointer items-center gap-3 rounded-[14px] p-3.5 text-start transition-colors hover:border-primary ${
              statusFilter === 'Exceptions' ? 'border-primary' : ''
            }`}
          >
            <span className={`icon-chip shrink-0 ${stats.exceptions > 0 ? 'icon-chip--danger' : 'icon-chip--success'}`}>
              <AppIcon name={stats.exceptions > 0 ? 'alertTriangle' : 'shield-check'} size="sm" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-ink-muted">{t('execution:kpi.activeExceptions')}</p>
              <p
                dir="ltr"
                className={`mt-0.5 text-[22px] font-extrabold tabular-nums ${
                  stats.exceptions > 0 ? 'text-danger-strong' : 'text-ink'
                }`}
              >
                {stats.exceptions}
              </p>
            </div>
          </button>
        </section>

        {/* Two-Row Clean Filter & Search Toolbar */}
        <section className="partner-surface-card space-y-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex w-full items-center gap-2 sm:max-w-[380px]">
              <input
                id="partner-execution-search"
                name="partnerExecutionSearch"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('execution:searchPlaceholder')}
                aria-label={t('execution:searchPlaceholder')}
                className="min-h-[38px] flex-1 rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
              />
              {(statusFilter !== 'All' || search.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('All');
                    setSearch('');
                  }}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink-secondary hover:border-primary hover:text-ink"
                >
                  {t('execution:filters.clearFilters', { defaultValue: lang === 'en' ? 'Clear' : 'مسح' })}
                </button>
              )}
            </div>
            <span className="text-[12px] font-bold text-ink-muted tabular-nums">
              {t('execution:kpi.totalTrips')}: {visibleItems.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-line-subtle pt-2.5">
            {FILTER_KEYS.map((key) => {
              const active = statusFilter === key;
              const count = filterCounts[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-accent'
                      : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
                  }`}
                >
                  <span>{t(`execution:filters.${key}`, { defaultValue: key })}</span>
                  <span dir="ltr" className="text-[11px] opacity-80 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Unified Enterprise Data Table */}
        {error ? (
          <div
            role="alert"
            className="rounded-[14px] border border-danger-border bg-danger-bg p-4 text-[13.5px] font-semibold text-danger-strong"
          >
            {error}
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="partner-surface-card h-16 animate-pulse rounded-[14px]" />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <section className="partner-surface-card flex flex-col items-center justify-center rounded-[16px] p-10 text-center">
            <span className="icon-chip icon-chip--primary mb-3">
              <AppIcon name="truck" size="lg" />
            </span>
            <h2 className="text-[16px] font-extrabold text-ink">{t('execution:empty.title')}</h2>
            <p className="mt-1 max-w-md text-[13px] text-ink-secondary">{t('execution:empty.description')}</p>
          </section>
        ) : (
          <div className="partner-surface-card overflow-x-auto rounded-[16px]">
            <table className="w-full min-w-[860px] text-start text-[13px]">
              <thead className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                <tr>
                  <th className="px-4 py-3 text-start">{t('execution:columns.loadRoute', { defaultValue: 'الحمولة والمسار' })}</th>
                  <th className="px-4 py-3 text-start">{t('execution:columns.shipperCrew', { defaultValue: 'الشاحن والسائق' })}</th>
                  <th className="px-4 py-3 text-start">{t('execution:columns.schedule', { defaultValue: 'موعد التحميل' })}</th>
                  <th className="px-4 py-3 text-start">{t('execution:columns.payout', { defaultValue: 'الأجرة والمستحق' })}</th>
                  <th className="px-4 py-3 text-start">{t('execution:columns.status', { defaultValue: 'الحالة والتنبيهات' })}</th>
                  <th className="px-4 py-3 text-end">{t('execution:columns.actions', { defaultValue: 'الإجراء' })}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {visibleItems.map((item) => {
                  const origin = lang === 'en' ? item.originDisplayEn : item.originDisplayAr;
                  const dest = lang === 'en' ? item.destinationDisplayEn : item.destinationDisplayAr;
                  const cargo = lang === 'en' ? item.cargoCategoryEn : item.cargoCategoryAr;
                  const weightTons =
                    item.estimatedTotalWeightKg != null && item.estimatedTotalWeightKg > 0
                      ? `${(item.estimatedTotalWeightKg / 1000).toFixed(1)} ${lang === 'en' ? 'T' : 'طن'}`
                      : null;

                  return (
                    <tr key={item.assignmentId} className="hover:bg-surface-hover/50">
                      <td className="px-4 py-3.5">
                        <p dir="ltr" className="font-mono text-[13.5px] font-extrabold text-ink">
                          {item.publicLoadNumber}
                        </p>
                        {origin || dest ? (
                          <p className="mt-0.5 text-[12.5px] font-semibold text-ink-secondary">
                            {origin ?? '—'} {arrow} {dest ?? '—'}
                          </p>
                        ) : null}
                        {(cargo || weightTons) && (
                          <p className="mt-0.5 text-[11.5px] text-ink-muted">
                            {[cargo, weightTons].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ink">{item.ownerDisplayName}</p>
                        {item.assignedDriverName ? (
                          <p className="mt-0.5 text-[12px] text-ink-secondary">
                            {item.assignedDriverName}
                            {item.assignedVehiclePlate ? ` • ${item.assignedVehiclePlate}` : ''}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[12px] font-semibold text-warning-strong">
                            {t('execution:unassignedCrew', { defaultValue: 'لم يُعيَّن سائق أو شاحنة بعد' })}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p dir="ltr" className="font-semibold tabular-nums text-ink">
                          {formatUtcTimestamp(item.pickupWindowStartUtc ?? item.updatedAtUtc, lang)}
                        </p>
                        {item.deliveryDeadlineUtc && (
                          <p dir="ltr" className="mt-0.5 text-[11.5px] tabular-nums text-ink-muted">
                            {formatUtcTimestamp(item.deliveryDeadlineUtc, lang)}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p dir="ltr" className="font-extrabold tabular-nums text-ink">
                          {formatMoneyAmount(item.estimatedNetPayoutAmount, item.currencyCode, lang)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {t('execution:estimatedNetLabel', { defaultValue: 'صافي مستحق' })}
                          {item.agreedFreightAmount > item.estimatedNetPayoutAmount && (
                            <>
                              {' • '}
                              <span dir="ltr" className="tabular-nums">
                                {formatMoneyAmount(item.agreedFreightAmount, item.currencyCode, lang)}
                              </span>
                            </>
                          )}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge
                            tone={statusTone(item.executionStatus)}
                            label={t(`execution:statuses.${item.executionStatus}`, {
                              defaultValue: item.executionStatus,
                            })}
                          />
                          {item.hasActiveException && (
                            <StatusBadge
                              tone="danger"
                              label={t('execution:milestones.activeExceptionBadge')}
                            />
                          )}
                          {(item.hasOpenDispute || item.hasActiveReversal) && (
                            <StatusBadge
                              tone="warning"
                              label={t('execution:filters.FinancialHold', { defaultValue: 'تعليق صرف' })}
                            />
                          )}
                        </div>
                        {item.hasActiveException && item.latestExceptionSummary && (
                          <p className="mt-1 max-w-[240px] truncate text-[11.5px] font-medium text-danger-strong">
                            {item.latestExceptionSummary}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-end">
                        <Link
                          to={`/execution/${item.loadId}`}
                          className={`inline-flex min-h-[34px] items-center rounded-[9px] px-3 text-[12px] font-bold transition-colors ${
                            item.executionStatus === 'PendingAssignment'
                              ? 'bg-primary text-on-accent hover:bg-primary-hover'
                              : 'border border-line bg-surface text-ink hover:border-primary hover:text-primary-text'
                          }`}
                        >
                          {resolveActionLabel(item)}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PartnerShell>
  );
}
