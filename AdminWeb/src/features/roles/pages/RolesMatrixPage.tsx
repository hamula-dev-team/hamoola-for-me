import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffDepartmentCatalogDto,
  type StaffPermissionCatalogDto,
  type StaffPermissionDependencyDto,
  type StaffRoleCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
} from '../../staff/api/staffApi.ts';
import {
  buildPermissionNameMap,
  resolveApiErrorMessage,
  summarizeDepartmentRoleAccess,
} from '../../staff/domain/staffAccess.ts';

/**
 * Compact collapsible Roles, Department Defaults & Permissions Guide (/roles).
 * Uses staged disclosure: every department card, matrix, and dependency list
 * starts collapsed as a scannable compact header and expands cleanly on click.
 */
export function RolesMatrixPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const { accessToken, hasPermission, signOut } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canViewStaff = hasPermission('administration.staff.view');

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [dependencies, setDependencies] = useState<StaffPermissionDependencyDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [expandedDeptCodes, setExpandedDeptCodes] = useState<Record<string, boolean>>({});
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);
  const [isDepsOpen, setIsDepsOpen] = useState(false);

  const fetchCatalogs = useCallback(async () => {
    if (!accessToken) return null;
    const [deptsRes, rolesRes, permsRes] = await Promise.all([
      fetchDepartmentsCatalogApi(accessToken, i18n.language),
      fetchRolesCatalogApi(accessToken, i18n.language),
      fetchPermissionsCatalogApi(accessToken, i18n.language),
    ]);
    return { deptsRes, rolesRes, permsRes };
  }, [accessToken, i18n.language]);

  const applyResults = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchCatalogs>>) => {
      if (!bundle) return;
      const { deptsRes, rolesRes, permsRes } = bundle;

      if (deptsRes.status === 401 || rolesRes.status === 401 || permsRes.status === 401) {
        signOut();
        return;
      }

      if (!deptsRes.ok || !rolesRes.ok || !permsRes.ok) {
        const message = !deptsRes.ok
          ? resolveApiErrorMessage(deptsRes, (k) => t(k))
          : !rolesRes.ok
            ? resolveApiErrorMessage(rolesRes, (k) => t(k))
            : resolveApiErrorMessage(permsRes, (k) => t(k));
        setLoadError(message);
        setIsLoading(false);
        return;
      }

      setDepartments(deptsRes.data ?? []);
      setRoles(rolesRes.data ?? []);
      setPermissions(permsRes.data?.permissions ?? []);
      setDependencies(permsRes.data?.dependencies ?? []);
      setLoadError(null);
      setIsLoading(false);
    },
    [signOut, t],
  );

  const reload = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchCatalogs();
    applyResults(bundle);
  }, [applyResults, fetchCatalogs]);

  useEffect(() => {
    let active = true;
    void fetchCatalogs().then((bundle) => {
      if (active) {
        applyResults(bundle);
      }
    });
    return () => {
      active = false;
    };
  }, [applyResults, fetchCatalogs]);

  const permissionNameMap = useMemo(
    () => buildPermissionNameMap(permissions, isAr),
    [isAr, permissions],
  );

  const departmentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const dept of departments) {
      map[dept.code] = isAr ? dept.nameAr : dept.nameEn;
    }
    return map;
  }, [departments, isAr]);

  const activeRoles = useMemo(() => roles.filter((r) => r.isActive), [roles]);

  const toggleDeptCard = (code: string) => {
    setExpandedDeptCodes((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      {/* Compact Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('admin:roles.breadcrumb')}
          </p>
          <h1 className="mt-1 text-[22px] font-bold text-[#0F172A] sm:text-[24px]">
            {t('admin:roles.title')}
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            {t('admin:roles.subtitle', {
              departmentsCount: departments.length,
              rolesCount: activeRoles.length,
              permissionsCount: permissions.length,
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canViewStaff && (
            <button
              type="button"
              onClick={() => navigate('/staff')}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <AppIcon name="arrowLeft" size="sm" flipInRtl />
              <span>{t('admin:roles.backToStaffBtn')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.refreshBtn')}</span>
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B]">
          {t('admin:roles.loading')}
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#FECACA] bg-[#FEF2F2] p-5">
          <div className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#B91C1C]">
            <AppIcon name="shieldWarning" size="sm" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[#B91C1C] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('admin:staff.retryBtn')}
          </button>
        </div>
      ) : (
        <>
          {/* Section 1: 6 Compact Collapsible Department Role Cards */}
          <section className="space-y-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                {t('admin:roles.departmentsGuideTitle')}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                {t('admin:roles.departmentsGuideSubtitle')}
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
              {departments.map((dept) => {
                const isOpen = Boolean(expandedDeptCodes[dept.code]);
                const summary = summarizeDepartmentRoleAccess({
                  departmentCode: dept.code,
                  departments,
                  roles: activeRoles,
                  permissions,
                  dependencies,
                  directPermissionCodes: [],
                });

                return (
                  <article
                    key={dept.code}
                    className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#CBD5E1]"
                  >
                    {/* Compact Always-Visible Header Button */}
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleDeptCard(dept.code)}
                      className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <AppIcon name="building" size="sm" className="shrink-0 text-[#4338CA]" />
                          <span className="text-[14.5px] font-bold text-[#0F172A]">
                            {isAr ? dept.nameAr : dept.nameEn}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-bold text-[#4338CA]">
                            <AppIcon name="shield" size="xs" />
                            <span>{isAr ? dept.defaultRoleNameAr : dept.defaultRoleNameEn}</span>
                          </span>
                          <span className="font-semibold text-[#64748B]">
                            {t('admin:roles.cardPermSummary', {
                              autoCount: summary.includedPermissions.length,
                              extraCount: summary.availableExtraPermissions.length,
                            })}
                          </span>
                        </div>
                      </div>

                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                        <AppIcon
                          name="chevronDown"
                          size="sm"
                          className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </span>
                    </button>

                    {/* Expandable Details Body */}
                    {isOpen && (
                      <div className="space-y-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
                        <div>
                          <p className="mb-1.5 text-[12px] font-bold text-[#334155]">
                            {t('admin:roles.includedAutomaticLabel', {
                              count: summary.includedPermissions.length,
                            })}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {summary.includedPermissions.map((perm) => (
                              <span
                                key={perm.code}
                                className="inline-flex items-center gap-1 rounded-full border border-[#C7D2FE] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-semibold text-[#0F172A]"
                              >
                                <AppIcon name="checkCircle" size="xs" className="text-[#16A34A]" />
                                <span>{isAr ? perm.nameAr : perm.nameEn}</span>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="border-t border-[#E2E8F0] pt-2.5 text-[12px]">
                          {summary.departmentPermissions.length === 0 ? (
                            <p className="font-semibold text-[#64748B]">
                              {t('admin:staff.createDrawer.noDirectPermissionsForDept')}
                            </p>
                          ) : summary.availableExtraPermissions.length > 0 ? (
                            <div>
                              <p className="mb-1.5 font-bold text-[#475569]">
                                {t('admin:roles.optionalExtrasInDeptLabel')}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {summary.availableExtraPermissions.map((perm) => (
                                  <span
                                    key={perm.code}
                                    className="rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0F172A]"
                                  >
                                    {isAr ? perm.nameAr : perm.nameEn}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="font-semibold text-[#15803D]">
                              {t('admin:staff.createDrawer.allDeptPermsAlreadyIncluded')}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Section 2: Collapsible Role x Permission Matrix Card */}
          <section className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF]">
            <button
              type="button"
              aria-expanded={isMatrixOpen}
              onClick={() => setIsMatrixOpen((prev) => !prev)}
              className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    {t('admin:roles.matrixTitle')}
                  </h2>
                  <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
                    {t('admin:roles.matrixSummary', {
                      rolesCount: activeRoles.length,
                      permissionsCount: permissions.length,
                    })}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                  {t('admin:roles.matrixSubtitle')}
                </p>
              </div>

              <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#475569]">
                <span>{isMatrixOpen ? t('admin:roles.collapseBtn') : t('admin:roles.expandBtn')}</span>
                <AppIcon
                  name="chevronDown"
                  size="sm"
                  className={`transition-transform duration-150 ${isMatrixOpen ? 'rotate-180' : ''}`}
                />
              </span>
            </button>

            {isMatrixOpen && (
              <div className="overflow-x-auto border-t border-[#E2E8F0] p-5">
                <table className="w-full min-w-[820px] border-collapse text-start text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                      <th className="py-3 pe-4 text-start font-bold">
                        {t('admin:roles.permissionCol')}
                      </th>
                      {activeRoles.map((r) => (
                        <th key={r.code} className="px-2 py-3 text-center font-bold text-[#0F172A]">
                          <div className="mx-auto max-w-[110px] leading-snug">
                            {isAr ? r.nameAr : r.nameEn}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {permissions.map((perm) => (
                      <tr key={perm.code} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 pe-4">
                          <div className="font-bold text-[#0F172A]">
                            {isAr ? perm.nameAr : perm.nameEn}
                          </div>
                          <div className="mt-0.5 text-[11.5px] font-semibold text-[#64748B]">
                            {departmentNameMap[perm.departmentCode] ?? perm.departmentCode}
                          </div>
                        </td>
                        {activeRoles.map((role) => {
                          const has = role.permissionCodes.includes(perm.code);
                          return (
                            <td key={role.code} className="px-2 py-3 text-center">
                              {has ? (
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                                  <AppIcon name="checkCircle" size="sm" />
                                </span>
                              ) : (
                                <span className="text-[#CBD5E1]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section 3: Collapsible Permission Dependencies Card */}
          <section className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF]">
            <button
              type="button"
              aria-expanded={isDepsOpen}
              onClick={() => setIsDepsOpen((prev) => !prev)}
              className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    {t('admin:roles.depsTitle')}
                  </h2>
                  <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11.5px] font-bold text-[#334155]">
                    {t('admin:roles.depsSummary', { count: dependencies.length })}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                  {t('admin:roles.depsSubtitle')}
                </p>
              </div>

              <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#475569]">
                <span>{isDepsOpen ? t('admin:roles.collapseBtn') : t('admin:roles.expandBtn')}</span>
                <AppIcon
                  name="chevronDown"
                  size="sm"
                  className={`transition-transform duration-150 ${isDepsOpen ? 'rotate-180' : ''}`}
                />
              </span>
            </button>

            {isDepsOpen && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-[#E2E8F0] p-5 md:grid-cols-2">
                {dependencies.map((dep) => {
                  const sourceName =
                    permissionNameMap[dep.permissionCode] ?? dep.permissionCode;
                  const requiredName =
                    permissionNameMap[dep.requiredPermissionCode] ?? dep.requiredPermissionCode;

                  return (
                    <div
                      key={`${dep.permissionCode}-${dep.requiredPermissionCode}`}
                      className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12.5px]"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0F172A]">
                        <span>{sourceName}</span>
                        <AppIcon name="arrowLeft" size="xs" flipInRtl className="text-[#4338CA]" />
                        <span className="text-[#4338CA]">{requiredName}</span>
                      </div>
                      <p className="mt-1 text-[12px] text-[#64748B]">
                        {isAr ? dep.rationaleAr : dep.rationaleEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
