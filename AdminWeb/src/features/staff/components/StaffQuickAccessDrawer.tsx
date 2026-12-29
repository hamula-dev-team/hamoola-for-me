import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  type StaffDepartmentCatalogDto,
  type StaffDetailDto,
  type StaffPermissionCatalogDto,
  type StaffRoleCatalogDto,
  fetchStaffDetailApi,
  updateAdminStaffAccessApi,
} from '../api/staffApi.ts';
import { resolveApiErrorMessage } from '../domain/staffAccess.ts';
import { PermissionSwitchboard } from './PermissionSwitchboard.tsx';

interface StaffQuickAccessDrawerProps {
  staffId: string | null;
  accessToken: string;
  departments: readonly StaffDepartmentCatalogDto[];
  roles: readonly StaffRoleCatalogDto[];
  permissions: readonly StaffPermissionCatalogDto[];
  canEdit: boolean;
  onClose: () => void;
  onUnauthorized: () => void;
  onSaved: () => void;
}

/**
 * Slide-over switchboard allowing immediate grant/revoke and department updates
 * directly from /staff without multi-screen navigation or verbose audit prompts.
 */
export function StaffQuickAccessDrawer({
  staffId,
  accessToken,
  departments,
  roles,
  permissions,
  canEdit,
  onClose,
  onUnauthorized,
  onSaved,
}: StaffQuickAccessDrawerProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  useActiveWorkScope(Boolean(staffId), 'staff-quick-access-drawer');
  const { currentStaff, effectivePermissions } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const isAr = !i18n.language.startsWith('en');

  const [detail, setDetail] = useState<StaffDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEscapeLayer({
    active: Boolean(staffId),
    canDismiss: !isSaving,
    onDismiss: onClose,
  });

  const [draftDept, setDraftDept] = useState<DepartmentCode>('VERIFICATION');
  const [draftRoleCode, setDraftRoleCode] = useState<string>('');
  const [directAllows, setDirectAllows] = useState<PermissionCode[]>([]);
  const [deniedCodes, setDeniedCodes] = useState<PermissionCode[]>([]);

  useEffect(() => {
    if (!staffId) return;
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);
    void fetchStaffDetailApi(accessToken, i18n.language, staffId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (!res.ok || !res.data) {
          setErrorMsg(resolveApiErrorMessage(res, (k) => t(k)));
          setIsLoading(false);
          return;
        }
        const d = res.data;
        setDetail(d);
        setDraftDept(d.departmentCode);
        setDraftRoleCode(d.activeRoles[0]?.roleCode ?? '');
        setDirectAllows(
          d.activeDirectAndDependencyGrants
            .filter((g) => g.grantSource === 'DIRECT')
            .map((g) => g.permissionCode),
        );
        setDeniedCodes(d.deniedPermissionCodes ?? []);
        setErrorMsg(null);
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
  }, [accessToken, i18n.language, onUnauthorized, staffId, t]);

  const activeDepartments = useMemo(
    () =>
      departments.filter(
        (d) => d.isActive && (isSuperAdmin || d.code !== 'EXECUTIVE'),
      ),
    [departments, isSuperAdmin],
  );

  const availableRoles = useMemo(
    () =>
      roles.filter(
        (r) =>
          r.isActive && r.departmentCode === draftDept && r.code !== 'SUPER_ADMIN',
      ),
    [draftDept, roles],
  );

  const effectiveRoleCode = useMemo(() => {
    if (detail?.isSystemProtected) return 'SUPER_ADMIN';
    if (draftRoleCode && availableRoles.some((r) => r.code === draftRoleCode)) {
      return draftRoleCode;
    }
    const dept = activeDepartments.find((d) => d.code === draftDept);
    if (dept && availableRoles.some((r) => r.code === dept.defaultRoleCode)) {
      return dept.defaultRoleCode;
    }
    return availableRoles[0]?.code ?? '';
  }, [activeDepartments, availableRoles, detail?.isSystemProtected, draftDept, draftRoleCode]);

  const roleIncludedSet = useMemo(() => {
    const set = new Set<PermissionCode>();
    if (!detail) return set;
    const roleCodes = detail.isSystemProtected
      ? detail.activeRoles.map((r) => r.roleCode)
      : effectiveRoleCode
        ? [effectiveRoleCode]
        : [];

    for (const rCode of roleCodes) {
      const role = roles.find((r) => r.code === rCode && r.isActive);
      if (role) {
        for (const p of role.permissionCodes) set.add(p);
      }
    }
    return set;
  }, [detail, effectiveRoleCode, roles]);

  if (!staffId) {
    return null;
  }

  const handleToggle = (code: PermissionCode) => {
    const fromRole = roleIncludedSet.has(code);
    const currentlyDenied = deniedCodes.includes(code);
    const currentlyExtra = directAllows.includes(code);
    const isCurrentlyOn = (fromRole && !currentlyDenied) || currentlyExtra;

    if (isCurrentlyOn) {
      setDirectAllows((prev) => prev.filter((c) => c !== code));
      if (fromRole) {
        setDeniedCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
      }
    } else {
      setDeniedCodes((prev) => prev.filter((c) => c !== code));
      if (!fromRole) {
        setDirectAllows((prev) => (prev.includes(code) ? prev : [...prev, code]));
      }
    }
    setErrorMsg(null);
  };

  const handleSave = async () => {
    if (!detail || !canEdit || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);

    const allowedPermSet = new Set(
      permissions
        .filter((p) => {
          if (draftDept !== 'EXECUTIVE' && p.departmentCode === 'EXECUTIVE') return false;
          if (!isSuperAdmin && p.departmentCode !== draftDept) return false;
          return true;
        })
        .map((p) => p.code),
    );

    const res = await updateAdminStaffAccessApi(accessToken, i18n.language, detail.id, {
      departmentCode: draftDept,
      roleCodes: detail.isSystemProtected
        ? ['SUPER_ADMIN']
        : effectiveRoleCode
          ? [effectiveRoleCode]
          : undefined,
      directPermissionCodes: directAllows.filter((p) => allowedPermSet.has(p)),
      deniedPermissionCodes: deniedCodes.filter((p) => allowedPermSet.has(p)),
      expectedUpdatedAt: detail.updatedAt,
      rowVersion: detail.rowVersion ?? undefined,
      auditReason: null,
    });

    setIsSaving(false);

    if (res.status === 401) {
      onUnauthorized();
      return;
    }

    if (!res.ok) {
      setErrorMsg(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    onSaved();
  };

  const isEditable =
    canEdit &&
    detail !== null &&
    !detail.isSystemProtected &&
    detail.employmentStatus !== 'TERMINATED' &&
    detail.employmentStatus !== 'SUSPENDED';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex h-full w-full max-w-[520px] flex-col border-s border-[#E2E8F0] bg-[#FFFFFF] shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#334155]">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {detail ? (isAr ? detail.fullNameAr : detail.fullNameEn) : t('admin:staff.detail.loading')}
            </h2>
            {detail && (
              <p className="mt-0.5 text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? detail.departmentNameAr : detail.departmentNameEn}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t('admin:nav.closeMenu')}
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9]"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {isLoading ? (
            <p className="py-8 text-center text-[13.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:staff.detail.loading')}
            </p>
          ) : detail ? (
            <>
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]"
                >
                  {errorMsg}
                </div>
              )}

              {detail.isSystemProtected ? (
                <p className="rounded-[6px] border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-3 text-[13px] font-semibold text-[#475569] dark:border-[#4338CA]/50 dark:bg-[#1E1B4B]/60 dark:text-[#C7D2FE]">
                  {t('admin:staff.detail.protectedNotice')}
                </p>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="quick-staff-dept"
                      className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]"
                    >
                      {t('admin:staff.createDrawer.departmentLabel')}
                    </label>
                    <select
                      id="quick-staff-dept"
                      disabled={!isEditable}
                      value={draftDept}
                      onChange={(e) => {
                        const nextDept = e.target.value as DepartmentCode;
                        setDraftDept(nextDept);
                        const nextRoles = roles.filter(
                          (r) => r.isActive && r.departmentCode === nextDept && r.code !== 'SUPER_ADMIN',
                        );
                        const nextDeptObj = activeDepartments.find((d) => d.code === nextDept);
                        const nextRole =
                          nextDeptObj && nextRoles.some((r) => r.code === nextDeptObj.defaultRoleCode)
                            ? nextDeptObj.defaultRoleCode
                            : nextRoles[0]?.code ?? '';
                        setDraftRoleCode(nextRole);
                        if (nextDept !== 'EXECUTIVE') {
                          const execCodes = new Set(
                            permissions.filter((p) => p.departmentCode === 'EXECUTIVE').map((p) => p.code),
                          );
                          setDirectAllows((prev) => prev.filter((c) => !execCodes.has(c)));
                          setDeniedCodes((prev) => prev.filter((c) => !execCodes.has(c)));
                        }
                        setErrorMsg(null);
                      }}
                      className="admin-input min-h-[44px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {activeDepartments.map((dept) => (
                        <option key={dept.code} value={dept.code}>
                          {isAr ? dept.nameAr : dept.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-staff-role"
                      className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]"
                    >
                      {t('admin:staff.createDrawer.roleSelectLabel')}
                    </label>
                    <select
                      id="quick-staff-role"
                      disabled={!isEditable || availableRoles.length === 0}
                      value={effectiveRoleCode}
                      onChange={(e) => {
                        setDraftRoleCode(e.target.value);
                        setErrorMsg(null);
                      }}
                      className="admin-input min-h-[44px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {availableRoles.map((role) => (
                        <option key={role.code} value={role.code}>
                          {isAr ? role.nameAr : role.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {t('admin:staff.switchboard.title')}
                    </h3>
                    <PermissionSwitchboard
                      permissions={permissions}
                      roleIncludedCodes={roleIncludedSet}
                      directAllowCodes={directAllows}
                      deniedCodes={deniedCodes}
                      superAdminLockedCodes={detail.superAdminLockedPermissionCodes ?? []}
                      targetDepartmentCode={draftDept}
                      viewerIsSuperAdmin={isSuperAdmin}
                      viewerPermissions={effectivePermissions.map((e) => e.code)}
                      mode="employee"
                      disabled={!isEditable}
                      onToggle={handleToggle}
                      columnsClassName="grid-cols-1"
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="py-8 text-center text-[13.5px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
              {errorMsg ?? t('admin:staff.detail.notFound')}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] px-5 py-3.5 dark:border-[#334155]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
          >
            {t('admin:staff.actions.cancel')}
          </button>
          {isEditable && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSave()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-60"
            >
              <AppIcon name="save" size="sm" />
              <span>{isSaving ? t('admin:staff.actions.saving') : t('admin:staff.switchboard.saveBtn')}</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
