import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  notifyTerminalAdminUnauthorized,
  useActiveWorkScope,
} from '../../../shared/auth/sessionManager.ts';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeKey } from '../../../shared/hooks/useEscapeKey.ts';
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
 * Shows ONLY human-readable names (zero raw programming codes, zero DB create button).
 * Supports immediate Active/Inactive toggling and editing display name or department.
 */
export function PermissionsCatalogPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const { accessToken, hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManage = hasPermission('rbac.manage');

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

  useEscapeKey(Boolean(editingPerm) && busyCode === null, () => setEditingPerm(null));

  const fetchCatalogs = useCallback(async () => {
    if (!accessToken) return null;
    const [deptsRes, permsRes] = await Promise.all([
      fetchDepartmentsCatalogApi(accessToken, i18n.language),
      fetchPermissionsCatalogApi(accessToken, i18n.language),
    ]);
    return { deptsRes, permsRes };
  }, [accessToken, i18n.language]);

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
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchCatalogs();
    applyCatalogs(bundle);
  }, [accessToken, applyCatalogs, fetchCatalogs]);

  useEffect(() => {
    let active = true;
    void fetchCatalogs().then((bundle) => {
      if (active) applyCatalogs(bundle);
    });
    return () => {
      active = false;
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
    });

    setBusyCode(null);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
      showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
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
    });

    setBusyCode(null);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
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
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('admin:nav.groups.internalTeam')}
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold text-[#0F172A] sm:text-[24px]">
              {t('admin:nav.permissions')}
            </h1>
            <span
              dir="ltr"
              className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA]"
            >
              {permissions.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadCatalogs()}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('admin:staff.refreshBtn')}</span>
        </button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-3">
        <div className="relative min-w-[220px] flex-1">
          <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[#64748B]">
            <AppIcon name="search" size="sm" />
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin:permissionsCatalog.searchPlaceholder')}
            className="admin-input min-h-[42px] ps-10 pe-3.5 text-[13px] font-medium"
          />
        </div>

        <select
          aria-label={t('admin:staff.detail.meta.department')}
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as 'ALL' | DepartmentCode)}
          className="admin-input min-h-[42px] w-auto min-w-[190px] px-3 text-[13px] font-semibold"
        >
          <option value="ALL">{t('admin:staff.showAllDepartments')}</option>
          {departments.map((d) => (
            <option key={d.code} value={d.code}>
              {isAr ? d.nameAr : d.nameEn}
            </option>
          ))}
        </select>
      </section>

      {isLoading ? (
        <div className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B]">
          {t('admin:roles.loading')}
        </div>
      ) : loadError ? (
        <div className="rounded-[16px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13.5px] font-bold text-[#B91C1C]">
          {loadError}
        </div>
      ) : (
        <section className="overflow-x-auto rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF]">
          <table className="w-full min-w-[680px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                <th className="px-5 py-3 text-start">{t('admin:staff.detail.table.permission')}</th>
                <th className="px-4 py-3 text-start">{t('admin:staff.detail.meta.department')}</th>
                <th className="px-4 py-3 text-start">{t('admin:myProfile.fields.status')}</th>
                <th className="px-5 py-3 text-end">{t('admin:queue.actionCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((perm) => {
                const isLockedCore = CORE_GOVERNANCE_PERMS.has(perm.code);
                const isBusy = busyCode === perm.code;

                return (
                  <tr key={perm.code} className="transition-colors hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5 text-start font-bold text-[#0F172A]">
                      {isAr ? perm.nameAr : perm.nameEn}
                    </td>
                    <td className="px-4 py-3.5 text-start text-[13px] font-semibold text-[#475569]">
                      {deptNameMap[perm.departmentCode] ?? '—'}
                    </td>
                    <td className="px-4 py-3.5 text-start">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={perm.isActive}
                          aria-label={isAr ? perm.nameAr : perm.nameEn}
                          disabled={!canManage || isLockedCore || isBusy}
                          onClick={() => void handleToggleActive(perm)}
                          className={[
                            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-55',
                            perm.isActive ? 'bg-[#4338CA]' : 'bg-[#CBD5E1]',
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
                            perm.isActive ? 'text-[#15803D]' : 'text-[#DC2626]'
                          }`}
                        >
                          {perm.isActive
                            ? t('admin:permissionsCatalog.activeState')
                            : t('admin:permissionsCatalog.inactiveState')}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPerm(perm);
                            setEditNameAr(perm.nameAr);
                            setEditNameEn(perm.nameEn);
                            setEditDeptCode(perm.departmentCode);
                            setEditError(null);
                          }}
                          className="min-h-[36px] cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12.5px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          {t('admin:permissionsCatalog.editBtn')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[13px] font-medium text-[#64748B]">
                    {t('admin:profiles.common.emptyList')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {editingPerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleSaveEdit}
            noValidate
            className="w-full max-w-[460px] space-y-4 rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h2 className="text-[16.5px] font-bold text-[#0F172A]">
                {t('admin:permissionsCatalog.editModalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPerm(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>

            {editError && (
              <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-bold text-[#B91C1C]">
                {editError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-[12.5px] font-bold text-[#0F172A]">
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
              <label className="mb-1 block text-[12.5px] font-bold text-[#0F172A]">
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
              <label className="mb-1 block text-[12.5px] font-bold text-[#0F172A]">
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

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-3">
              <button
                type="button"
                onClick={() => setEditingPerm(null)}
                className="min-h-[42px] cursor-pointer rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569]"
              >
                {t('admin:staff.actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyCode !== null}
                className="min-h-[42px] cursor-pointer rounded-[12px] bg-[#4338CA] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#3730A3] disabled:opacity-60"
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
