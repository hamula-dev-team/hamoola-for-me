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
import { formatMoneyAmount, formatUtcTimestamp, type UiLang } from '../../marketplace/utils/marketplaceFormatting.ts';

const FILTER_KEYS = [
  'All',
  'PendingAssignment',
  'Assigned',
  'InTransit',
  'ArrivedAtDropoff',
  'DeliveryProofPending',
  'Completed',
] as const;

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

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<TripAssignmentSummaryDto[]>([]);
  const [reliability, setReliability] = useState<CarrierReliabilityDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [listSettled, relSettled] = await Promise.allSettled([
          listMyExecutionAssignments(
            { status: statusFilter, search, page: 1, pageSize: 40 },
            actor,
            signal,
          ),
          getCarrierReliability(actor.partnerAccountId, actor, signal),
        ]);
        if (signal?.aborted) return;
        if (relSettled.status === 'fulfilled') {
          setReliability(relSettled.value);
        }
        if (listSettled.status === 'fulfilled') {
          setItems(listSettled.value.items);
        } else {
          const err = listSettled.reason;
          if ((err as Error)?.name === 'AbortError') return;
          const isGenericServerErr =
            err instanceof PartnerApiError && (err.httpStatus ?? 0) >= 500;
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
    [actor, search, statusFilter, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const stats = useMemo(() => {
    const needsAssign = items.filter((i) => i.executionStatus === 'PendingAssignment').length;
    const onRoad = items.filter((i) =>
      ['Assigned', 'EnRouteToPickup', 'ArrivedAtPickup', 'LoadingStarted', 'InTransit', 'ArrivedAtDropoff'].includes(
        i.executionStatus,
      ),
    ).length;
    const exceptions = items.filter((i) => i.hasActiveException).length;
    return { total: items.length, needsAssign, onRoad, exceptions };
  }, [items]);

  const breadcrumb = t('execution:breadcrumbList', { returnObjects: true }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="icon-chip icon-chip--primary mt-0.5">
              <AppIcon name="truck" size="md" />
            </span>
            <div>
              <h1 className="text-[22px] font-extrabold text-ink">
                {t('execution:pageTitle')}
              </h1>
              <p className="mt-1 text-[13.5px] text-ink-secondary">
                {t('execution:pageSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadPartnerCsv(
                  [
                    'PublicLoadNumber',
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
                  items.map((item) => [
                    item.publicLoadNumber,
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
              disabled={items.length === 0}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              <AppIcon name="file-text" size="xs" />
              <span>{lang === 'en' ? 'Export Data' : 'تصدير البيانات'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('execution:refresh')}</span>
            </button>
          </div>
        </header>

        {/* Carrier Operational Reliability Strip (DEC-PROD-012) */}
        {reliability && (
          <section className="partner-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="icon-chip icon-chip--success">
                <AppIcon name="shield-check" size="sm" />
              </span>
              <div>
                <p className="text-[13.5px] font-extrabold text-ink">
                  {t('execution:reliability.title')}
                </p>
                <p className="text-[12px] text-ink-muted">
                  {t('execution:reliability.verifiedSeparate')}
                </p>
              </div>
            </div>

            {reliability.isSampleSufficient ? (
              <div className="flex flex-wrap items-center gap-4 text-[13px]">
                <span className="rounded-full bg-surface-subtle px-3 py-1 font-bold text-ink-secondary">
                  {t('execution:reliability.resolvedCount', { count: reliability.resolvedTripsCount })}
                </span>
                <div>
                  <span className="text-ink-muted">{t('execution:reliability.completionRate')}: </span>
                  <strong dir="ltr" className="tabular-nums text-success-strong">
                    {reliability.completionRatePercent ?? 0}%
                  </strong>
                </div>
                <div>
                  <span className="text-ink-muted">{t('execution:reliability.cleanEpodRate')}: </span>
                  <strong dir="ltr" className="tabular-nums text-primary-text">
                    {reliability.cleanEpodRatePercent ?? 0}%
                  </strong>
                </div>
              </div>
            ) : (
              <span className="rounded-full border border-line-subtle bg-surface-subtle px-3 py-1 text-[12px] font-semibold text-ink-secondary">
                {t('execution:reliability.insufficientSample', {
                  min: reliability.minimumTripsRequired,
                  current: reliability.resolvedTripsCount,
                })}
              </span>
            )}
          </section>
        )}

        {/* KPI Row */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="partner-surface-card rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('execution:kpi.totalTrips')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-ink">{stats.total}</p>
          </div>
          <div className="partner-surface-card card-stripe-warning rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('execution:kpi.needsAssignment')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-warning-strong">{stats.needsAssign}</p>
          </div>
          <div className="partner-surface-card card-stripe-primary rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('execution:kpi.activeTransit')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-primary-text">{stats.onRoad}</p>
          </div>
          <div className={`partner-surface-card rounded-[16px] p-4 ${stats.exceptions > 0 ? 'card-stripe-danger' : ''}`}>
            <p className="text-[12px] font-semibold text-ink-muted">{t('execution:kpi.activeExceptions')}</p>
            <p dir="ltr" className={`mt-1 text-[24px] font-extrabold tabular-nums ${stats.exceptions > 0 ? 'text-danger-strong' : 'text-ink'}`}>
              {stats.exceptions}
            </p>
          </div>
        </section>

        {/* Filters & Search */}
        <section className="partner-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_KEYS.map((key) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-accent shadow-xs'
                      : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
                  }`}
                >
                  {t(`execution:filters.${key}`)}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-[280px]">
            <input
              id="partner-execution-search"
              name="partnerExecutionSearch"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('execution:searchPlaceholder')}
              className="min-h-[40px] w-full rounded-[12px] border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-primary"
            />
          </div>
        </section>

        {error && (
          <div role="alert" className="rounded-[14px] border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-bold text-danger-strong">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="partner-surface-card h-[168px] animate-pulse rounded-[16px] p-4" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="partner-surface-card rounded-[18px] p-10 text-center">
            <span className="icon-chip icon-chip--neutral mx-auto mb-3">
              <AppIcon name="truck" size="md" />
            </span>
            <h2 className="text-[16px] font-extrabold text-ink">{t('execution:empty.title')}</h2>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-secondary">
              {t('execution:empty.description')}
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {items.map((trip) => (
              <article
                key={trip.assignmentId}
                className={`partner-surface-card surface-card-interactive flex flex-col justify-between gap-3 rounded-[16px] p-4 ${
                  trip.hasActiveException
                    ? 'card-stripe-danger'
                    : trip.executionStatus === 'PendingAssignment'
                      ? 'card-stripe-warning'
                      : trip.executionStatus === 'Completed'
                        ? 'card-stripe-success'
                        : 'card-stripe-primary'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono text-[15px] font-extrabold text-ink">
                        {trip.publicLoadNumber}
                      </span>
                      <StatusBadge
                        tone={statusTone(trip.executionStatus)}
                        label={t(`execution:statuses.${trip.executionStatus}`, { defaultValue: trip.executionStatus })}
                      />
                    </div>
                    <strong dir="ltr" className="text-[14.5px] font-extrabold tabular-nums text-primary-text">
                      {formatMoneyAmount(trip.estimatedNetPayoutAmount, trip.currencyCode, lang)}
                    </strong>
                  </div>

                  <p className="text-[13px] font-semibold text-ink-secondary">
                    {trip.ownerDisplayName}
                    {trip.assignedDriverName ? ` • ${trip.assignedDriverName}` : ''}
                    {trip.assignedVehiclePlate ? ` (${trip.assignedVehiclePlate})` : ''}
                  </p>

                  {trip.hasActiveException && trip.latestExceptionSummary && (
                    <div className="flex items-start gap-2 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12px] font-semibold text-danger-strong">
                      <AppIcon name="alertTriangle" size="xs" className="mt-0.5 shrink-0" />
                      <span className="line-clamp-2">{trip.latestExceptionSummary}</span>
                    </div>
                  )}

                  {(trip.hasOpenDispute || trip.hasActiveReversal) && (
                    <div className="rounded-[10px] border border-warning-border bg-warning-soft px-3 py-1.5 text-[12px] font-bold text-warning-strong">
                      {t('execution:milestones.disputePaused')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
                  <span dir="ltr" className="text-[11.5px] tabular-nums text-ink-muted">
                    {formatUtcTimestamp(trip.updatedAtUtc, lang)}
                  </span>
                  <Link
                    to={`/execution/${trip.loadId}`}
                    className="partner-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    <span>{t('execution:openRoom')}</span>
                    <AppIcon name="chevronRight" size="xs" flipInRtl />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </PartnerShell>
  );
}
