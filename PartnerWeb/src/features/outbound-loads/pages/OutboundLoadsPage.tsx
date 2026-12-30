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
import { fetchPartnerCatalogBundle } from '../../marketplace/api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';
import { listOutboundLoads } from '../api/outboundLoadsApi.ts';
import type { OutboundLoadListItemDto } from '../types/outboundLoads.types.ts';

const STATUS_FILTERS = [
  'All',
  'Draft',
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
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const arrow = lang === 'en' ? '→' : '←';

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<OutboundLoadListItemDto[]>([]);
  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [listSettled, catSettled] = await Promise.allSettled([
          listOutboundLoads(
            { status: statusFilter, search, sortBy: 'updatedDesc', page: 1, pageSize: 50 },
            actor,
            signal,
          ),
          fetchPartnerCatalogBundle(actor, signal),
        ]);
        if (signal?.aborted) return;
        if (catSettled.status === 'fulfilled') setCatalogs(catSettled.value);
        if (listSettled.status === 'fulfilled') {
          setItems(listSettled.value.items);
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
    [actor, search, statusFilter, t],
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

  const stats = useMemo(() => {
    const drafts = items.filter((i) => i.loadStatus === 'Draft').length;
    const published = items.filter((i) => i.loadStatus === 'Published').length;
    const inExecution = items.filter((i) =>
      ['EscrowFunded', 'InTransit'].includes(i.loadStatus),
    ).length;
    return { total: items.length, drafts, published, inExecution };
  }, [items]);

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
    const rows = items.map((item) => [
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
      `hamoola-outbound-loads-${new Date().toISOString().slice(0, 10)}.csv`,
    );
  };

  const breadcrumb = t('outboundLoads:breadcrumbList', { returnObjects: true }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="icon-chip icon-chip--primary mt-0.5">
              <AppIcon name="packageBox" size="md" />
            </span>
            <div>
              <h1 className="text-[22px] font-extrabold text-ink">
                {t('outboundLoads:pageTitle')}
              </h1>
              <p className="mt-1 text-[13.5px] text-ink-secondary">
                {t('outboundLoads:pageSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={items.length === 0}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              <AppIcon name="file-text" size="xs" />
              <span>{t('outboundLoads:exportCsv')}</span>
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

        {/* Blind Brokerage Privacy Banner */}
        <section className="flex items-start gap-3 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-3">
          <span className="icon-chip icon-chip--primary shrink-0">
            <AppIcon name="lock" size="sm" />
          </span>
          <div className="text-[12.5px]">
            <p className="font-extrabold text-primary-text">
              {t('outboundLoads:privacyNoticeTitle')}
            </p>
            <p className="mt-0.5 text-ink-secondary">
              {t('outboundLoads:privacyNoticeBody')}
            </p>
          </div>
        </section>

        {/* KPI Row */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="partner-surface-card rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.total')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-ink">{stats.total}</p>
          </div>
          <div className="partner-surface-card card-stripe-warning rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.drafts')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-warning-strong">{stats.drafts}</p>
          </div>
          <div className="partner-surface-card card-stripe-primary rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.published')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-primary-text">{stats.published}</p>
          </div>
          <div className="partner-surface-card card-stripe-success rounded-[16px] p-4">
            <p className="text-[12px] font-semibold text-ink-muted">{t('outboundLoads:kpi.inExecution')}</p>
            <p dir="ltr" className="mt-1 text-[24px] font-extrabold tabular-nums text-success-strong">{stats.inExecution}</p>
          </div>
        </section>

        {/* Filter Chips & Search */}
        <section className="partner-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((key) => {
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
                  {t(`outboundLoads:filters.${key}`)}
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-[300px]">
            <input
              id="partner-outbound-search"
              name="partnerOutboundSearch"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('outboundLoads:searchPlaceholder')}
              className="min-h-[40px] w-full rounded-[12px] border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-primary"
            />
          </div>
        </section>

        {/* Error / Loading / Empty / List */}
        {error ? (
          <div
            role="alert"
            className="rounded-[14px] border border-danger-border bg-danger-bg p-4 text-[13.5px] font-semibold text-danger-strong"
          >
            {error}
          </div>
        ) : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="partner-surface-card h-24 animate-pulse rounded-[16px]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <section className="partner-surface-card flex flex-col items-center justify-center rounded-[18px] p-10 text-center">
            <span className="icon-chip icon-chip--primary mb-3">
              <AppIcon name="packageBox" size="lg" />
            </span>
            <h2 className="text-[16px] font-extrabold text-ink">
              {t('outboundLoads:emptyTitle')}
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
            <table className="w-full min-w-[760px] text-start text-[13px]">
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
                {items.map((item) => {
                  const origin = resolveCity(item.originCityId, item.originCustomCityName);
                  const dest = resolveCity(item.destinationCityId, item.destinationCustomCityName);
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
                            {(item.estimatedTotalWeightKg / 1000).toFixed(1)} T
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          tone={statusTone(item.loadStatus)}
                          label={t(`outboundLoads:statuses.${item.loadStatus}`, {
                            defaultValue: item.loadStatus,
                          })}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-2">
                          {item.loadStatus === 'Draft' && (
                            <Link
                              to={`/outbound-loads/${item.loadId}/edit`}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary"
                            >
                              <AppIcon name="edit" size="xs" />
                              <span>{t('outboundLoads:actions.editDraft')}</span>
                            </Link>
                          )}
                          <Link
                            to={`/outbound-loads/${item.loadId}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[10px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                          >
                            <span>{t('outboundLoads:actions.openDetail')}</span>
                          </Link>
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
    </PartnerShell>
  );
}
