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
  const canManageAccess = hasPermission('rbac.manage') || canManage;

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [staffList, setStaffList] = useState<StaffDirectoryItemDto[]>([]);

  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [quickAccessStaffId, setQuickAccessStaffId] = useState<string | null>(null);

  const fetchAllData = useCallback(async () => {
    if (!accessToken) return null;
    const [deptsRes, rolesRes, permsRes, staffRes] = await Promise.all([
      fetchDepartmentsCatalogApi(accessToken, i18n.language),
      fetchRolesCatalogApi(accessToken, i18n.language),
      fetchPermissionsCatalogApi(accessToken, i18n.language),
      fetchStaffDirectoryApi(accessToken, i18n.language),
    ]);
    return { deptsRes, rolesRes, permsRes, staffRes };
  }, [accessToken, i18n.language]);

  const applyFetchResults = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchAllData>>) => {
      if (!bundle) return;
      const { deptsRes, rolesRes, permsRes, staffRes } = bundle;
      if (
        deptsRes.status === 401 ||
        rolesRes.status === 401 ||
        permsRes.status === 401 ||
        staffRes.status === 401
      ) {
        notifyTerminalAdminUnauthorized();
        return;
      }

      if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
      if (rolesRes.ok && rolesRes.data) setRoles(rolesRes.data);
      if (permsRes.ok && permsRes.data) {
        setPermissions(permsRes.data.permissions);
      }

      if (staffRes.ok && staffRes.data) {
        setStaffList(staffRes.data);
        setLoadError(null);
      } else {
        setLoadError(resolveApiErrorMessage(staffRes, (k) => t(k)));
      }

      setIsLoading(false);
    },
    [t],
  );

  const loadDirectoryAndCatalogs = useCallback(async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchAllData();
    applyFetchResults(bundle);
  }, [accessToken, applyFetchResults, fetchAllData]);

  useEffect(() => {
    let active = true;
    void fetchAllData().then((bundle) => {
      if (active) {
        applyFetchResults(bundle);
      }
    });
    return () => {
      active = false;
    };
  }, [applyFetchResults, fetchAllData]);

  const filteredStaff = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return staffList.filter((member) => {
      if (deptFilter !== 'ALL' && member.departmentCode !== deptFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && member.employmentStatus !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        member.fullNameAr.toLowerCase().includes(normalizedQuery) ||
        member.fullNameEn.toLowerCase().includes(normalizedQuery) ||
        member.employeeCode.toLowerCase().includes(normalizedQuery) ||
        member.email.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [deptFilter, searchQuery, staffList, statusFilter]);

  const hasActiveFilter =
    deptFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setDeptFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('admin:nav.groups.internalTeam')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold text-[#14213D] sm:text-[24px]">
              {t('admin:nav.staffOnly')}
            </h1>
            <span
              dir="ltr"
              className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA]"
            >
              {staffList.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDirectoryAndCatalogs()}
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
          onClick={() => setDeptFilter('ALL')}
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
            {staffList.length}
          </span>
        </button>

        {departments.map((dept) => {
          const isSelected = deptFilter === dept.code;
          const count = staffList.filter((s) => s.departmentCode === dept.code).length;
          return (
            <button
              key={dept.code}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setDeptFilter(dept.code)}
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
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin:staff.searchPlaceholder')}
            className="admin-input min-h-[40px] bg-[#F6F8FB] ps-10 pe-3.5 text-[13px] font-medium dark:bg-[#0F172A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((status) => {
            const isSelected = statusFilter === status;
            const deptScopedStaff =
              deptFilter === 'ALL'
                ? staffList
                : staffList.filter((s) => s.departmentCode === deptFilter);
            const statusCount =
              status === 'ALL'
                ? deptScopedStaff.length
                : deptScopedStaff.filter((s) => s.employmentStatus === status).length;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(status)}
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
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B]">
          {t('admin:staff.loadingDirectory')}
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5">
          <div className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#B91C1C]">
            <AppIcon name="shieldWarning" size="sm" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDirectoryAndCatalogs()}
            className="min-h-[42px] cursor-pointer rounded-[6px] bg-[#B91C1C] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('admin:staff.retryBtn')}
          </button>
        </div>
      ) : filteredStaff.length > 0 ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredStaff.map((staff) => {
            const displayName = isAr ? staff.fullNameAr : staff.fullNameEn;
            const deptName = isAr ? staff.departmentNameAr : staff.departmentNameEn;
            const initial = displayName.trim().slice(0, 1);
            const accentBarClass =
              staff.employmentStatus === 'ACTIVE'
                ? 'bg-[#10B981]'
                : staff.employmentStatus === 'ON_LEAVE'
                  ? 'bg-[#0054A6] dark:bg-[#1F6BC2]'
                  : staff.employmentStatus === 'SUSPENDED'
                    ? 'bg-[#F59E0B]'
                    : 'bg-[#EF4444]';
            const showQuickPermissions =
              canManageAccess &&
              !staff.isSystemProtected &&
              staff.employmentStatus !== 'TERMINATED';

            return (
              <article
                key={staff.id}
                className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
              >
                <div className={`h-[3px] w-full ${accentBarClass}`} />

                <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0054A6] text-[15px] font-bold text-[#FFFFFF]"
                      >
                        {initial}
                      </div>
                      <span
                        className={`inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${STAFF_STATUS_BADGE_STYLES[staff.employmentStatus]}`}
                      >
                        {t(`admin:staff.statuses.${staff.employmentStatus}`)}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                        {displayName}
                      </h2>
                      <p className="mt-0.5 truncate text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        {deptName}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                      <span
                        dir="ltr"
                        className="font-mono text-[11.5px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
                      >
                        {staff.employeeCode}
                      </span>
                      <span
                        dir="ltr"
                        className="truncate font-mono text-[12px] font-semibold text-[#14213D] dark:text-[#F1F5F9]"
                      >
                        {staff.email}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {showQuickPermissions && (
                      <button
                        type="button"
                        onClick={() => setQuickAccessStaffId(staff.id)}
                        className="inline-flex h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3 text-[12.5px] font-semibold text-[#00468C] transition-colors hover:bg-[#EAEEF4] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#80ACE0] dark:hover:bg-[#334155]"
                      >
                        <AppIcon name="key" size="xs" />
                        <span>{t('admin:staff.actions.quickPermissions')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(`/staff/${staff.id}`)}
                      className="inline-flex h-[36px] flex-1 cursor-pointer items-center justify-center rounded-[6px] bg-[#14B8A6] px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                    >
                      <span>{t('admin:staff.viewProfile')}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center">
          <AppIcon name="users" size="xl" className="mx-auto text-[#94A3B8]" />
          <p className="mt-3 text-[14.5px] font-bold text-[#14213D]">
            {deptFilter !== 'ALL'
              ? t('admin:staff.emptyDepartment')
              : t('admin:staff.emptySearch')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#14213D]"
            >
              <span>{t('admin:staff.showAllDepartments')}</span>
            </button>
          )}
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
            void loadDirectoryAndCatalogs();
          }}
        />
      )}
    </div>
  );
}
