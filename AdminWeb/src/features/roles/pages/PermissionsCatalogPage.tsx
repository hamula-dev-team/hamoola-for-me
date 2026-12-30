import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  notifyTerminalAdminUnauthorized,
  useActiveWorkScope,
} from '../../../shared/auth/sessionManager.ts';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import {
  type StaffDepartmentCatalogDto,
  type StaffPermissionCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  updatePermissionApi,
} from '../../staff/index.ts';

const CORE_GOVERNANCE_PERMS = new Set<PermissionCode>([
  'staff.view',
  'staff.manage',
  'rbac.view',
  'rbac.manage',
]);

/**
 * Dedicated Operational Permissions Control Screen (/permissions).
 * Renders a 5-column RTL-safe table with Active/Inactive toggling and edit modal.
 */
export function PermissionsCatalogPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const { accessToken, currentStaff, hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff?.roles.includes('SUPER_ADMIN') ?? false;
  const canManage = isSuperAdmin && hasPermission('rbac.manage');

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const [editingPerm, setEditingPerm] = useState<StaffPermissionCatalogDto | null>(null);
  useActiveWorkScope(Boolean(editingPerm), 'permissions-edit-modal');
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editDeptCode, setEditDeptCode] = useState<DepartmentCode>('VERIFICATION');
  const [editError, setEditError] = useState<string | null>(null);

  useEscapeLayer({
    active: Boolean(editingPerm),
    canDismiss: busyCode === null,
    onDismiss: () => setEditingPerm(null),
  });

  const refreshControllerRef = useRef<AbortController | null>(null);

  const fetchCatalogs = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return null;
      const [deptsRes, permsRes] = await Promise.all([
        fetchDepartmentsCatalogApi(accessToken, i18n.language, signal),
        fetchPermissionsCatalogApi(accessToken, i18n.language, signal),
      ]);
      return { deptsRes, permsRes };
    },
    [accessToken, i18n.language],
  );

  const applyCatalogs = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchCatalogs>>) => {
      if (!bundle) return;
      const { deptsRes, permsRes } = bundle;
      if (deptsRes.status === 401 || permsRes.status === 401) {
        notifyTerminalAdminUnauthorized();
        return;
      }

      if (!deptsRes.ok || !permsRes.ok) {
        setLoadError(
          !deptsRes.ok
            ? resolveApiErrorMessage(deptsRes, (k) => t(k))
            : resolveApiErrorMessage(permsRes, (k) => t(k)),
        );
        setIsLoading(false);
        return;
      }

      setDepartments(deptsRes.data ?? []);
      setPermissions(permsRes.data?.permissions ?? []);
      setLoadError(null);
      setIsLoading(false);
    },
    [t],
  );

  const loadCatalogs = useCallback(async () => {
    if (!accessToken) return;
    refreshControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchCatalogs(controller.signal);
    if (!controller.signal.aborted) {
      applyCatalogs(bundle);
    }
  }, [accessToken, applyCatalogs, fetchCatalogs]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCatalogs(controller.signal).then((bundle) => {
      if (!controller.signal.aborted) {
        applyCatalogs(bundle);
      }
    });
    return () => {
      controller.abort();
      refreshControllerRef.current?.abort();
    };
  }, [applyCatalogs, fetchCatalogs]);

  const deptNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of departments) {
      map[d.code] = isAr ? d.nameAr : d.nameEn;
    }
    return map;
  }, [departments, isAr]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return permissions.filter((p) => {
      if (deptFilter !== 'ALL' && p.departmentCode !== deptFilter) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (deptNameMap[p.departmentCode] ?? '').toLowerCase().includes(q)
      );
    });
  }, [deptFilter, deptNameMap, permissions, searchQuery]);

  const handleToggleActive = async (perm: StaffPermissionCatalogDto) => {
    if (!accessToken || !canManage || busyCode) return;
    if (CORE_GOVERNANCE_PERMS.has(perm.code) && perm.isActive) return;

    setBusyCode(perm.code);

    const res = await updatePermissionApi(accessToken, i18n.language, perm.code, {
      nameAr: perm.nameAr,
      nameEn: perm.nameEn,
      departmentCode: perm.departmentCode,
      isActive: !perm.isActive,
      rowVersion: perm.rowVersion ?? undefined,
    });

    setBusyCode(null);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
      showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
      if (res.status === 409) {
        void loadCatalogs();
      }
      return;
    }

    const updated = res.data;
    setPermissions((prev) =>
      prev.map((item) => (item.code === updated.code ? updated : item)),
    );
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !editingPerm || !canManage || busyCode) return;
    if (!editNameAr.trim() || !editNameEn.trim()) {
      setEditError(t('admin:departments.validationRequired'));
      return;
    }

    setEditError(null);
    setBusyCode(editingPerm.code);

    const res = await updatePermissionApi(accessToken, i18n.language, editingPerm.code, {
      nameAr: editNameAr.trim(),
      nameEn: editNameEn.trim(),
      departmentCode: editDeptCode,
      isActive: editingPerm.isActive,
      rowVersion: editingPerm.rowVersion ?? undefined,
    });

    setBusyCode(null);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
      if (res.status === 409) {
        showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
        setEditingPerm(null);
        void loadCatalogs();
        return;
      }
      setEditError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    const updated = res.data;
    setPermissions((prev) =>
      prev.map((item) => (item.code === updated.code ? updated : item)),
    );
    setEditingPerm(null);
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:nav.groups.internalTeam')}
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold text-[#14213D] sm:text-[24px] dark:text-[#F1F5F9]">
              {t('admin:nav.permissions')}
            </h1>
            <span
              dir="ltr"
              className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA] dark:bg-[#312E81]/50 dark:text-[#A5B4FC]"
            >
              {permissions.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadCatalogs()}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('admin:staff.refreshBtn')}</span>
        </button>
      </header>

      <section className="space-y-3">
        <div
          role="tablist"
          aria-label={t('admin:staff.detail.meta.department')}
          className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={deptFilter === 'ALL'}
            onClick={() => setDeptFilter('ALL')}
            className={`inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3 text-[13px] font-semibold transition-colors ${
              deptFilter === 'ALL'
                ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
            }`}
          >
            <span>{t('admin:staff.showAllDepartments')}</span>
            <span
              dir="ltr"
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                deptFilter === 'ALL'
                  ? 'bg-[#0054A6] text-[#FFFFFF]'
                  : 'bg-[#EAEEF4] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]'
              }`}
            >
              {permissions.length}
            </span>
          </button>

          {departments.map((d) => {
            const isSelected = deptFilter === d.code;
            const deptCount = permissions.filter((p) => p.departmentCode === d.code).length;
            return (
              <button
                key={d.code}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setDeptFilter(d.code)}
                className={`inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3 text-[13px] font-semibold transition-colors ${
                  isSelected
                    ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
                }`}
              >
                <span>{isAr ? d.nameAr : d.nameEn}</span>
                <span
                  dir="ltr"
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    isSelected
                      ? 'bg-[#0054A6] text-[#FFFFFF]'
                      : 'bg-[#EAEEF4] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]'
                  }`}
                >
                  {deptCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin:permissionsCatalog.searchPlaceholder')}
              className="h-[38px] w-full rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] ps-9 pe-3 text-[13px] text-[#14213D] placeholder:text-[#94A3B8] focus:border-[#0054A6] focus:bg-[#FFFFFF] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#80ACE0] dark:focus:bg-[#0F172A]"
            />
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('admin:roles.loading')}
        </div>
      ) : loadError ? (
        <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13.5px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {loadError}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[13px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('admin:profiles.common.emptyList')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <table className="w-full min-w-[760px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#F8FAFC] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
                <th className="px-4 py-3 text-start text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('admin:permissionsCatalog.table.permissionName')}
                </th>
                <th className="px-4 py-3 text-start text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('admin:permissionsCatalog.table.department')}
                </th>
                <th className="px-4 py-3 text-start text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('admin:permissionsCatalog.table.code')}
                </th>
                <th className="px-4 py-3 text-start text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('admin:permissionsCatalog.table.status')}
                </th>
                <th className="px-4 py-3 text-start text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                  {t('admin:permissionsCatalog.table.action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {filtered.map((perm) => {
                const isLockedCore = CORE_GOVERNANCE_PERMS.has(perm.code);
                const isBusy = busyCode === perm.code;

                return (
                  <tr
                    key={perm.code}
                    className="divide-x divide-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60"
                  >
                    <td className="px-4 py-3 font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                      {isAr ? perm.nameAr : perm.nameEn}
                    </td>
                    <td className="px-4 py-3 text-[#475569] dark:text-[#CBD5E1]">
                      {deptNameMap[perm.departmentCode] ?? perm.departmentCode}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        dir="ltr"
                        className="inline-block rounded-[4px] bg-[#F1F5F9] px-2 py-0.5 font-mono text-[12px] font-semibold text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]"
                      >
                        {perm.code}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={perm.isActive}
                          aria-label={isAr ? perm.nameAr : perm.nameEn}
                          disabled={!canManage || isLockedCore || isBusy}
                          onClick={() => void handleToggleActive(perm)}
                          className={[
                            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-55',
                            perm.isActive ? 'bg-[#14B8A6]' : 'bg-[#CBD5E1] dark:bg-[#334155]',
                          ].join(' ')}
                        >
                          <span
                            aria-hidden="true"
                            className={[
                              'inline-block h-5 w-5 rounded-full bg-[#FFFFFF] transition-transform',
                              perm.isActive
                                ? isAr
                                  ? '-translate-x-5'
                                  : 'translate-x-5'
                                : 'translate-x-0',
                            ].join(' ')}
                          />
                        </button>
                        <span
                          className={`text-[12px] font-bold ${
                            perm.isActive
                              ? 'text-[#15803D] dark:text-emerald-300'
                              : 'text-[#DC2626] dark:text-rose-300'
                          }`}
                        >
                          {perm.isActive
                            ? t('admin:permissionsCatalog.activeState')
                            : t('admin:permissionsCatalog.inactiveState')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPerm(perm);
                            setEditNameAr(perm.nameAr);
                            setEditNameEn(perm.nameEn);
                            setEditDeptCode(perm.departmentCode);
                            setEditError(null);
                          }}
                          className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                        >
                          {t('admin:permissionsCatalog.editBtn')}
                        </button>
                      ) : (
                        <span className="text-[#94A3B8] dark:text-[#64748B]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editingPerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleSaveEdit}
            noValidate
            className="w-full max-w-[460px] space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <h2 className="text-[16.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:permissionsCatalog.editModalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPerm(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>

            {editError && (
              <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {editError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:permissionsCatalog.nameAr')}
              </label>
              <input
                type="text"
                value={editNameAr}
                onFocus={() => setEditError(null)}
                onChange={(e) => {
                  setEditNameAr(e.target.value);
                  setEditError(null);
                }}
                className="admin-input min-h-[42px] px-3 text-[13.5px]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:permissionsCatalog.nameEn')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={editNameEn}
                onFocus={() => setEditError(null)}
                onChange={(e) => {
                  setEditNameEn(e.target.value);
                  setEditError(null);
                }}
                className="admin-input min-h-[42px] px-3 text-[13.5px]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:staff.detail.meta.department')}
              </label>
              <select
                value={editDeptCode}
                disabled={editingPerm.departmentCode === 'EXECUTIVE'}
                onChange={(e) => setEditDeptCode(e.target.value as DepartmentCode)}
                className="admin-input min-h-[42px] px-3 text-[13.5px] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {departments
                  .filter((d) =>
                    editingPerm.departmentCode === 'EXECUTIVE'
                      ? d.code === 'EXECUTIVE'
                      : d.code !== 'EXECUTIVE',
                  )
                  .map((d) => (
                    <option key={d.code} value={d.code}>
                      {isAr ? d.nameAr : d.nameEn}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
              <button
                type="button"
                onClick={() => setEditingPerm(null)}
                className="min-h-[42px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
              >
                {t('admin:staff.actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyCode !== null}
                className="min-h-[42px] cursor-pointer rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-60"
              >
                {t('admin:staff.switchboard.saveBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
