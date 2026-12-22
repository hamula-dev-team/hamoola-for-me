import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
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

export function AuditLogsPage() {
  const { t, i18n } = useTranslation('admin');
  const { accessToken, auditLogs, refreshAuditLogs } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);

  const [categoryFilter, setCategoryFilter] =
    useState<AuditCategoryFilter>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    void refreshAuditLogs();
  }, [refreshAuditLogs]);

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
    await refreshAuditLogs();
    setIsRefreshing(false);
  };

  const kpis = useMemo(() => {
    let approvals = 0;
    let alerts = 0;
    let governance = 0;
    for (const log of auditLogs) {
      if (log.actionCode === 'VERIFICATION_APPROVED') {
        approvals += 1;
      } else if (
        log.actionCode === 'VERIFICATION_REJECTED' ||
        log.actionCode === 'STAFF_LOGIN_FAILED' ||
        log.actionCode === 'STAFF_LOGIN_LOCKED' ||
        log.actionCode === 'ADMIN_LOGIN_FAILED' ||
        log.actionCode === 'ADMIN_LOGIN_LOCKED'
      ) {
        alerts += 1;
      } else if (resolveAuditCategory(log.actionCode) === 'GOVERNANCE') {
        governance += 1;
      }
    }
    return {
      total: auditLogs.length,
      approvals,
      alerts,
      governance,
    };
  }, [auditLogs]);

  const availableActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.actionCode))),
    [auditLogs],
  );

  const visible = useMemo(() => {
    const cleanSearch = searchQuery.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (
        categoryFilter !== 'ALL' &&
        resolveAuditCategory(log.actionCode) !== categoryFilter
      ) {
        return false;
      }
      if (actionFilter !== 'ALL' && log.actionCode !== actionFilter) {
        return false;
      }
      if (!cleanSearch) {
        return true;
      }
      const actionLabel = resolveAuditActionLabel(log.actionCode, t);
      const permLabel = resolveAuditPermissionLabel(
        log.permissionUsed,
        permissions,
        isAr,
      );
      const targetLabel = resolveAuditTargetLabel(
        log.targetSchema,
        log.targetTable,
        t,
      );
      return (
        log.actorNameAr.toLowerCase().includes(cleanSearch) ||
        log.actorEmployeeCode.toLowerCase().includes(cleanSearch) ||
        actionLabel.toLowerCase().includes(cleanSearch) ||
        permLabel.toLowerCase().includes(cleanSearch) ||
        targetLabel.toLowerCase().includes(cleanSearch) ||
        (log.reason?.toLowerCase().includes(cleanSearch) ?? false)
      );
    });
  }, [auditLogs, categoryFilter, actionFilter, searchQuery, t, permissions, isAr]);

  const resetFilters = () => {
    setCategoryFilter('ALL');
    setActionFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5 text-start">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="space-y-1">
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('audit.breadcrumb')}
          </p>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EEF2FF] text-[#4338CA]">
              <AppIcon name="fileSearch" size="md" />
            </span>
            <h1 className="text-[22px] font-bold text-[#0F172A]">
              {t('audit.title')}
            </h1>
          </div>
          <p className="text-[13.5px] text-[#64748B]">{t('audit.subtitle')}</p>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void handleManualRefresh()}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors duration-150 hover:border-[#4338CA] hover:bg-[#EEF2FF]/50 hover:text-[#4338CA] disabled:opacity-60"
        >
          <AppIcon
            name="refreshCw"
            size="sm"
            className={isRefreshing ? 'animate-spin' : ''}
          />
          <span>{t('audit.refreshBtn')}</span>
        </button>
      </header>

      {/* 4-KPI Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5">
          <div>
            <p className="text-[12.5px] font-semibold text-[#64748B]">
              {t('audit.kpis.total')}
            </p>
            <p
              dir="ltr"
              className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#0F172A] tabular-nums"
            >
              {kpis.total}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#EEF2FF] text-[#4338CA]">
            <AppIcon name="fileSearch" size="md" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5">
          <div>
            <p className="text-[12.5px] font-semibold text-[#64748B]">
              {t('audit.kpis.approvals')}
            </p>
            <p
              dir="ltr"
              className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#15803D] tabular-nums"
            >
              {kpis.approvals}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#DCFCE7] text-[#15803D]">
            <AppIcon name="checkCircle" size="md" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5">
          <div>
            <p className="text-[12.5px] font-semibold text-[#64748B]">
              {t('audit.kpis.alerts')}
            </p>
            <p
              dir="ltr"
              className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#B91C1C] tabular-nums"
            >
              {kpis.alerts}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#FEE2E2] text-[#B91C1C]">
            <AppIcon name="shieldWarning" size="md" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5">
          <div>
            <p className="text-[12.5px] font-semibold text-[#64748B]">
              {t('audit.kpis.governance')}
            </p>
            <p
              dir="ltr"
              className="mt-1.5 text-start text-[26px] font-bold leading-none text-[#0F172A] tabular-nums"
            >
              {kpis.governance}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#F1F5F9] text-[#475569]">
            <AppIcon name="shield" size="md" />
          </span>
        </div>
      </section>

      {/* Filter & Table Card */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Category Segmented Pills */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            {CATEGORY_TABS.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={[
                    'min-h-[36px] cursor-pointer rounded-[9px] px-3 py-1.5 text-[12.5px] font-bold transition-colors duration-150',
                    active
                      ? 'bg-[#4338CA] text-[#FFFFFF]'
                      : 'text-[#475569] hover:bg-[#FFFFFF] hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {t(`audit.categories.${cat}`)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Box */}
            <div className="relative min-w-[240px] flex-1 sm:w-[290px] sm:flex-none">
              <AppIcon
                name="search"
                size="sm"
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('audit.searchPlaceholder')}
                className="min-h-[44px] w-full rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition-colors duration-150 focus:border-[#4338CA]"
              />
            </div>

            {/* Human-Readable Operation Filter */}
            <div className="relative">
              <select
                aria-label={t('audit.actionCol')}
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="min-h-[44px] cursor-pointer appearance-none rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-9 ps-3.5 text-[13px] font-semibold text-[#0F172A] outline-none transition-colors duration-150 focus:border-[#4338CA]"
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
                className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[#64748B]"
              />
            </div>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFFFFF] text-[#4338CA] ring-1 ring-[#E2E8F0]">
              <AppIcon name="fileSearch" size="lg" />
            </span>
            <h2 className="mt-3 text-[15px] font-bold text-[#0F172A]">
              {t('audit.emptyTitle')}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {t('audit.emptySubtitle')}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-[12px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] transition-opacity hover:opacity-95"
            >
              {t('audit.resetFiltersBtn')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-start text-[13.5px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                  <th className="py-3 pe-4 text-start font-medium">
                    {t('audit.actorCol')}
                  </th>
                  <th className="py-3 pe-4 text-start font-medium">
                    {t('audit.actionCol')}
                  </th>
                  <th className="py-3 pe-4 text-start font-medium">
                    {t('audit.permissionCol')}
                  </th>
                  <th className="py-3 pe-4 text-start font-medium">
                    {t('audit.targetCol')}
                  </th>
                  <th className="py-3 pe-4 text-start font-medium">
                    {t('audit.reasonCol')}
                  </th>
                  <th className="py-3 text-start font-medium">
                    {t('audit.timeCol')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {visible.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors duration-150 hover:bg-[#F8FAFC]"
                  >
                    <td className="py-3.5 pe-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A]">
                          {log.actorNameAr}
                        </span>
                        <span
                          dir="ltr"
                          className="inline-block whitespace-nowrap rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569] tabular-nums"
                        >
                          {log.actorEmployeeCode}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pe-4">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${resolveAuditBadgeTone(log.actionCode)}`}
                      >
                        {resolveAuditActionLabel(log.actionCode, t)}
                      </span>
                    </td>
                    <td className="py-3.5 pe-4 font-medium text-[#475569]">
                      {resolveAuditPermissionLabel(
                        log.permissionUsed,
                        permissions,
                        isAr,
                      )}
                    </td>
                    <td className="py-3.5 pe-4 text-[#475569]">
                      {resolveAuditTargetLabel(
                        log.targetSchema,
                        log.targetTable,
                        t,
                      )}
                    </td>
                    <td className="max-w-[260px] py-3.5 pe-4 text-[13px] text-[#475569]">
                      {log.reason || '—'}
                    </td>
                    <td className="py-3.5">
                      <span
                        dir="ltr"
                        className="inline-block whitespace-nowrap text-[12.5px] font-semibold text-[#475569] tabular-nums"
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
      </section>
    </div>
  );
}
