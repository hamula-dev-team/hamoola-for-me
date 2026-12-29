import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { notifyTerminalAdminUnauthorized } from '../../../shared/auth/sessionManager.ts';
import type { DepartmentCode, EmploymentStatus } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffDepartmentCatalogDto,
  type StaffDirectoryItemDto,
  type StaffDirectoryStatusCountsDto,
  type StaffPermissionCatalogDto,
  type StaffRoleCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
  fetchStaffDirectoryApi,
} from '../api/staffApi.ts';
import { AddStaffDrawer } from '../components/AddStaffDrawer.tsx';
import { StaffQuickAccessDrawer } from '../components/StaffQuickAccessDrawer.tsx';
import {
  STAFF_STATUS_BADGE_STYLES,
  resolveApiErrorMessage,
} from '../domain/staffAccess.ts';

type StatusFilter = 'ALL' | EmploymentStatus;

const STATUS_FILTER_OPTIONS: readonly StatusFilter[] = [
  'ALL',
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'TERMINATED',
];

/**
 * Clean dedicated Staff Directory (/staff) separated completely from Departments & Roles.
 * Includes a slide-over Permissions Switchboard Drawer for instant grant/revoke edits.
 */
export function DepartmentsStaffPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const { accessToken, hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManage = hasPermission('staff.manage');
  const canManageAccess = canManage;

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [staffList, setStaffList] = useState<StaffDirectoryItemDto[]>([]);

  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 12,
    totalCount: 0,
    hasNextPage: false,
  });
  const [statusCounts, setStatusCounts] = useState<StaffDirectoryStatusCountsDto>({
    all: 0,
    active: 0,
    onLeave: 0,
    suspended: 0,
    terminated: 0,
  });
  const [departmentCounts, setDepartmentCounts] = useState<Record<string, number>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [quickAccessStaffId, setQuickAccessStaffId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();

    void Promise.all([
      fetchDepartmentsCatalogApi(accessToken, i18n.language, controller.signal),
      fetchRolesCatalogApi(accessToken, i18n.language, controller.signal),
      fetchPermissionsCatalogApi(accessToken, i18n.language, controller.signal),
    ])
      .then(([deptsRes, rolesRes, permsRes]) => {
        if (controller.signal.aborted) return;
        if (deptsRes.status === 401 || rolesRes.status === 401 || permsRes.status === 401) {
          notifyTerminalAdminUnauthorized();
          return;
        }
        if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
        if (rolesRes.ok && rolesRes.data) setRoles(rolesRes.data);
        if (permsRes.ok && permsRes.data) {
          setPermissions(permsRes.data.permissions);
        }
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
      });

    return () => {
      controller.abort();
    };
  }, [accessToken, i18n.language, refreshNonce]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(null);

    void fetchStaffDirectoryApi(
      accessToken,
      i18n.language,
      {
        departmentCode: deptFilter,
        employmentStatus: statusFilter,
        search: debouncedSearch,
        page,
        pageSize,
      },
      controller.signal,
    )
      .then((staffRes) => {
        if (controller.signal.aborted) return;
        if (staffRes.status === 401) {
          notifyTerminalAdminUnauthorized();
          return;
        }
        if (staffRes.ok && staffRes.data) {
          setStaffList(staffRes.data.items);
          setPagination(staffRes.data.pagination);
          setStatusCounts(
            staffRes.data.statusCounts ?? {
              all: staffRes.data.pagination.totalCount,
              active: 0,
              onLeave: 0,
              suspended: 0,
              terminated: 0,
            },
          );
          setDepartmentCounts(staffRes.data.departmentCounts ?? {});
          setLoadError(null);
        } else {
          setLoadError(resolveApiErrorMessage(staffRes, (k) => t(k)));
        }
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [accessToken, debouncedSearch, deptFilter, i18n.language, page, pageSize, refreshNonce, statusFilter, t]);

  const totalPages =
    pagination.pageSize > 0 ? Math.ceil(pagination.totalCount / pagination.pageSize) : 0;

  useEffect(() => {
    if (!isLoading && totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [isLoading, page, totalPages]);

  const loadDirectoryAndCatalogs = useCallback(() => {
    setRefreshNonce((n) => n + 1);
  }, []);

  const allDepartmentsCount = useMemo(() => {
    const entries = Object.values(departmentCounts);
    return entries.length > 0
      ? entries.reduce((sum, count) => sum + count, 0)
      : statusCounts.all;
  }, [departmentCounts, statusCounts.all]);

  const statusCountMap: Record<StatusFilter, number> = {
    ALL: statusCounts.all,
    ACTIVE: statusCounts.active,
    ON_LEAVE: statusCounts.onLeave,
    SUSPENDED: statusCounts.suspended,
    TERMINATED: statusCounts.terminated,
  };

  const hasActiveFilter =
    deptFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setDeptFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:nav.groups.internalTeam')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold text-[#14213D] sm:text-[24px] dark:text-[#F1F5F9]">
              {t('admin:nav.staffOnly')}
            </h1>
            <span
              dir="ltr"
              className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]"
            >
              {pagination.totalCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadDirectoryAndCatalogs()}
            className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.refreshBtn')}</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setIsCreateDrawerOpen(true)}
              className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('admin:staff.actions.addStaff')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Department Tabs */}
      <div
        role="tablist"
        aria-label={t('admin:staff.createDrawer.departmentLabel')}
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={deptFilter === 'ALL'}
          onClick={() => {
            setDeptFilter('ALL');
            setPage(1);
          }}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            deptFilter === 'ALL'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          <span>{t('admin:staff.showAllDepartments')}</span>
          <span
            dir="ltr"
            className="rounded-full bg-[#FFFFFF]/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#64748B] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]"
          >
            {allDepartmentsCount}
          </span>
        </button>

        {departments.map((dept) => {
          const isSelected = deptFilter === dept.code;
          const count = departmentCounts[dept.code] ?? 0;
          return (
            <button
              key={dept.code}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setDeptFilter(dept.code);
                setPage(1);
              }}
              className={[
                'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                isSelected
                  ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
              ].join(' ')}
            >
              <span>{isAr ? dept.nameAr : dept.nameEn}</span>
              <span
                dir="ltr"
                className="rounded-full bg-[#FFFFFF]/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#64748B] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]"
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sub-bar under tabs: Search + Status Classification Pills */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="staff-directory-search" className="sr-only">
            {t('admin:staff.searchLabel')}
          </label>
          <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[#64748B] dark:text-[#94A3B8]">
            <AppIcon name="search" size="sm" />
          </span>
          <input
            id="staff-directory-search"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin:staff.searchPlaceholder')}
            className="admin-input min-h-[40px] bg-[#F6F8FB] ps-10 pe-3.5 text-[13px] font-medium dark:bg-[#0F172A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((status) => {
            const isSelected = statusFilter === status;
            const statusCount = statusCountMap[status];
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={[
                  'inline-flex h-[36px] cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-semibold transition-colors',
                  isSelected
                    ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                ].join(' ')}
              >
                <span>{t(`admin:staff.statuses.${status}`)}</span>
                <span
                  dir="ltr"
                  className="rounded-full bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#64748B] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]"
                >
                  {statusCount}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {isLoading ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('admin:staff.loadingDirectory')}
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40">
          <div className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
            <AppIcon name="shieldWarning" size="sm" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDirectoryAndCatalogs()}
            className="min-h-[42px] cursor-pointer rounded-[6px] bg-[#B91C1C] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#991B1B]"
          >
            {t('admin:staff.retryBtn')}
          </button>
        </div>
      ) : staffList.length > 0 ? (
        <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold text-[#475569] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.employeeCode')}
                  </th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.employee')}
                  </th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.department')}
                  </th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.email')}
                  </th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.status')}
                  </th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-start">
                    {t('admin:staff.table.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {staffList.map((staff) => {
                  const displayName = isAr ? staff.fullNameAr : staff.fullNameEn;
                  const deptName = isAr ? staff.departmentNameAr : staff.departmentNameEn;
                  const showQuickPermissions =
                    canManageAccess &&
                    !staff.isSystemProtected &&
                    staff.employmentStatus !== 'TERMINATED';

                  return (
                    <tr
                      key={staff.id}
                      className="divide-x divide-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 align-middle text-start">
                        <span
                          dir="ltr"
                          className="inline-block font-mono text-[12.5px] font-semibold tabular-nums text-[#475569] dark:text-[#CBD5E1]"
                        >
                          {staff.employeeCode}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3.5 py-3 align-middle text-start">
                        <div className="font-bold text-[13.5px] text-[#14213D] dark:text-[#F1F5F9]">
                          {displayName}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-3.5 py-3 align-middle text-start text-[13px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                        {deptName}
                      </td>

                      <td className="max-w-[230px] px-3.5 py-3 align-middle text-start">
                        <span
                          dir="ltr"
                          title={staff.email}
                          className="block truncate text-start font-mono text-[12.5px] font-medium text-[#334155] dark:text-[#CBD5E1]"
                        >
                          {staff.email}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3.5 py-3 align-middle text-start">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-3 py-0.5 text-[11.5px] font-bold ${STAFF_STATUS_BADGE_STYLES[staff.employmentStatus]}`}
                        >
                          {t(`admin:staff.statuses.${staff.employmentStatus}`)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3.5 py-3 align-middle text-start">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/staff/${staff.id}`)}
                            className="inline-flex h-[32px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-[#14B8A6] px-3 text-[12px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                          >
                            <span>{t('admin:staff.viewProfile')}</span>
                          </button>
                          {showQuickPermissions && (
                            <button
                              type="button"
                              onClick={() => setQuickAccessStaffId(staff.id)}
                              className="inline-flex h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-2.5 text-[12px] font-semibold text-[#00468C] transition-colors hover:bg-[#EAEEF4] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#80ACE0] dark:hover:bg-[#334155]"
                            >
                              <AppIcon name="key" size="xs" />
                              <span>{t('admin:staff.actions.quickPermissions')}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center dark:border-[#475569] dark:bg-[#1E293B]">
          <AppIcon name="users" size="xl" className="mx-auto text-[#94A3B8] dark:text-[#64748B]" />
          <p className="mt-3 text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {deptFilter !== 'ALL'
              ? t('admin:staff.emptyDepartment')
              : t('admin:staff.emptySearch')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F1F5F9] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
            >
              <span>{t('admin:staff.showAllDepartments')}</span>
            </button>
          )}
        </div>
      )}

      {!isLoading && !loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-[12.5px] dark:border-[#334155] dark:bg-[#1E293B]">
          <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:staff.pagination.summary', {
              shown: staffList.length,
              total: pagination.totalCount,
            })}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('admin:staff.pagination.pageSize')}
              </span>
              <select
                aria-label={t('admin:staff.pagination.pageSize')}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number.parseInt(e.target.value, 10));
                  setPage(1);
                }}
                className="rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[12px] font-bold text-[#14213D] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('admin:staff.pagination.previous')}
              </button>
              <span dir="ltr" className="px-2 font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                {pagination.page}
              </span>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('admin:staff.pagination.next')}
              </button>
            </div>
          </div>
        </div>
      )}

      {accessToken && isCreateDrawerOpen && (
        <AddStaffDrawer
          isOpen={isCreateDrawerOpen}
          accessToken={accessToken}
          departments={departments}
          roles={roles}
          permissions={permissions}
          initialDepartmentCode={deptFilter !== 'ALL' ? deptFilter : undefined}
          onClose={() => setIsCreateDrawerOpen(false)}
          onUnauthorized={notifyTerminalAdminUnauthorized}
          onCreated={(created) => {
            setIsCreateDrawerOpen(false);
            navigate(`/staff/${created.id}`);
          }}
        />
      )}

      {accessToken && quickAccessStaffId && (
        <StaffQuickAccessDrawer
          staffId={quickAccessStaffId}
          accessToken={accessToken}
          departments={departments}
          roles={roles}
          permissions={permissions}
          canEdit={canManageAccess}
          onClose={() => setQuickAccessStaffId(null)}
          onUnauthorized={notifyTerminalAdminUnauthorized}
          onSaved={() => {
            setQuickAccessStaffId(null);
            loadDirectoryAndCatalogs();
          }}
        />
      )}
    </div>
  );
}
