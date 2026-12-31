import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { FilterChips } from '../../../shared/components/ui/FilterChips.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import {
  type ToastTone,
  useToastNotifications,
} from '../../../shared/hooks/useToastNotifications.ts';
import {
  downloadShipperCsv,
  formatCsvUtcDate,
} from '../../../shared/utils/exportShipperCsv.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadListItemDto,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';
import { resolveStopDisplayLabel } from '../utils/draftMappers.ts';

const ALL_NON_DRAFT_STATUSES =
  'Published,Suspended,EscrowFunded,InTransit,Disputed,Completed,Cancelled';

const STATUS_FILTER_OPTIONS = [
  { value: 'all', apiStatus: ALL_NON_DRAFT_STATUSES, labelKey: 'loads:activeFilters.all' },
  { value: 'Published', apiStatus: 'Published', labelKey: 'loads:activeFilters.published' },
  {
    value: 'EscrowFunded,InTransit',
    apiStatus: 'EscrowFunded,InTransit',
    labelKey: 'loads:activeFilters.fundedAndTransit',
  },
  { value: 'Disputed', apiStatus: 'Disputed', labelKey: 'loads:activeFilters.disputed' },
  { value: 'Suspended', apiStatus: 'Suspended', labelKey: 'loads:activeFilters.suspended' },
  {
    value: 'Completed,Cancelled',
    apiStatus: 'Completed,Cancelled',
    labelKey: 'loads:activeFilters.closed',
  },
] as const;

type ActiveStatusFilter = (typeof STATUS_FILTER_OPTIONS)[number]['value'];

function resolveLoadStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Published':
      return 'info';
    case 'EscrowFunded':
    case 'InTransit':
    case 'Completed':
      return 'success';
    case 'Suspended':
      return 'warning';
    case 'Disputed':
    case 'Cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function ActiveLoadsPage() {
  const { i18n, t } = useTranslation(['loads', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const arrow = lang === 'en' ? '→' : '←';
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { actorUserId, ownerAccountId } = useShipperSession();

  const initialStatus = searchParams.get('status') ?? 'all';
  const validFilter: ActiveStatusFilter = STATUS_FILTER_OPTIONS.some(
    (opt) => opt.value === initialStatus,
  )
    ? (initialStatus as ActiveStatusFilter)
    : initialStatus === 'Completed'
      ? 'Completed,Cancelled'
      : 'all';

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [items, setItems] = useState<LoadListItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim());
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const setStatusFilter = useCallback(
    (next: ActiveStatusFilter) => {
      setPage(1);
      setLoading(true);
      const params = new URLSearchParams(searchParams);
      if (next === 'all') params.delete('status');
      else params.set('status', next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const apiStatusParam = useMemo(() => {
    const match = STATUS_FILTER_OPTIONS.find((opt) => opt.value === validFilter);
    return match ? match.apiStatus : ALL_NON_DRAFT_STATUSES;
  }, [validFilter]);

  useEffect(() => {
    const navState = location.state as {
      toast?: { tone: ToastTone; message: string };
    } | null;
    if (navState?.toast?.message) {
      pushToast(navState.toast.tone ?? 'success', navState.toast.message);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.pathname, location.search, location.state, navigate, pushToast]);

  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void (async () => {
      try {
        const [bundle, res] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.list(
            {
              status: apiStatusParam,
              search: deferredSearch || undefined,
              sortBy: 'updatedDesc',
              page,
              pageSize: 15,
            },
            { actorUserId, ownerAccountId },
            controller.signal,
          ),
        ]);
        if (controller.signal.aborted) return;
        setCatalogs(bundle);
        setItems(res.items);
        setTotalCount(res.meta.totalCount);
        setHasNextPage(res.meta.hasNextPage);
        setLoadFailed(false);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        const msg =
          err instanceof ShipperApiError && err.kind === 'apiUnavailable'
            ? t('common:errors.apiUnavailable')
            : err instanceof ShipperApiError && err.message
              ? err.message
              : t('common:errors.serverError');
        setLoadFailed(true);
        pushToast('error', msg);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [actorUserId, apiStatusParam, deferredSearch, ownerAccountId, page, pushToast, reloadTick, t]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    setReloadTick((n) => n + 1);
  }, []);

  return (
    <ShipperShell
      breadcrumb={[
        t('common:nav.groups.loads'),
        t('loads:page.activeLoadsTitle'),
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-ink">
                {t('loads:page.activeLoadsTitle')}
              </h1>
              <span
                dir="ltr"
                className="inline-flex items-center rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums"
              >
                {totalCount}
              </span>
            </div>
            <p className="mt-0.5 text-[13.5px] text-ink-muted">
              {t('loads:page.activeLoadsSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                downloadShipperCsv(
                  [
                    'PublicLoadNumber',
                    'Status',
                    'Origin',
                    'Destination',
                    'WeightKg',
                    'PricingMode',
                    'Amount',
                    'Currency',
                    'PickupWindowUtc',
                    'UpdatedAtUtc',
                  ],
                  items.map((item) => [
                    item.publicLoadNumber,
                    item.loadStatus,
                    resolveStopDisplayLabel(
                      {
                        regionId: item.originRegionId,
                        cityId: item.originCityId,
                        hubId: item.originHubId,
                        customCityName: item.originCustomCityName,
                      },
                      catalogs,
                      lang,
                    ),
                    resolveStopDisplayLabel(
                      {
                        regionId: item.destinationRegionId,
                        cityId: item.destinationCityId,
                        hubId: item.destinationHubId,
                        customCityName: item.destinationCustomCityName,
                      },
                      catalogs,
                      lang,
                    ),
                    item.estimatedTotalWeightKg ?? '',
                    item.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook',
                    item.freightPriceAmount ?? '',
                    item.loadCurrency ?? '',
                    formatCsvUtcDate(item.pickupWindowStartUtc),
                    formatCsvUtcDate(item.updatedAtUtc),
                  ]),
                  `hamoola-shipper-loads-${new Date().toISOString().slice(0, 10)}.csv`,
                );
              }}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary disabled:opacity-55"
            >
              <AppIcon name="fileText" size="sm" />
              <span>{lang === 'en' ? 'Export Data' : 'تصدير البيانات'}</span>
            </button>
            <button
              type="button"
              onClick={triggerReload}
              disabled={loading}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary disabled:opacity-55"
            >
              <AppIcon name="refresh" size="sm" className={loading ? 'animate-spin' : ''} />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* Search & Status Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[240px] flex-1 max-w-md">
            <input
              id="shipper-active-loads-search"
              name="activeLoadsSearch"
              type="search"
              data-shortcut-search="true"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder={t('loads:filters.activeSearchPlaceholder')}
              aria-label={t('loads:filters.activeSearchPlaceholder')}
              className="shipper-input px-3.5 text-[13.5px]"
            />
          </div>

          <FilterChips
            ariaLabel={t('loads:page.activeLoadsTitle')}
            value={validFilter}
            onChange={(next) => setStatusFilter(next as ActiveStatusFilter)}
            options={STATUS_FILTER_OPTIONS.map((opt) => ({
              value: opt.value,
              label: t(opt.labelKey),
            }))}
          />
        </div>

        {loading && items.length === 0 ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-[14px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : !loading && loadFailed ? (
          <EmptyState
            icon="alertTriangle"
            title={t('common:errors.apiUnavailable')}
            description={t('common:errors.serverError')}
            actionLabel={t('common:actions.retry')}
            onAction={triggerReload}
          />
        ) : !loading && items.length === 0 ? (
          <EmptyState
            icon="truck"
            title={t('loads:empty.activeTitle')}
            description={t('loads:empty.activeDesc')}
            actionLabel={
              validFilter !== 'all' || deferredSearch
                ? t('loads:activeFilters.resetBtn')
                : t('common:nav.items.drafts')
            }
            onAction={() => {
              if (validFilter !== 'all' || deferredSearch) {
                setSearch('');
                setStatusFilter('all');
              } else {
                navigate('/loads/drafts');
              }
            }}
          />
        ) : (
          <div className="shipper-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                    <th className="px-4 py-3 text-start">{t('loads:table.activeLoadNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.route')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.weightLabel', { defaultValue: lang === 'en' ? 'Weight' : 'الوزن' })}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.pricing')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.status')}</th>
                    <th className="px-4 py-3 text-end">{t('loads:table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[13.5px]">
                  {items.map((item) => {
                    const origin = resolveStopDisplayLabel(
                      {
                        regionId: item.originRegionId,
                        cityId: item.originCityId,
                        hubId: item.originHubId,
                        customCityName: item.originCustomCityName,
                      },
                      catalogs,
                      lang,
                    );
                    const dest = resolveStopDisplayLabel(
                      {
                        regionId: item.destinationRegionId,
                        cityId: item.destinationCityId,
                        hubId: item.destinationHubId,
                        customCityName: item.destinationCustomCityName,
                      },
                      catalogs,
                      lang,
                    );
                    const hasPrice =
                      typeof item.freightPriceAmount === 'number' &&
                      item.freightPriceAmount > 0;
                    return (
                      <tr key={item.loadId} className="hover:bg-surface-subtle/50">
                        <td className="px-4 py-3.5 font-bold text-ink">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              to={`/loads/active/${item.loadId}`}
                              dir="ltr"
                              className="font-mono text-primary-text hover:underline"
                            >
                              {item.publicLoadNumber}
                            </Link>
                            {item.creationBatchId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-bold text-info-strong">
                                <AppIcon name="layers" size="xs" />#
                                {item.batchSequenceNumber ?? 1}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-ink">
                          {origin} {arrow} {dest}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {item.estimatedTotalWeightKg
                            ? `${(item.estimatedTotalWeightKg / 1000).toLocaleString(undefined, {
                                maximumFractionDigits: 1,
                              })} ${t('loads:table.tonUnit')}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 font-semibold tabular-nums">
                          {hasPrice ? (
                            <div className="flex flex-col">
                              <span dir="ltr" className="font-bold text-ink">
                                {item.freightPriceAmount!.toLocaleString()}{' '}
                                {item.loadCurrency ?? ''}
                              </span>
                              <span className="text-[11.5px] font-medium text-ink-muted">
                                {item.isNegotiable
                                  ? t('loads:table.negotiable')
                                  : t('loads:table.fixedPriceBadge')}
                              </span>
                            </div>
                          ) : (
                            <span>{t('loads:table.negotiable')}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            label={t(`loads:table.loadStatuses.${item.loadStatus}`, {
                              defaultValue: item.loadStatus,
                            })}
                            tone={resolveLoadStatusTone(item.loadStatus)}
                            showDot
                          />
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <Link
                            to={`/loads/active/${item.loadId}`}
                            className="shipper-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink hover:border-primary"
                          >
                            <AppIcon name="eye" size="xs" />
                            <span>
                              {item.loadStatus === 'Published' || item.loadStatus === 'Suspended'
                                ? t('loads:table.monitorAction')
                                : t('loads:table.viewDetailsAction')}
                            </span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(page > 1 || hasNextPage) && (
              <div className="flex items-center justify-between gap-3 border-t border-line-subtle bg-surface-subtle/40 px-4 py-3">
                <span className="text-[12.5px] font-semibold text-ink-muted tabular-nums">
                  {t('loads:activeFilters.pageSummary', {
                    page,
                    total: totalCount,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => Math.max(1, p - 1));
                    }}
                    className="inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {t('common:actions.previous')}
                  </button>
                  <button
                    type="button"
                    disabled={!hasNextPage || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => p + 1);
                    }}
                    className="inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {t('common:actions.next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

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
