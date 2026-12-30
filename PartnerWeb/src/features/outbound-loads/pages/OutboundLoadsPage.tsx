import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import {
  downloadPartnerCsv,
  formatCsvUtcDate,
} from '../../../shared/utils/exportPartnerCsv.ts';
import { fetchPartnerCatalogBundle } from '../../marketplace/api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';
import {
  deleteOutboundDraft,
  duplicateOutboundDraft,
  listOutboundLoads,
} from '../api/outboundLoadsApi.ts';
import type { OutboundLoadListItemDto } from '../types/outboundLoads.types.ts';

type ViewTab = 'active' | 'drafts';
type ReadinessFilter = 'all' | 'ready' | 'incomplete';

const ACTIVE_STATUS_FILTERS = [
  'All',
  'Published',
  'EscrowFunded',
  'InTransit',
  'Completed',
  'Cancelled',
] as const;

function statusTone(status: string): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'Published':
      return 'info';
    case 'EscrowFunded':
    case 'InTransit':
    case 'Completed':
      return 'success';
    case 'Draft':
    case 'Suspended':
      return 'warning';
    case 'Disputed':
    case 'Cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function OutboundLoadsPage() {
  const { t, i18n } = useTranslation(['outboundLoads', 'common']);
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const arrow = lang === 'en' ? '→' : '←';

  const activeTab: ViewTab = searchParams.get('tab') === 'drafts' ? 'drafts' : 'active';
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>('all');
  const [search, setSearch] = useState('');
  const [allItems, setAllItems] = useState<OutboundLoadListItemDto[]>([]);
  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OutboundLoadListItemDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setTab = (next: ViewTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'drafts') {
      nextParams.set('tab', 'drafts');
    } else {
      nextParams.delete('tab');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [listSettled, catSettled] = await Promise.allSettled([
          listOutboundLoads(
            { search, sortBy: 'updatedDesc', page: 1, pageSize: 100 },
            actor,
            signal,
          ),
          fetchPartnerCatalogBundle(actor, signal),
        ]);
        if (signal?.aborted) return;
        if (catSettled.status === 'fulfilled') setCatalogs(catSettled.value);
        if (listSettled.status === 'fulfilled') {
          setAllItems(listSettled.value.items);
        } else {
          const err = listSettled.reason;
          if ((err as Error)?.name === 'AbortError') return;
          setError(
            err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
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

  const cityNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalogs?.cities ?? []) {
      map.set(c.cityId, lang === 'en' ? c.nameEn : c.nameAr);
    }
    return map;
  }, [catalogs, lang]);

  const resolveCity = (cityId: string | null, custom: string | null) =>
    (cityId ? cityNameById.get(cityId) : null) ?? custom ?? '—';

  const draftItems = useMemo(
    () => allItems.filter((i) => i.loadStatus === 'Draft'),
    [allItems],
  );
  const nonDraftItems = useMemo(
    () => allItems.filter((i) => i.loadStatus !== 'Draft'),
    [allItems],
  );

  const visibleItems = useMemo(() => {
    if (activeTab === 'drafts') {
      if (readinessFilter === 'ready') return draftItems.filter((d) => d.isReadyToPublish);
      if (readinessFilter === 'incomplete') return draftItems.filter((d) => !d.isReadyToPublish);
      return draftItems;
    }
    if (statusFilter === 'All') return nonDraftItems;
    return nonDraftItems.filter((i) => i.loadStatus === statusFilter);
  }, [activeTab, draftItems, nonDraftItems, readinessFilter, statusFilter]);

  const stats = useMemo(() => {
    const published = nonDraftItems.filter((i) => i.loadStatus === 'Published').length;
    const inExecution = nonDraftItems.filter((i) =>
      ['EscrowFunded', 'InTransit'].includes(i.loadStatus),
    ).length;
    return {
      total: allItems.length,
      drafts: draftItems.length,
      published,
      inExecution,
    };
  }, [allItems.length, draftItems.length, nonDraftItems]);

  const activeFilterCounts = useMemo(() => {
    const counts: Record<string, number> = { All: nonDraftItems.length };
    for (const item of nonDraftItems) {
      counts[item.loadStatus] = (counts[item.loadStatus] ?? 0) + 1;
    }
    return counts;
  }, [nonDraftItems]);

  const hasActiveFilter =
    Boolean(search.trim()) ||
    (activeTab === 'active' ? statusFilter !== 'All' : readinessFilter !== 'all');

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setReadinessFilter('all');
  };

  const handleDuplicate = async (item: OutboundLoadListItemDto) => {
    setBusyId(item.loadId);
    try {
      await duplicateOutboundDraft(item.loadId, actor);
      showToast(t('outboundLoads:draftActions.duplicatedToast'), 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.loadId);
    try {
      await deleteOutboundDraft(deleteTarget.loadId, deleteTarget.rowVersion, actor);
      setDeleteTarget(null);
      showToast(t('outboundLoads:draftActions.deletedToast'), 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'PublicLoadNumber',
      'Status',
      'ExternalClientName',
      'ExternalClientReference',
      'Origin',
      'Destination',
      'WeightKg',
      'Amount',
      'Currency',
      'PickupWindowUtc',
      'UpdatedAtUtc',
    ];
    const rows = visibleItems.map((item) => [
      item.publicLoadNumber,
      item.loadStatus,
      item.externalClientName ?? '',
      item.externalClientReference ?? '',
      resolveCity(item.originCityId, item.originCustomCityName),
      resolveCity(item.destinationCityId, item.destinationCustomCityName),
      item.estimatedTotalWeightKg ?? '',
      item.freightPriceAmount ?? '',
      item.loadCurrency ?? '',
      formatCsvUtcDate(item.pickupWindowStartUtc),
      formatCsvUtcDate(item.updatedAtUtc),
    ]);
    downloadPartnerCsv(
      headers,
      rows,
      `hamoola-client-loads-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  };

  const breadcrumb = t('outboundLoads:breadcrumbList', { returnObjects: true }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-4">
        {/* Clean Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="packageBox" size="md" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[21px] font-extrabold text-ink">
                  {t('outboundLoads:pageTitle')}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
                  <AppIcon name="lock" size="xs" />
                  <span>{t('outboundLoads:privacyBadge')}</span>
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-ink-secondary">
                {t('outboundLoads:pageSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={visibleItems.length === 0}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              <AppIcon name="file-text" size="xs" />
              <span>{t('outboundLoads:exportData')}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('outboundLoads:refresh')}</span>
            </button>
            <Link
              to="/outbound-loads/new"
              className="partner-btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] bg-primary px-4 text-[13px] font-bold text-on-accent shadow-xs hover:bg-primary-hover"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('outboundLoads:createCta')}</span>
            </Link>
          </div>
        </header>

        {/* Compact Interactive KPI Row */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setTab('active');
              setStatusFilter('All');
            }}
            className="partner-surface-card cursor-pointer rounded-[14px] p-3.5 text-start transition-colors hover:border-primary"
          >
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.total')}</p>
            <p dir="ltr" className="mt-1 text-[22px] font-extrabold tabular-nums text-ink">{stats.total}</p>
          </button>
          <button
            type="button"
            onClick={() => setTab('drafts')}
            className={`partner-surface-card card-stripe-warning cursor-pointer rounded-[14px] p-3.5 text-start transition-colors ${
              activeTab === 'drafts' ? 'ring-2 ring-warning-border' : 'hover:border-primary'
            }`}
          >
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.drafts')}</p>
            <p dir="ltr" className="mt-1 text-[22px] font-extrabold tabular-nums text-warning-strong">{stats.drafts}</p>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('active');
              setStatusFilter('Published');
            }}
            className="partner-surface-card card-stripe-primary cursor-pointer rounded-[14px] p-3.5 text-start transition-colors hover:border-primary"
          >
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.published')}</p>
            <p dir="ltr" className="mt-1 text-[22px] font-extrabold tabular-nums text-primary-text">{stats.published}</p>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('active');
              setStatusFilter('InTransit');
            }}
            className="partner-surface-card card-stripe-success cursor-pointer rounded-[14px] p-3.5 text-start transition-colors hover:border-primary"
          >
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.inExecution')}</p>
            <p dir="ltr" className="mt-1 text-[22px] font-extrabold tabular-nums text-success-strong">{stats.inExecution}</p>
          </button>
        </section>

        {/* Primary Tabs (Active Loads | Drafts) + Filters & Search */}
        <section className="partner-surface-card space-y-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-3">
            <div role="tablist" className="inline-flex rounded-[12px] border border-line-subtle bg-surface-subtle p-1">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'active'}
                onClick={() => setTab('active')}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[9px] px-4 text-[13px] font-bold transition-colors ${
                  activeTab === 'active'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <span>{t('outboundLoads:tabs.active')}</span>
                <span dir="ltr" className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] tabular-nums">
                  {nonDraftItems.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'drafts'}
                onClick={() => setTab('drafts')}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[9px] px-4 text-[13px] font-bold transition-colors ${
                  activeTab === 'drafts'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <span>{t('outboundLoads:tabs.drafts')}</span>
                <span dir="ltr" className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] tabular-nums">
                  {draftItems.length}
                </span>
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:max-w-[380px]">
              <input
                id="partner-outbound-search"
                name="partnerOutboundSearch"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('outboundLoads:searchPlaceholder')}
                aria-label={t('outboundLoads:searchPlaceholder')}
                className="min-h-[38px] flex-1 rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
              />
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink-secondary hover:border-primary hover:text-ink"
                >
                  {t('outboundLoads:filters.clearFilters')}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeTab === 'drafts' ? (
              (['all', 'ready', 'incomplete'] as const).map((key) => {
                const active = readinessFilter === key;
                const count =
                  key === 'all'
                    ? draftItems.length
                    : key === 'ready'
                      ? draftItems.filter((d) => d.isReadyToPublish).length
                      : draftItems.filter((d) => !d.isReadyToPublish).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setReadinessFilter(key)}
                    className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                      active
                        ? 'bg-primary text-on-accent'
                        : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
                    }`}
                  >
                    <span>{t(`outboundLoads:readiness.${key}`)}</span>
                    <span dir="ltr" className="text-[11px] opacity-80 tabular-nums">({count})</span>
                  </button>
                );
              })
            ) : (
              ACTIVE_STATUS_FILTERS.map((key) => {
                const active = statusFilter === key;
                const count = activeFilterCounts[key] ?? 0;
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
                    <span>{t(`outboundLoads:filters.${key}`)}</span>
                    <span dir="ltr" className="text-[11px] opacity-80 tabular-nums">({count})</span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Data Table */}
        {error ? (
          <div
            role="alert"
            className="rounded-[14px] border border-danger-border bg-danger-bg p-4 text-[13.5px] font-semibold text-danger-strong"
          >
            {error}
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="partner-surface-card h-20 animate-pulse rounded-[14px]"
              />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <section className="partner-surface-card flex flex-col items-center justify-center rounded-[16px] p-10 text-center">
            <span className="icon-chip icon-chip--primary mb-3">
              <AppIcon name="packageBox" size="lg" />
            </span>
            <h2 className="text-[16px] font-extrabold text-ink">
              {activeTab === 'drafts' ? t('outboundLoads:emptyDraftsTitle') : t('outboundLoads:emptyTitle')}
            </h2>
            <p className="mt-1 max-w-md text-[13px] text-ink-secondary">
              {t('outboundLoads:emptyBody')}
            </p>
            <Link
              to="/outbound-loads/new"
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('outboundLoads:createCta')}</span>
            </Link>
          </section>
        ) : (
          <div className="partner-surface-card overflow-x-auto rounded-[16px]">
            <table className="w-full min-w-[780px] text-start text-[13px]">
              <thead className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                <tr>
                  <th className="px-4 py-3 text-start">{t('outboundLoads:columns.load')}</th>
                  <th className="px-4 py-3 text-start">{t('outboundLoads:columns.clientPrivate')}</th>
                  <th className="px-4 py-3 text-start">{t('outboundLoads:columns.cargoPrice')}</th>
                  <th className="px-4 py-3 text-start">{t('outboundLoads:columns.status')}</th>
                  <th className="px-4 py-3 text-end">{t('outboundLoads:columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {visibleItems.map((item) => {
                  const origin = resolveCity(item.originCityId, item.originCustomCityName);
                  const dest = resolveCity(item.destinationCityId, item.destinationCustomCityName);
                  const isDraft = item.loadStatus === 'Draft';
                  const isPublished = item.loadStatus === 'Published';
                  const isExecution = ['EscrowFunded', 'InTransit', 'Completed'].includes(item.loadStatus);
                  const isBusy = busyId === item.loadId;
                  return (
                    <tr key={item.loadId} className="hover:bg-surface-hover/50">
                      <td className="px-4 py-3.5">
                        <p dir="ltr" className="font-mono text-[13.5px] font-extrabold text-ink">
                          {item.publicLoadNumber}
                        </p>
                        <p className="mt-0.5 text-[12.5px] font-semibold text-ink-secondary">
                          {origin} {arrow} {dest}
                        </p>
                        {item.pickupWindowStartUtc && (
                          <p dir="ltr" className="mt-0.5 text-[11.5px] tabular-nums text-ink-muted">
                            {formatUtcTimestamp(item.pickupWindowStartUtc, lang)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <AppIcon name="lock" size="xs" className="shrink-0 text-primary-text" />
                          <span className="font-bold text-ink">
                            {item.externalClientName || '—'}
                          </span>
                        </div>
                        {item.externalClientReference && (
                          <p dir="ltr" className="mt-0.5 font-mono text-[11.5px] text-ink-muted">
                            {item.externalClientReference}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p dir="ltr" className="font-extrabold tabular-nums text-ink">
                          {item.freightPriceAmount != null && item.loadCurrency
                            ? formatMoneyAmount(item.freightPriceAmount, item.loadCurrency, lang)
                            : '—'}
                        </p>
                        {item.estimatedTotalWeightKg != null && (
                          <p dir="ltr" className="mt-0.5 text-[11.5px] tabular-nums text-ink-muted">
                            {(item.estimatedTotalWeightKg / 1000).toFixed(1)} {lang === 'en' ? 'T' : 'طن'}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge
                            tone={statusTone(item.loadStatus)}
                            label={t(`outboundLoads:statuses.${item.loadStatus}`, {
                              defaultValue: item.loadStatus,
                            })}
                          />
                          {isDraft && (
                            <StatusBadge
                              tone={item.isReadyToPublish ? 'success' : 'neutral'}
                              label={t(
                                item.isReadyToPublish
                                  ? 'outboundLoads:readiness.readyBadge'
                                  : 'outboundLoads:readiness.incompleteBadge',
                              )}
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {isDraft ? (
                            <>
                              <Link
                                to={`/outbound-loads/${item.loadId}/edit`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-[9px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                              >
                                <AppIcon name="edit" size="xs" />
                                <span>{t('outboundLoads:actions.continueDraft')}</span>
                              </Link>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDuplicate(item)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink hover:border-primary disabled:opacity-50"
                              >
                                {t('outboundLoads:actions.duplicateDraft')}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setDeleteTarget(item)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] border border-danger-border bg-surface px-2.5 text-[12px] font-bold text-danger-strong hover:bg-danger-bg disabled:opacity-50"
                              >
                                {t('outboundLoads:actions.deleteDraft')}
                              </button>
                            </>
                          ) : (
                            <>
                              {isExecution && (
                                <Link
                                  to={`/execution/${item.loadId}`}
                                  className="inline-flex min-h-[34px] items-center rounded-[9px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                                >
                                  {t('outboundLoads:actions.trackTrip')}
                                </Link>
                              )}
                              <Link
                                to={`/outbound-loads/${item.loadId}`}
                                className="inline-flex min-h-[34px] items-center rounded-[9px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                              >
                                {isPublished
                                  ? t('outboundLoads:actions.reviewBids')
                                  : t('outboundLoads:actions.openDetail')}
                              </Link>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Delete Draft Modal */}
      <CenteredModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t('outboundLoads:draftActions.confirmDeleteTitle')}
        closeAriaLabel={lang === 'ar' ? 'إغلاق' : 'Close'}
      >
        <div className="space-y-4">
          <p className="text-[13.5px] text-ink-secondary">
            {t('outboundLoads:draftActions.confirmDeleteBody', {
              code: deleteTarget?.publicLoadNumber ?? '',
            })}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink"
            >
              {t('common:actions.cancel', { defaultValue: lang === 'ar' ? 'إلغاء' : 'Cancel' })}
            </button>
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => void handleConfirmDelete()}
              className="min-h-[38px] cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {t('outboundLoads:draftActions.confirmDeleteCta')}
            </button>
          </div>
        </div>
      </CenteredModal>
    </PartnerShell>
  );
}
