import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { AdminAuditLogsQueryParams } from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffPermissionCatalogDto,
  fetchPermissionsCatalogApi,
} from '../../staff/index.ts';
import {
  type AuditCategoryFilter,
  resolveAuditActionLabel,
  resolveAuditBadgeTone,
  resolveAuditCategory,
  resolveAuditPermissionLabel,
  resolveAuditTargetLabel,
} from '../domain/auditPresentation.ts';

const CATEGORY_TABS: AuditCategoryFilter[] = [
  'ALL',
  'VERIFICATION',
  'SECURITY',
  'GOVERNANCE',
];

const SCHEMA_OPTIONS = [
  'ALL',
  'verification',
  'profiles',
  'identity',
  'staff',
  'rbac',
  'settings',
] as const;

export function AuditLogsPage() {
  const { t, i18n } = useTranslation('admin');
  const {
    accessToken,
    auditLogs,
    auditLogsPagination,
    auditLogsAvailableActionCodes,
    auditLogsAvailableActions,
    auditLogsKpis,
    refreshAuditLogs,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);

  const [categoryFilter, setCategoryFilter] =
    useState<AuditCategoryFilter>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [targetSchemaFilter, setTargetSchemaFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const buildQuery = useCallback((): AdminAuditLogsQueryParams => {
    const cleanSearch = debouncedSearch.trim();
    return {
      category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
      search: cleanSearch || undefined,
      actionCode: actionFilter !== 'ALL' ? actionFilter : undefined,
      targetSchema: targetSchemaFilter !== 'ALL' ? targetSchemaFilter : undefined,
      page,
      pageSize,
    };
  }, [
    categoryFilter,
    debouncedSearch,
    actionFilter,
    targetSchemaFilter,
    page,
    pageSize,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshAuditLogs(buildQuery(), controller.signal);
    return () => {
      controller.abort();
    };
  }, [buildQuery, refreshAuditLogs]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    void fetchPermissionsCatalogApi(accessToken, i18n.language).then((res) => {
      if (active && res.ok && res.data) {
        setPermissions(res.data.permissions);
      }
    });
    return () => {
      active = false;
    };
  }, [accessToken, i18n.language]);

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    await refreshAuditLogs(buildQuery());
    setIsRefreshing(false);
  };

  const kpis = useMemo(() => {
    if (auditLogsKpis) {
      return auditLogsKpis;
    }
    return {
      total: auditLogsPagination.totalCount || auditLogs.length,
      approvals: 0,
      alerts: 0,
      governance: 0,
    };
  }, [auditLogsKpis, auditLogs.length, auditLogsPagination.totalCount]);

  const allActionOptions = useMemo(() => {
    if (auditLogsAvailableActions.length > 0) {
      return auditLogsAvailableActions;
    }
    const seen = new Set<string>();
    const derived: { actionCode: string; targetSchema: string }[] = [];
    for (const log of auditLogs) {
      const key = `${log.targetSchema}:${log.actionCode}`;
      if (!seen.has(key)) {
        seen.add(key);
        derived.push({ actionCode: log.actionCode, targetSchema: log.targetSchema });
      }
    }
    if (derived.length > 0) {
      return derived;
    }
    return auditLogsAvailableActionCodes.map((actionCode) => ({
      actionCode,
      targetSchema: 'ALL',
    }));
  }, [auditLogsAvailableActions, auditLogsAvailableActionCodes, auditLogs]);

  const getSchemasForCategory = useCallback(
    (cat: AuditCategoryFilter) => {
      const schemas = new Set<string>();
      for (const opt of allActionOptions) {
        if (opt.targetSchema === 'ALL') continue;
        if (cat === 'ALL' || resolveAuditCategory(opt.actionCode) === cat) {
          schemas.add(opt.targetSchema);
        }
      }
      const ordered: string[] = SCHEMA_OPTIONS.filter(
        (s) => s !== 'ALL' && schemas.has(s),
      );
      for (const s of schemas) {
        if (!ordered.includes(s)) {
          ordered.push(s);
        }
      }
      return ordered;
    },
    [allActionOptions],
  );

  const availableSchemas = useMemo(
    () => getSchemasForCategory(categoryFilter),
    [getSchemasForCategory, categoryFilter],
  );

  const getActionsForFilters = useCallback(
    (cat: AuditCategoryFilter, schema: string) => {
      const codes = new Set<string>();
      for (const opt of allActionOptions) {
        const matchesCat =
          cat === 'ALL' || resolveAuditCategory(opt.actionCode) === cat;
        const matchesSchema =
          schema === 'ALL' || opt.targetSchema === schema;
        if (matchesCat && matchesSchema) {
          codes.add(opt.actionCode);
        }
      }
      return Array.from(codes).sort((a, b) => a.localeCompare(b));
    },
    [allActionOptions],
  );

  const availableActions = useMemo(
    () => getActionsForFilters(categoryFilter, targetSchemaFilter),
    [getActionsForFilters, categoryFilter, targetSchemaFilter],
  );

  const handleCategoryChange = (nextCat: AuditCategoryFilter) => {
    const nextSchemas = getSchemasForCategory(nextCat);
    const nextSchema =
      nextCat === 'VERIFICATION'
        ? 'ALL'
        : targetSchemaFilter !== 'ALL' && !nextSchemas.includes(targetSchemaFilter)
          ? 'ALL'
          : targetSchemaFilter;
    const nextActions = getActionsForFilters(nextCat, nextSchema);
    if (actionFilter !== 'ALL' && !nextActions.includes(actionFilter)) {
      setActionFilter('ALL');
    }
    setTargetSchemaFilter(nextSchema);
    setCategoryFilter(nextCat);
    setPage(1);
  };

  const handleSchemaChange = (nextSchema: string) => {
    const nextActions = getActionsForFilters(categoryFilter, nextSchema);
    if (actionFilter !== 'ALL' && !nextActions.includes(actionFilter)) {
      setActionFilter('ALL');
    }
    setTargetSchemaFilter(nextSchema);
    setPage(1);
  };

  const visible = auditLogs;

  const resetFilters = () => {
    setCategoryFilter('ALL');
    setActionFilter('ALL');
    setTargetSchemaFilter('ALL');
    setPage(1);
    setSearchQuery('');
    setDebouncedSearch('');
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 text-start">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div className="space-y-1">
          <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('audit.breadcrumb')}
          </p>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9] sm:text-[24px]">
              {t('audit.title')}
            </h1>
            <span
              dir="ltr"
              className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
            >
              {kpis.total}
            </span>
          </div>
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">{t('audit.subtitle')}</p>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void handleManualRefresh()}
          className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
        >
          <AppIcon
            name="refreshCw"
            size="sm"
            className={isRefreshing ? 'animate-spin' : ''}
          />
          <span>{t('audit.refreshBtn')}</span>
        </button>
      </header>

      {/* 4-KPI Summary Strip (MonsterASP Accent-Bar Cards) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#0054A6]" />
          <div className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('audit.kpis.total')}
              </p>
              <p
                dir="ltr"
                className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#14213D] tabular-nums dark:text-[#F1F5F9]"
              >
                {kpis.total}
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-[6px] bg-[#EAEEF4] text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]">
              <AppIcon name="fileSearch" size="md" />
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#14B8A6]" />
          <div className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('audit.kpis.approvals')}
              </p>
              <p
                dir="ltr"
                className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#15803D] tabular-nums dark:text-emerald-400"
              >
                {kpis.approvals}
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-[6px] bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
              <AppIcon name="checkCircle" size="md" />
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#E11D48]" />
          <div className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('audit.kpis.alerts')}
              </p>
              <p
                dir="ltr"
                className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#B91C1C] tabular-nums dark:text-rose-400"
              >
                {kpis.alerts}
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-[6px] bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300">
              <AppIcon name="shieldWarning" size="md" />
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#4F46E5]" />
          <div className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('audit.kpis.governance')}
              </p>
              <p
                dir="ltr"
                className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#14213D] tabular-nums dark:text-[#F1F5F9]"
              >
                {kpis.governance}
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-[6px] bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]">
              <AppIcon name="shield" size="md" />
            </span>
          </div>
        </div>
      </section>

      {/* Category Tabs */}
      <div
        role="tablist"
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]"
      >
        {CATEGORY_TABS.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleCategoryChange(cat)}
              className={[
                'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                active
                  ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
              ].join(' ')}
            >
              {t(`audit.categories.${cat}`)}
            </button>
          );
        })}
      </div>

      {/* Filter & Table Card */}
      <section className="space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Search Box */}
          <div className="relative min-w-[240px] flex-1 sm:max-w-[360px]">
            <AppIcon
              name="search"
              size="sm"
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t('audit.searchPlaceholder')}
              className="admin-input min-h-[40px] bg-[#F6F8FB] py-2 pe-3 ps-9 text-[13px] font-medium dark:bg-[#0F172A]"
            />
          </div>

          {/* Target Schema Filter */}
          <div className="relative">
            <select
              aria-label={t('audit.targetCol')}
              disabled={categoryFilter === 'VERIFICATION'}
              value={
                categoryFilter === 'VERIFICATION' &&
                availableSchemas.includes('verification')
                  ? 'verification'
                  : targetSchemaFilter
              }
              onChange={(e) => handleSchemaChange(e.target.value)}
              className="admin-input min-h-[40px] cursor-pointer appearance-none bg-[#F6F8FB] py-2 pe-9 ps-3.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#0F172A]"
            >
              <option value="ALL">{t('audit.schemaAll')}</option>
              {availableSchemas.map((schema) => (
                <option key={schema} value={schema}>
                  {t(`audit.schemas.${schema}`, { defaultValue: schema })}
                </option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              size="xs"
              className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
            />
          </div>

          {/* Human-Readable Operation Filter */}
          <div className="relative">
            <select
              aria-label={t('audit.actionCol')}
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="admin-input min-h-[40px] cursor-pointer appearance-none bg-[#F6F8FB] py-2 pe-9 ps-3.5 text-[13px] font-semibold dark:bg-[#0F172A]"
            >
              <option value="ALL">{t('audit.filterAll')}</option>
              {availableActions.map((code) => (
                <option key={code} value={code}>
                  {resolveAuditActionLabel(code, t)}
                </option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              size="xs"
              className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#F6F8FB] p-10 text-center dark:border-[#334155] dark:bg-[#0F172A]">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFFFFF] text-[#00468C] ring-1 ring-[#E2E8F0] dark:bg-[#1E293B] dark:text-[#B3CDEC] dark:ring-[#334155]">
              <AppIcon name="fileSearch" size="lg" />
            </span>
            <h2 className="mt-3 text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('audit.emptyTitle')}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('audit.emptySubtitle')}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex h-[38px] cursor-pointer items-center rounded-[6px] bg-[#0054A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#00468C] dark:bg-[#4F46E5] dark:hover:bg-[#4338CA]"
            >
              {t('audit.resetFiltersBtn')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-start text-[13.5px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F6F8FB] text-[12px] text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.actorCol')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.actionCol')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.permissionCol')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.targetCol')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.reasonCol')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('audit.timeCol')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {visible.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors duration-150 hover:bg-[#F6F8FB] dark:hover:bg-[#0F172A]/60"
                  >
                    <td className="px-3 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {log.actorNameAr}
                        </span>
                        <span
                          dir="ltr"
                          className="inline-block whitespace-nowrap rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569] tabular-nums dark:bg-[#334155] dark:text-[#CBD5E1]"
                        >
                          {log.actorEmployeeCode}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${resolveAuditBadgeTone(log.actionCode)}`}
                      >
                        {resolveAuditActionLabel(log.actionCode, t)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 font-medium text-[#475569] dark:text-[#CBD5E1]">
                      {resolveAuditPermissionLabel(
                        log.permissionUsed,
                        permissions,
                        isAr,
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-[#475569] dark:text-[#CBD5E1]">
                      {resolveAuditTargetLabel(
                        log.targetSchema,
                        log.targetTable,
                        t,
                      )}
                    </td>
                    <td className="max-w-[260px] px-3 py-3.5 text-[13px] text-[#475569] dark:text-[#94A3B8]">
                      {log.reason || '—'}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        dir="ltr"
                        className="inline-block whitespace-nowrap text-[12.5px] font-semibold text-[#475569] tabular-nums dark:text-[#94A3B8]"
                      >
                        {log.createdAt}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3 text-[12.5px] dark:border-[#334155]">
          <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('audit.pagination.summary', {
              shown: visible.length,
              total: auditLogsPagination.totalCount,
            })}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('audit.pagination.pageSize')}
              </span>
              <select
                aria-label={t('audit.pagination.pageSize')}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number.parseInt(e.target.value, 10));
                  setPage(1);
                }}
                className="rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[12px] font-bold text-[#14213D] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || isRefreshing}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('audit.pagination.previous')}
              </button>
              <span dir="ltr" className="px-2 font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                {auditLogsPagination.page}
              </span>
              <button
                type="button"
                disabled={!auditLogsPagination.hasNextPage || isRefreshing}
                onClick={() => setPage((p) => p + 1)}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('audit.pagination.next')}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
