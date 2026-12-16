import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { DepartmentCode, EmploymentStatus } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffDepartmentCatalogDto,
  type StaffDirectoryItemDto,
  type StaffPermissionCatalogDto,
  type StaffPermissionDependencyDto,
  type StaffRoleCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
  fetchStaffDirectoryApi,
} from '../api/staffApi.ts';
import { AddStaffDrawer } from '../components/AddStaffDrawer.tsx';
import { DepartmentAccessPreview } from '../components/DepartmentAccessPreview.tsx';
import {
  STAFF_STATUS_BADGE_STYLES,
  resolveApiErrorMessage,
  summarizeDepartmentRoleAccess,
} from '../domain/staffAccess.ts';

type StatusFilter = 'ALL' | EmploymentStatus;

const STATUS_FILTER_OPTIONS: readonly StatusFilter[] = [
  'ALL',
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'TERMINATED',
];

export function DepartmentsStaffPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const { accessToken, hasPermission, signOut } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManage = hasPermission('administration.staff.manage');
  const canViewRolesMatrix = hasPermission('administration.roles.manage');

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [dependencies, setDependencies] = useState<StaffPermissionDependencyDto[]>([]);
  const [staffList, setStaffList] = useState<StaffDirectoryItemDto[]>([]);

  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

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
        signOut();
        return;
      }

      if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
      if (rolesRes.ok && rolesRes.data) setRoles(rolesRes.data);
      if (permsRes.ok && permsRes.data) {
        setPermissions(permsRes.data.permissions);
        setDependencies(permsRes.data.dependencies);
      }

      if (staffRes.ok && staffRes.data) {
        setStaffList(staffRes.data);
        setLoadError(null);
      } else {
        setLoadError(resolveApiErrorMessage(staffRes, (k) => t(k)));
      }

      setIsLoading(false);
    },
    [signOut, t],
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

  const selectedDeptObj = useMemo(
    () => (deptFilter === 'ALL' ? null : departments.find((d) => d.code === deptFilter) ?? null),
    [departments, deptFilter],
  );

  const selectedDeptSummary = useMemo(
    () =>
      selectedDeptObj
        ? summarizeDepartmentRoleAccess({
            departmentCode: selectedDeptObj.code,
            departments,
            roles,
            permissions,
            dependencies,
            directPermissionCodes: [],
          })
        : null,
    [dependencies, departments, permissions, roles, selectedDeptObj],
  );

  const resetFilters = () => {
    setDeptFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('admin:staff.breadcrumb')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold leading-snug text-[#0F172A] sm:text-[26px]">
              {t('admin:staff.title')}
            </h1>
            <span
              dir={isAr ? 'rtl' : 'ltr'}
              className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[12px] font-bold tabular-nums text-[#4338CA]"
            >
              {t('admin:staff.registeredCount', { count: staffList.length })}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            {t('admin:staff.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <AppIcon name="rotateCcw" size="sm" />
              <span>{t('admin:staff.showAllDepartments')}</span>
            </button>
          )}

          {canViewRolesMatrix && (
            <button
              type="button"
              onClick={() => navigate('/roles')}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
            >
              <AppIcon name="shield" size="sm" />
              <span>{t('admin:staff.actions.openRolesGuide')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadDirectoryAndCatalogs()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.refreshBtn')}</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-4 py-2 text-[13.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#3730A3]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('admin:staff.actions.addStaff')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Live 6 Approved Departments Grid with Automatic Role & Capability Inspector */}
      {departments.length > 0 && (
        <section aria-label={t('admin:staff.allDepartments')} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => {
              const isSelected = deptFilter === dept.code;
              const deptSummary = summarizeDepartmentRoleAccess({
                departmentCode: dept.code,
                departments,
                roles,
                permissions,
                dependencies,
                directPermissionCodes: [],
              });

              return (
                <button
                  key={dept.code}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setDeptFilter((prev) => (prev === dept.code ? 'ALL' : dept.code))
                  }
                  className={[
                    'flex min-h-[82px] cursor-pointer flex-col justify-between gap-2 rounded-[16px] border px-4 py-3.5 text-start transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                    isSelected
                      ? 'border-[#4338CA] bg-[#EEF2FF] text-[#4338CA]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:border-[#CBD5E1]',
                  ].join(' ')}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <AppIcon name="building" size="sm" className="shrink-0" />
                      <span className="truncate text-[14.5px] font-bold">
                        {isAr ? dept.nameAr : dept.nameEn}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className={[
                        'shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[12px] font-bold tabular-nums',
                        dept.activeStaffCount > 0
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#F1F5F9] text-[#64748B]',
                      ].join(' ')}
                    >
                      {dept.staffCount}
                    </span>
                  </div>

                  <div className="flex w-full items-center justify-between gap-2 text-[12px]">
                    <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-[#475569]">
                      <AppIcon name="shield" size="xs" className="shrink-0 text-[#4338CA]" />
                      <span className="truncate">
                        {isAr ? dept.defaultRoleNameAr : dept.defaultRoleNameEn}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#334155]">
                      <span dir="ltr" className="tabular-nums">
                        {deptSummary.includedPermissions.length}
                      </span>{' '}
                      {t('admin:staff.deptCardPermsUnit')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inline Selected Department Capabilities Inspector */}
          {selectedDeptObj && selectedDeptSummary && (
            <div className="space-y-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-bold text-[#0F172A]">
                    {t('admin:staff.deptInspectorTitle', {
                      department: isAr ? selectedDeptObj.nameAr : selectedDeptObj.nameEn,
                    })}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    {isAr
                      ? selectedDeptObj.descriptionAr ?? t('admin:staff.deptInspectorFallbackHint')
                      : selectedDeptObj.descriptionEn ?? t('admin:staff.deptInspectorFallbackHint')}
                  </p>
                </div>

                {selectedDeptSummary.availableExtraPermissions.length > 0 && (
                  <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[11.5px] font-bold text-[#334155]">
                    {t('admin:staff.deptExtraAvailableBadge', {
                      count: selectedDeptSummary.availableExtraPermissions.length,
                    })}
                  </span>
                )}
              </div>

              <DepartmentAccessPreview
                key={selectedDeptObj.code}
                departmentCode={selectedDeptObj.code}
                departments={departments}
                roleName={
                  isAr ? selectedDeptObj.defaultRoleNameAr : selectedDeptObj.defaultRoleNameEn
                }
                includedPermissions={selectedDeptSummary.includedPermissions}
                defaultExpanded
              />

              {selectedDeptSummary.availableExtraPermissions.length > 0 && (
                <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="mb-2 text-[12px] font-bold text-[#334155]">
                    {t('admin:staff.deptExtraPermissionsAvailableTitle')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDeptSummary.availableExtraPermissions.map((perm) => (
                      <span
                        key={perm.code}
                        className="rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 text-[12px] font-semibold text-[#0F172A]"
                      >
                        {isAr ? perm.nameAr : perm.nameEn}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Search & Real Status Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-3">
        <div className="relative min-w-[240px] flex-1">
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
            className="admin-input min-h-[44px] ps-10 pe-3.5 text-[13.5px] font-medium"
          />
        </div>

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
                  'min-h-[44px] cursor-pointer rounded-[10px] border px-3.5 py-2 text-[12.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                  isSelected
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]',
                ].join(' ')}
              >
                {t(`admin:staff.statuses.${status}`)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Loading / Error / Real Staff Directory Cards */}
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
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[#B91C1C] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('admin:staff.retryBtn')}
          </button>
        </div>
      ) : filteredStaff.length > 0 ? (
        <section className="space-y-3">
          {filteredStaff.map((staff) => {
            const displayName = isAr ? staff.fullNameAr : staff.fullNameEn;
            const deptName = isAr ? staff.departmentNameAr : staff.departmentNameEn;
            const initial = displayName.trim().slice(0, 1);

            return (
              <article
                key={staff.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4 transition-colors hover:border-[#CBD5E1]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[15px] font-bold text-[#4338CA]"
                  >
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-[15.5px] font-bold text-[#0F172A]">
                      {displayName}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#64748B]">
                      <span>{deptName}</span>
                      <span aria-hidden="true">•</span>
                      <span dir="ltr" className="font-mono">
                        {staff.email}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    dir="ltr"
                    className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-[12px] font-bold tabular-nums text-[#0F172A]"
                  >
                    {staff.employeeCode}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[12px] font-bold ${STAFF_STATUS_BADGE_STYLES[staff.employmentStatus]}`}
                  >
                    {t(`admin:staff.statuses.${staff.employmentStatus}`)}
                  </span>
                  {staff.isSystemProtected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-[12px] font-bold text-[#92400E]">
                      <AppIcon name="lock" size="xs" />
                      <span>{t('admin:staff.protectedBadge')}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/staff/${staff.id}`)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[12.5px] font-bold text-[#4338CA] transition-colors hover:bg-[#EEF2FF]"
                  >
                    <span>{t('admin:staff.viewProfile')}</span>
                    <AppIcon name="arrowLeft" size="xs" flipInRtl />
                  </button>
                </div>
              </article>
            );
          })}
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
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <span>{t('admin:staff.showAllDepartments')}</span>
            </button>
          )}
        </div>
      )}

      {accessToken && isDrawerOpen && (
        <AddStaffDrawer
          isOpen={isDrawerOpen}
          accessToken={accessToken}
          departments={departments}
          roles={roles}
          permissions={permissions}
          dependencies={dependencies}
          initialDepartmentCode={deptFilter !== 'ALL' ? deptFilter : undefined}
          onClose={() => setIsDrawerOpen(false)}
          onUnauthorized={signOut}
          onCreated={(created) => {
            setIsDrawerOpen(false);
            navigate(`/staff/${created.id}`);
          }}
        />
      )}
    </div>
  );
}
