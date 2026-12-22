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
            <h1 className="text-[22px] font-bold text-[#0F172A] sm:text-[24px]">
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
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.refreshBtn')}</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setIsCreateDrawerOpen(true)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-4 py-2 text-[13.5px] font-bold text-[#FFFFFF] hover:bg-[#3730A3]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('admin:staff.actions.addStaff')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Compact Toolbar: Search + Department Filter Dropdown + Status Pills */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-3">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="staff-directory-search" className="sr-only">
            {t('admin:staff.searchLabel')}
          </label>
          <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[#64748B]">
            <AppIcon name="search" size="sm" />
          </span>
          <input
            id="staff-directory-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin:staff.searchPlaceholder')}
            className="admin-input min-h-[42px] ps-10 pe-3.5 text-[13px] font-medium"
          />
        </div>

        <select
          aria-label={t('admin:staff.createDrawer.departmentLabel')}
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as 'ALL' | DepartmentCode)}
          className="admin-input min-h-[42px] w-auto min-w-[190px] px-3 text-[13px] font-semibold"
        >
          <option value="ALL">{t('admin:staff.showAllDepartments')}</option>
          {departments.map((dept) => (
            <option key={dept.code} value={dept.code}>
              {isAr ? dept.nameAr : dept.nameEn}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((status) => {
            const isSelected = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(status)}
                className={[
                  'min-h-[40px] cursor-pointer rounded-[10px] border px-3 py-1.5 text-[12px] font-bold transition-colors',
                  isSelected
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]',
                ].join(' ')}
              >
                {t(`admin:staff.statuses.${status}`)}
              </button>
            );
          })}
        </div>
      </section>

      {isLoading ? (
        <div className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B]">
          {t('admin:staff.loadingDirectory')}
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#FECACA] bg-[#FEF2F2] p-5">
          <div className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#B91C1C]">
            <AppIcon name="shieldWarning" size="sm" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDirectoryAndCatalogs()}
            className="min-h-[42px] cursor-pointer rounded-[12px] bg-[#B91C1C] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('admin:staff.retryBtn')}
          </button>
        </div>
      ) : filteredStaff.length > 0 ? (
        <section className="overflow-x-auto rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF]">
          <table className="w-full min-w-[760px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                <th className="px-5 py-3 text-start">{t('admin:staff.table.employee')}</th>
                <th className="px-4 py-3 text-start">{t('admin:staff.detail.meta.department')}</th>
                <th className="px-4 py-3 text-start">{t('admin:myProfile.fields.status')}</th>
                <th className="px-5 py-3 text-end">{t('admin:queue.actionCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredStaff.map((staff) => {
                const displayName = isAr ? staff.fullNameAr : staff.fullNameEn;
                const deptName = isAr ? staff.departmentNameAr : staff.departmentNameEn;
                const initial = displayName.trim().slice(0, 1);

                return (
                  <tr
                    key={staff.id}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5 text-start">
                      <div className="flex items-center gap-3">
                        <div
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[14px] font-bold text-[#4338CA]"
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0F172A]">{displayName}</span>
                            <span
                              dir="ltr"
                              className="inline-block rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-bold text-[#475569] tabular-nums"
                            >
                              {staff.employeeCode}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[12px] text-[#64748B]">
                            <span dir="ltr" className="inline-block font-mono">
                              {staff.email}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-start font-semibold text-[#334155]">
                      {deptName}
                    </td>
                    <td className="px-4 py-3.5 text-start">
                      <span
                        className={`inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${STAFF_STATUS_BADGE_STYLES[staff.employmentStatus]}`}
                      >
                        {t(`admin:staff.statuses.${staff.employmentStatus}`)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <div className="inline-flex items-center gap-2">
                        {canManageAccess &&
                          !staff.isSystemProtected &&
                          staff.employmentStatus !== 'TERMINATED' && (
                          <button
                            type="button"
                            onClick={() => setQuickAccessStaffId(staff.id)}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 text-[12.5px] font-bold text-[#4338CA] hover:bg-[#E0E7FF]"
                          >
                            <AppIcon name="key" size="xs" />
                            <span>{t('admin:staff.actions.quickPermissions')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(`/staff/${staff.id}`)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <span>{t('admin:staff.viewProfile')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="rounded-[16px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center">
          <AppIcon name="users" size="xl" className="mx-auto text-[#94A3B8]" />
          <p className="mt-3 text-[14.5px] font-bold text-[#0F172A]">
            {deptFilter !== 'ALL'
              ? t('admin:staff.emptyDepartment')
              : t('admin:staff.emptySearch')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#0F172A]"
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
