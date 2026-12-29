import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  notifyTerminalAdminUnauthorized,
  useActiveWorkScope,
} from '../../../shared/auth/sessionManager.ts';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import {
  type StaffDepartmentCatalogDto,
  type StaffDetailDto,
  type StaffPermissionCatalogDto,
  type StaffRoleCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
  fetchStaffDetailApi,
  updateAdminStaffAccessApi,
} from '../api/staffApi.ts';
import { PermissionSwitchboard } from '../components/PermissionSwitchboard.tsx';
import {
  type LifecycleModalKind,
  StaffLifecycleModals,
} from '../components/StaffLifecycleModals.tsx';
import {
  STAFF_STATUS_BADGE_STYLES,
  resolveApiErrorMessage,
} from '../domain/staffAccess.ts';
import {
  type StaffFormField,
  type StaffValidationError,
  validateUpdateAccessSequential,
} from '../schemas/staffValidation.ts';

/**
 * Stripped-down Staff Profile & Direct Permission Switchboard (/staff/:staffId).
 * Removed: terminated notice banner, lastLogin field, verbose 4-box role wall, and permission auditReason input.
 */
export function StaffDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const { accessToken, currentStaff, effectivePermissions, hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const canManage = hasPermission('staff.manage');

  const [detail, setDetail] = useState<StaffDetailDto | null>(null);
  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const [draftDepartment, setDraftDepartment] = useState<DepartmentCode>('EXECUTIVE');
  const [draftRoleCode, setDraftRoleCode] = useState<string>('');
  const [draftDirectPerms, setDraftDirectPerms] = useState<PermissionCode[]>([]);
  const [draftDeniedPerms, setDraftDeniedPerms] = useState<PermissionCode[]>([]);

  const [activeError, setActiveError] = useState<StaffValidationError | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalKind, setModalKind] = useState<LifecycleModalKind>(null);
  useActiveWorkScope(Boolean(modalKind), 'staff-detail-work');

  const fieldRefs = useRef<Partial<Record<StaffFormField, HTMLElement | null>>>({});
  const registerRef = (field: StaffFormField) => (el: HTMLElement | null) => {
    fieldRefs.current[field] = el;
  };

  const syncDraftsFromDetail = useCallback((next: StaffDetailDto) => {
    setDetail(next);
    setIsLocked(Boolean(next.lockedUntil && new Date(next.lockedUntil).getTime() > Date.now()));
    setDraftDepartment(next.departmentCode);
    setDraftRoleCode(next.activeRoles[0]?.roleCode ?? '');
    setDraftDirectPerms(
      next.activeDirectAndDependencyGrants
        .filter((g) => g.grantSource === 'DIRECT')
        .map((g) => g.permissionCode),
    );
    setDraftDeniedPerms(next.deniedPermissionCodes ?? []);
    setActiveError(null);
  }, []);

  const fetchAllData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken || !staffId) return null;
      const [detailRes, deptsRes, rolesRes, permsRes] = await Promise.all([
        fetchStaffDetailApi(accessToken, i18n.language, staffId, signal),
        fetchDepartmentsCatalogApi(accessToken, i18n.language, signal),
        fetchRolesCatalogApi(accessToken, i18n.language, signal),
        fetchPermissionsCatalogApi(accessToken, i18n.language, signal),
      ]);
      return { detailRes, deptsRes, rolesRes, permsRes };
    },
    [accessToken, i18n.language, staffId],
  );

  const applyFetchResults = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchAllData>>) => {
      if (!bundle) return;
      const { detailRes, deptsRes, rolesRes, permsRes } = bundle;
      if (
        detailRes.status === 401 ||
        deptsRes.status === 401 ||
        rolesRes.status === 401 ||
        permsRes.status === 401
      ) {
        notifyTerminalAdminUnauthorized();
        return;
      }

      if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
      if (rolesRes.ok && rolesRes.data) setRoles(rolesRes.data);
      if (permsRes.ok && permsRes.data) {
        setPermissions(permsRes.data.permissions);
      }

      if (detailRes.ok && detailRes.data) {
        syncDraftsFromDetail(detailRes.data);
        setLoadError(null);
      } else {
        setDetail(null);
        setLoadError(resolveApiErrorMessage(detailRes, (k) => t(k)));
      }

      setIsLoading(false);
    },
    [syncDraftsFromDetail, t],
  );

  const loadData = useCallback(async () => {
    if (!accessToken || !staffId) return;
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchAllData();
    applyFetchResults(bundle);
  }, [accessToken, applyFetchResults, fetchAllData, staffId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchAllData(controller.signal)
      .then((bundle) => {
        if (!controller.signal.aborted) {
          applyFetchResults(bundle);
        }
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
  }, [applyFetchResults, fetchAllData]);

  const activeDepartments = useMemo(
    () =>
      departments.filter(
        (d) => d.isActive && (isSuperAdmin || d.code !== 'EXECUTIVE'),
      ),
    [departments, isSuperAdmin],
  );

  const availableDepartmentRoles = useMemo(
    () =>
      roles.filter(
        (r) =>
          r.isActive &&
          r.departmentCode === draftDepartment &&
          r.code !== 'SUPER_ADMIN',
      ),
    [draftDepartment, roles],
  );

  const effectiveRoleCode = useMemo(() => {
    if (detail?.isSystemProtected) {
      return 'SUPER_ADMIN';
    }
    if (draftRoleCode && availableDepartmentRoles.some((r) => r.code === draftRoleCode)) {
      return draftRoleCode;
    }
    const dept = activeDepartments.find((d) => d.code === draftDepartment);
    if (dept && availableDepartmentRoles.some((r) => r.code === dept.defaultRoleCode)) {
      return dept.defaultRoleCode;
    }
    return availableDepartmentRoles[0]?.code ?? '';
  }, [activeDepartments, availableDepartmentRoles, detail?.isSystemProtected, draftDepartment, draftRoleCode]);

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

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1040px] py-12 text-center text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
        {t('admin:staff.detail.loading')}
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="mx-auto max-w-[720px] space-y-4 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-6 dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40">
        <p className="text-[14px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
          {loadError ?? t('admin:staff.detail.notFound')}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/staff')}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="arrowLeft" size="sm" flipInRtl />
            <span>{t('admin:staff.actions.backToDirectory')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.retryBtn')}</span>
          </button>
        </div>
      </div>
    );
  }

  const displayName = isAr ? detail.fullNameAr : detail.fullNameEn;
  const displayDeptName = isAr ? detail.departmentNameAr : detail.departmentNameEn;
  const isTerminated = detail.employmentStatus === 'TERMINATED';
  const isSuspended = detail.employmentStatus === 'SUSPENDED';
  const isSelf = currentStaff?.id === detail.id;
  const canEditAccess = canManage && !isTerminated && !isSuspended && !isSelf;
  const canUnlock = canManage && !isTerminated && (isLocked || detail.failedLoginAttempts > 0);
  const canResetPassword =
    canManage && !isTerminated && (!detail.isSystemProtected || isSelf);
  const canChangeStatus = canManage && !isTerminated && !detail.isSystemProtected && !isSelf;

  const handleTogglePermission = (code: PermissionCode) => {
    const fromRole = roleIncludedSet.has(code);
    const currentlyDenied = draftDeniedPerms.includes(code);
    const currentlyExtra = draftDirectPerms.includes(code);
    const isCurrentlyOn = (fromRole && !currentlyDenied) || currentlyExtra;

    if (isCurrentlyOn) {
      setDraftDirectPerms((prev) => prev.filter((c) => c !== code));
      if (fromRole) {
        setDraftDeniedPerms((prev) => (prev.includes(code) ? prev : [...prev, code]));
      }
    } else {
      setDraftDeniedPerms((prev) => prev.filter((c) => c !== code));
      if (!fromRole) {
        setDraftDirectPerms((prev) => (prev.includes(code) ? prev : [...prev, code]));
      }
    }
  };

  const handleSaveAccess = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canEditAccess) return;

    const validation = validateUpdateAccessSequential({
      departmentCode: draftDepartment,
    });

    if (validation) {
      setActiveError(validation);
      fieldRefs.current[validation.field]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setActiveError(null);
    setIsSaving(true);

    const allowedPermSet = new Set(
      permissions
        .filter((p) => {
          if (draftDepartment !== 'EXECUTIVE' && p.departmentCode === 'EXECUTIVE') return false;
          if (!isSuperAdmin && p.departmentCode !== draftDepartment) return false;
          return true;
        })
        .map((p) => p.code),
    );

    const payloadDirectPerms = draftDirectPerms.filter((p) => allowedPermSet.has(p));
    const payloadDeniedPerms = draftDeniedPerms.filter((p) => allowedPermSet.has(p));

    const res = await updateAdminStaffAccessApi(accessToken, i18n.language, detail.id, {
      departmentCode: draftDepartment,
      roleCodes: detail.isSystemProtected
        ? ['SUPER_ADMIN']
        : effectiveRoleCode
          ? [effectiveRoleCode]
          : undefined,
      directPermissionCodes: payloadDirectPerms,
      deniedPermissionCodes: payloadDeniedPerms,
      expectedUpdatedAt: detail.updatedAt,
      rowVersion: detail.rowVersion ?? undefined,
      auditReason: null,
    });

    setIsSaving(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (res.ok && res.data) {
      syncDraftsFromDetail(res.data);
      showToast(t('admin:staff.detail.saveSuccessBanner'), 'success');
      return;
    }

    showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          {t('admin:staff.detail.breadcrumb')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.actions.refreshProfile')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/staff')}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="arrowLeft" size="sm" flipInRtl />
            <span>{t('admin:staff.actions.backToDirectory')}</span>
          </button>
        </div>
      </div>

      {/* Compact Identity Header Card (No lastLogin, no verbose status banners) */}
      <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
          <div className="flex min-w-0 items-start gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[18px] font-bold text-[#4338CA] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]"
            >
              {displayName.trim().slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[19px] font-bold text-[#14213D] sm:text-[21px] dark:text-[#F1F5F9]">
                  {displayName}
                </h1>
                <span
                  dir="ltr"
                  className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-0.5 font-mono text-[12px] font-bold tabular-nums text-[#14213D] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
                >
                  {detail.employeeCode}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-[12px] font-bold ${STAFF_STATUS_BADGE_STYLES[detail.employmentStatus]}`}
                >
                  {t(`admin:staff.statuses.${detail.employmentStatus}`)}
                </span>
              </div>
            </div>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canChangeStatus}
                onClick={() => setModalKind('status')}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <AppIcon name="shield" size="sm" />
                <span>{t('admin:staff.actions.changeStatus')}</span>
              </button>

              <button
                type="button"
                disabled={!canResetPassword}
                onClick={() => setModalKind('resetPassword')}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <AppIcon name="key" size="sm" />
                <span>{t('admin:staff.actions.resetPassword')}</span>
              </button>

              {canUnlock && (
                <button
                  type="button"
                  onClick={() => setModalKind('unlock')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#D97706] px-3.5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#B45309]"
                >
                  <AppIcon name="unlock" size="sm" />
                  <span>{t('admin:staff.actions.unlockAccount')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[6px] bg-[#F8FAFC] px-3.5 py-2.5 dark:bg-[#0F172A]">
            <dt className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:staff.detail.meta.department')}
            </dt>
            <dd className="mt-0.5 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">{displayDeptName}</dd>
          </div>
          <div className="rounded-[6px] bg-[#F8FAFC] px-3.5 py-2.5 dark:bg-[#0F172A]">
            <dt className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:myProfile.fields.email')}
            </dt>
            <dd dir="ltr" className="mt-0.5 truncate text-start font-mono text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {detail.email}
            </dd>
          </div>
          <div className="rounded-[6px] bg-[#F8FAFC] px-3.5 py-2.5 dark:bg-[#0F172A]">
            <dt className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:staff.detail.meta.hiredAt')}
            </dt>
            <dd dir="ltr" className="mt-0.5 text-start font-mono text-[13px] font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
              {detail.hiredAt}
            </dd>
          </div>
        </dl>
      </section>

      {detail.isSystemProtected ? (
        <section className="rounded-[6px] border border-[#C7D2FE] bg-[#EEF2FF] p-5 dark:border-[#4338CA]/50 dark:bg-[#1E1B4B]/60">
          <div className="flex items-start gap-3">
            <AppIcon name="shield" size="md" className="mt-0.5 shrink-0 text-[#4338CA] dark:text-[#A5B4FC]" />
            <div className="space-y-1">
              <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:staff.detail.protectedRoleHint')}
              </h2>
              <p className="text-[13px] font-semibold text-[#475569] dark:text-[#C7D2FE]">
                {t('admin:staff.detail.protectedNotice')}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSaveAccess}
          noValidate
          className="space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5 dark:border-[#334155]">
            <h2 className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('admin:staff.switchboard.title')}
            </h2>

            {canEditAccess && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-60"
              >
                <AppIcon name="save" size="sm" />
                <span>
                  {isSaving
                    ? t('admin:staff.actions.saving')
                    : t('admin:staff.switchboard.saveBtn')}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-detail-dept" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                {t('admin:staff.createDrawer.departmentLabel')}
              </label>
              <select
                ref={registerRef('departmentCode')}
                id="staff-detail-dept"
                disabled={!canEditAccess}
                value={draftDepartment}
                onChange={(e) => {
                  const nextDept = e.target.value as DepartmentCode;
                  setDraftDepartment(nextDept);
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
                    setDraftDirectPerms((prev) => prev.filter((c) => !execCodes.has(c)));
                    setDraftDeniedPerms((prev) => prev.filter((c) => !execCodes.has(c)));
                  }
                  setActiveError(null);
                }}
                className="admin-input min-h-[44px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activeDepartments.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {isAr ? dept.nameAr : dept.nameEn}
                  </option>
                ))}
              </select>
              {activeError?.field === 'departmentCode' && (
                <p role="alert" className="mt-1.5 text-[12.5px] font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                  {t(activeError.messageKey, activeError.messageParams ?? {})}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="staff-detail-role" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                {t('admin:staff.createDrawer.roleSelectLabel')}
              </label>
              <select
                id="staff-detail-role"
                disabled={!canEditAccess || availableDepartmentRoles.length === 0}
                value={effectiveRoleCode}
                onChange={(e) => {
                  setDraftRoleCode(e.target.value);
                  setActiveError(null);
                }}
                className="admin-input min-h-[44px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {availableDepartmentRoles.map((role) => (
                  <option key={role.code} value={role.code}>
                    {isAr ? role.nameAr : role.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <PermissionSwitchboard
            permissions={permissions}
            roleIncludedCodes={roleIncludedSet}
            directAllowCodes={draftDirectPerms}
            deniedCodes={draftDeniedPerms}
            superAdminLockedCodes={detail.superAdminLockedPermissionCodes ?? []}
            targetDepartmentCode={draftDepartment}
            viewerIsSuperAdmin={isSuperAdmin}
            viewerPermissions={effectivePermissions.map((e) => e.code)}
            mode="employee"
            disabled={!canEditAccess}
            onToggle={handleTogglePermission}
            columnsClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          />
        </form>
      )}

      {accessToken && modalKind && (
        <StaffLifecycleModals
          key={`${modalKind}-${detail.updatedAt}`}
          modalKind={modalKind}
          staff={detail}
          accessToken={accessToken}
          onClose={() => setModalKind(null)}
          onUnauthorized={notifyTerminalAdminUnauthorized}
          onUpdated={(updated) => {
            setModalKind(null);
            syncDraftsFromDetail(updated);
            showToast(t('admin:staff.detail.saveSuccessBanner'), 'success');
          }}
        />
      )}
    </div>
  );
}
