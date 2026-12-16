import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffDepartmentCatalogDto,
  type StaffDetailDto,
  type StaffPermissionCatalogDto,
  type StaffPermissionDependencyDto,
  type StaffRoleCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
  fetchStaffDetailApi,
  updateAdminStaffAccessApi,
} from '../api/staffApi.ts';
import {
  type LifecycleModalKind,
  StaffLifecycleModals,
} from '../components/StaffLifecycleModals.tsx';
import {
  STAFF_STATUS_BADGE_STYLES,
  buildPermissionNameMap,
  formatAdminTimestamp,
  resolveApiErrorMessage,
  resolveAutoImpliedPermissions,
} from '../domain/staffAccess.ts';
import {
  type StaffFormField,
  type StaffValidationError,
  validateUpdateAccessSequential,
} from '../schemas/staffValidation.ts';

const GRANT_SOURCE_STYLES: Record<string, string> = {
  ROLE: 'bg-[#F1F5F9] text-[#334155]',
  DIRECT: 'bg-[#EEF2FF] text-[#4338CA]',
  DEPENDENCY: 'bg-[#FEF3C7] text-[#92400E]',
};

export function StaffDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { accessToken, currentStaff, hasPermission, signOut } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManage = hasPermission('administration.staff.manage');

  const [detail, setDetail] = useState<StaffDetailDto | null>(null);
  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [dependencies, setDependencies] = useState<StaffPermissionDependencyDto[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const [draftDepartment, setDraftDepartment] = useState<DepartmentCode>('EXECUTIVE');
  const [draftRoles, setDraftRoles] = useState<string[]>([]);
  const [draftDirectPerms, setDraftDirectPerms] = useState<PermissionCode[]>([]);
  const [auditReason, setAuditReason] = useState('');

  const [activeError, setActiveError] = useState<StaffValidationError | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalKind, setModalKind] = useState<LifecycleModalKind>(null);

  const fieldRefs = useRef<Partial<Record<StaffFormField, HTMLElement | null>>>({});
  const registerRef = (field: StaffFormField) => (el: HTMLElement | null) => {
    fieldRefs.current[field] = el;
  };

  const syncDraftsFromDetail = useCallback((next: StaffDetailDto) => {
    setDetail(next);
    setIsLocked(Boolean(next.lockedUntil && new Date(next.lockedUntil).getTime() > Date.now()));
    setDraftDepartment(next.departmentCode);
    setDraftRoles(next.activeRoles.map((r) => r.roleCode));
    setDraftDirectPerms(
      next.activeDirectAndDependencyGrants
        .filter((g) => g.grantSource === 'DIRECT')
        .map((g) => g.permissionCode),
    );
    setAuditReason('');
    setActiveError(null);
    setSaveError(null);
  }, []);

  const fetchAllData = useCallback(async () => {
    if (!accessToken || !staffId) return null;
    const [detailRes, deptsRes, rolesRes, permsRes] = await Promise.all([
      fetchStaffDetailApi(accessToken, i18n.language, staffId),
      fetchDepartmentsCatalogApi(accessToken, i18n.language),
      fetchRolesCatalogApi(accessToken, i18n.language),
      fetchPermissionsCatalogApi(accessToken, i18n.language),
    ]);
    return { detailRes, deptsRes, rolesRes, permsRes };
  }, [accessToken, i18n.language, staffId]);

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
        signOut();
        return;
      }

      if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
      if (rolesRes.ok && rolesRes.data) setRoles(rolesRes.data);
      if (permsRes.ok && permsRes.data) {
        setPermissions(permsRes.data.permissions);
        setDependencies(permsRes.data.dependencies);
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
    [signOut, syncDraftsFromDetail, t],
  );

  const loadData = useCallback(async () => {
    if (!accessToken || !staffId) return;
    setIsLoading(true);
    setLoadError(null);
    const bundle = await fetchAllData();
    applyFetchResults(bundle);
  }, [accessToken, applyFetchResults, fetchAllData, staffId]);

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

  const activeDepartments = useMemo(() => departments.filter((d) => d.isActive), [departments]);
  const activeRoles = useMemo(() => roles.filter((r) => r.isActive), [roles]);

  const departmentScopedPermissions = useMemo(
    () => permissions.filter((p) => p.isActive && p.departmentCode === draftDepartment),
    [draftDepartment, permissions],
  );

  const autoImpliedPreview = useMemo(
    () => resolveAutoImpliedPermissions(draftDirectPerms, dependencies),
    [dependencies, draftDirectPerms],
  );

  const permissionNameMap = useMemo(
    () => buildPermissionNameMap(permissions, isAr),
    [isAr, permissions],
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1120px] py-12 text-center text-[14px] font-semibold text-[#64748B]">
        {t('admin:staff.detail.loading')}
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="mx-auto max-w-[720px] space-y-4 rounded-[16px] border border-[#FECACA] bg-[#FEF2F2] p-6">
        <p className="text-[14px] font-bold text-[#B91C1C]">
          {loadError ?? t('admin:staff.detail.notFound')}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/staff')}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A]"
          >
            <AppIcon name="arrowLeft" size="sm" flipInRtl />
            <span>{t('admin:staff.actions.backToDirectory')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.retryBtn')}</span>
          </button>
        </div>
      </div>
    );
  }

  const displayName = isAr ? detail.fullNameAr : detail.fullNameEn;
  const displayJobTitle = isAr ? detail.jobTitleAr : detail.jobTitleEn;
  const displayDeptName = isAr ? detail.departmentNameAr : detail.departmentNameEn;
  const isTerminated = detail.employmentStatus === 'TERMINATED';
  const isSuspended = detail.employmentStatus === 'SUSPENDED';
  const canEditAccess = canManage && !isTerminated && !isSuspended;
  const canUnlock = canManage && !isTerminated && (isLocked || detail.failedLoginAttempts > 0);
  const canResetPassword =
    canManage && !isTerminated && (!detail.isSystemProtected || currentStaff.id === detail.id);
  const canChangeStatus = canManage && !isTerminated && !detail.isSystemProtected;
  const isDepartmentTransferring = draftDepartment !== detail.departmentCode;

  const clearErrorIfMatching = (field: StaffFormField) => {
    setSaveError(null);
    setSaveSuccess(false);
    setActiveError((prev) => (prev?.field === field ? null : prev));
  };

  const handleDepartmentChange = (nextDept: DepartmentCode) => {
    if (detail.isSystemProtected && nextDept !== 'EXECUTIVE') {
      return;
    }
    setDraftDepartment(nextDept);
    const validForDept = new Set(
      permissions.filter((p) => p.isActive && p.departmentCode === nextDept).map((p) => p.code),
    );
    setDraftDirectPerms((prev) => prev.filter((code) => validForDept.has(code)));
    clearErrorIfMatching('departmentCode');
  };

  const toggleRole = (code: string) => {
    if (detail.isSystemProtected && code === 'SUPER_ADMIN') {
      return;
    }
    setDraftRoles((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    clearErrorIfMatching('roleCodes');
  };

  const toggleDirectPermission = (code: PermissionCode) => {
    setDraftDirectPerms((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    setSaveError(null);
    setSaveSuccess(false);
  };

  const scrollToField = (field: StaffFormField) => {
    const el = fieldRefs.current[field];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSaveAccess = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canEditAccess) return;

    setSaveError(null);
    setSaveSuccess(false);

    const validation = validateUpdateAccessSequential({
      departmentCode: draftDepartment,
      roleCodes: draftRoles,
      auditReason,
    });

    if (validation) {
      setActiveError(validation);
      scrollToField(validation.field);
      return;
    }

    setActiveError(null);
    setIsSaving(true);

    const res = await updateAdminStaffAccessApi(accessToken, i18n.language, detail.id, {
      departmentCode: draftDepartment,
      roleCodes: draftRoles,
      directPermissionCodes: draftDirectPerms,
      expectedUpdatedAt: detail.updatedAt,
      auditReason: auditReason.trim(),
    });

    setIsSaving(false);

    if (res.status === 401) {
      signOut();
      return;
    }

    if (res.ok && res.data) {
      syncDraftsFromDetail(res.data);
      setSaveSuccess(true);
      return;
    }

    setSaveError(resolveApiErrorMessage(res, (k) => t(k)));
  };

  const renderFieldError = (field: StaffFormField) => {
    if (activeError?.field !== field) return null;
    return (
      <p role="alert" className="mt-1.5 text-[12.5px] font-bold text-[#DC2626]">
        {t(activeError.messageKey, activeError.messageParams ?? {})}
      </p>
    );
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      {/* Top Breadcrumb & Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] font-semibold text-[#64748B]">
          {t('admin:staff.detail.breadcrumb')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.actions.refreshProfile')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/staff')}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="arrowLeft" size="sm" flipInRtl />
            <span>{t('admin:staff.actions.backToDirectory')}</span>
          </button>
        </div>
      </div>

      {/* Staff Summary & Lifecycle Header Card */}
      <section className="rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="flex min-w-0 items-start gap-4">
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[20px] font-bold text-[#4338CA]"
            >
              {displayName.trim().slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[20px] font-bold text-[#0F172A] sm:text-[22px]">
                  {displayName}
                </h1>
                <span
                  dir="ltr"
                  className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-0.5 font-mono text-[12px] font-bold tabular-nums text-[#0F172A]"
                >
                  {detail.employeeCode}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-[12px] font-bold ${STAFF_STATUS_BADGE_STYLES[detail.employmentStatus]}`}
                >
                  {t(`admin:staff.statuses.${detail.employmentStatus}`)}
                </span>
                {detail.isSystemProtected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-0.5 text-[12px] font-bold text-[#92400E]">
                    <AppIcon name="lock" size="xs" />
                    <span>{t('admin:staff.protectedBadge')}</span>
                  </span>
                )}
              </div>
              <p className="mt-1 text-[14px] font-semibold text-[#475569]">{displayJobTitle}</p>
              <p dir="ltr" className="mt-0.5 text-start font-mono text-[13px] text-[#64748B]">
                {detail.email}
              </p>
            </div>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canChangeStatus}
                onClick={() => setModalKind('status')}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <AppIcon name="shield" size="sm" />
                <span>{t('admin:staff.actions.changeStatus')}</span>
              </button>

              <button
                type="button"
                disabled={!canResetPassword}
                onClick={() => setModalKind('resetPassword')}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <AppIcon name="key" size="sm" />
                <span>{t('admin:staff.actions.resetPassword')}</span>
              </button>

              {canUnlock && (
                <button
                  type="button"
                  onClick={() => setModalKind('unlock')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#D97706] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#B45309]"
                >
                  <AppIcon name="unlock" size="sm" />
                  <span>{t('admin:staff.actions.unlockAccount')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Metadata Strip */}
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[12px] bg-[#F8FAFC] px-3.5 py-2.5">
            <dt className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:staff.detail.meta.department')}
            </dt>
            <dd className="mt-0.5 text-[13.5px] font-bold text-[#0F172A]">{displayDeptName}</dd>
          </div>
          <div className="rounded-[12px] bg-[#F8FAFC] px-3.5 py-2.5">
            <dt className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:staff.detail.meta.hiredAt')}
            </dt>
            <dd dir="ltr" className="mt-0.5 text-start font-mono text-[13px] font-bold tabular-nums text-[#0F172A]">
              {detail.hiredAt}
            </dd>
          </div>
          <div className="rounded-[12px] bg-[#F8FAFC] px-3.5 py-2.5">
            <dt className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:staff.detail.meta.lastLogin')}
            </dt>
            <dd dir={detail.lastLoginAt ? 'ltr' : undefined} className="mt-0.5 text-start font-mono text-[12.5px] font-bold tabular-nums text-[#0F172A]">
              {formatAdminTimestamp(detail.lastLoginAt, i18n.language) ??
                t('admin:staff.detail.meta.neverLoggedIn')}
            </dd>
          </div>
          <div className="rounded-[12px] bg-[#F8FAFC] px-3.5 py-2.5">
            <dt className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:staff.detail.meta.lockState')}
            </dt>
            <dd className="mt-0.5 text-[13.5px] font-bold text-[#0F172A]">
              {isLocked
                ? t('admin:staff.detail.meta.locked')
                : t('admin:staff.detail.meta.unlocked')}
            </dd>
          </div>
        </dl>

        {detail.statusReason && (
          <div className="mt-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[13px] text-[#334155]">
            <span className="font-bold text-[#0F172A]">
              {t('admin:staff.detail.meta.statusReason')}:{' '}
            </span>
            <span>{detail.statusReason}</span>
          </div>
        )}
      </section>

      {/* Lifecycle / Protection Notices */}
      {detail.isSystemProtected && (
        <div className="flex items-start gap-2.5 rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] font-semibold text-[#92400E]">
          <AppIcon name="shield" size="sm" className="mt-0.5 shrink-0" />
          <p>{t('admin:staff.detail.protectedNotice')}</p>
        </div>
      )}

      {isSuspended && (
        <div className="flex items-start gap-2.5 rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] font-semibold text-[#92400E]">
          <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
          <p>{t('admin:staff.detail.suspendedFreezeNotice')}</p>
        </div>
      )}

      {isTerminated && (
        <div className="flex items-start gap-2.5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-bold text-[#B91C1C]">
          <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
          <p>{t('admin:staff.detail.terminatedNotice')}</p>
        </div>
      )}

      {(isLocked || detail.failedLoginAttempts > 0) && (
        <div className="flex items-start gap-2.5 rounded-[14px] border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-[13px] font-bold text-[#9A3412]">
          <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
          <p>
            {isLocked
              ? t('admin:staff.detail.lockedBanner', {
                  count: detail.failedLoginAttempts,
                  until: formatAdminTimestamp(detail.lockedUntil, i18n.language) ?? '',
                })
              : t('admin:staff.detail.failedAttemptsBanner', {
                  count: detail.failedLoginAttempts,
                })}
          </p>
        </div>
      )}

      {saveSuccess && (
        <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[13.5px] font-bold text-[#15803D]">
          <div className="flex items-center gap-2">
            <AppIcon name="checkCircle" size="sm" />
            <span>{t('admin:staff.detail.saveSuccessBanner')}</span>
          </div>
        </div>
      )}

      {/* Main Clean Governance Workspace */}
      <div className="space-y-5">
        {/* Card 1: Department, Roles & Department-Scoped Direct Permissions (Zero Raw Codes) */}
        <form
          onSubmit={handleSaveAccess}
          noValidate
          className="space-y-5 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6"
        >
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              {t('admin:staff.detail.accessSectionTitle')}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#64748B]">
              {t('admin:staff.detail.accessSectionSubtitle')}
            </p>
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-bold text-[#B91C1C]"
            >
              <div className="flex items-start gap-2">
                <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
                <span>{saveError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="cursor-pointer rounded-[8px] border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#991B1B]"
              >
                {t('admin:staff.actions.refreshProfile')}
              </button>
            </div>
          )}

          {/* Department Selector */}
          <div className="max-w-[420px]">
            <label htmlFor="staff-detail-dept" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
              {t('admin:staff.createDrawer.departmentLabel')}
            </label>
            <select
              ref={registerRef('departmentCode')}
              id="staff-detail-dept"
              disabled={!canEditAccess || detail.isSystemProtected}
              value={draftDepartment}
              onFocus={() => clearErrorIfMatching('departmentCode')}
              onChange={(e) => handleDepartmentChange(e.target.value as DepartmentCode)}
              className="admin-input min-h-[44px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {activeDepartments.map((dept) => (
                <option key={dept.code} value={dept.code}>
                  {isAr ? dept.nameAr : dept.nameEn}
                </option>
              ))}
            </select>
            {renderFieldError('departmentCode')}

            {isDepartmentTransferring && (
              <p className="mt-2 rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-[12.5px] font-semibold text-[#92400E]">
                {t('admin:staff.detail.departmentTransferNotice')}
              </p>
            )}
          </div>

          {/* Roles Matrix — Clean Pill Chips */}
          <div ref={registerRef('roleCodes')} tabIndex={-1}>
            <p className="mb-2 text-[13px] font-bold text-[#0F172A]">
              {t('admin:staff.createDrawer.rolesLabel')}
            </p>
            <div className="flex flex-wrap gap-2">
              {activeRoles.map((role) => {
                const selected = draftRoles.includes(role.code);
                const roleLocked = detail.isSystemProtected && role.code === 'SUPER_ADMIN';
                return (
                  <button
                    key={role.code}
                    type="button"
                    disabled={!canEditAccess || roleLocked}
                    aria-pressed={selected}
                    onClick={() => toggleRole(role.code)}
                    className={[
                      'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                      selected
                        ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                        : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#4338CA]/50',
                    ].join(' ')}
                  >
                    {selected && <AppIcon name="checkCircle" size="xs" />}
                    <span>{isAr ? role.nameAr : role.nameEn}</span>
                  </button>
                );
              })}
            </div>
            {renderFieldError('roleCodes')}
          </div>

          {/* Department-Scoped Direct Permissions (Zero Programming Codes) */}
          <div>
            <p className="text-[13px] font-bold text-[#0F172A]">
              {t('admin:staff.createDrawer.directPermissionsLabel')}
            </p>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              {t('admin:staff.createDrawer.directPermissionsHint')}
            </p>
            {departmentScopedPermissions.length > 0 ? (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {departmentScopedPermissions.map((perm) => {
                  const checked = draftDirectPerms.includes(perm.code);
                  return (
                    <label
                      key={perm.code}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] border border-[#E2E8F0] px-3.5 py-2 hover:bg-[#F8FAFC]"
                    >
                      <input
                        type="checkbox"
                        disabled={!canEditAccess}
                        checked={checked}
                        onChange={() => toggleDirectPermission(perm.code)}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#4338CA]"
                      />
                      <span className="text-[13px] font-semibold text-[#0F172A]">
                        {isAr ? perm.nameAr : perm.nameEn}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-[#64748B]">
                {t('admin:staff.createDrawer.noDirectPermissionsForDept')}
              </p>
            )}

            {autoImpliedPreview.length > 0 && (
              <div className="mt-3 rounded-[10px] border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2.5">
                <p className="text-[12px] font-bold text-[#312E81]">
                  {t('admin:staff.createDrawer.autoImpliedNote')}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {autoImpliedPreview.map((dep) => (
                    <span
                      key={`${dep.permissionCode}->${dep.requiredPermissionCode}`}
                      className="rounded-full border border-[#C7D2FE] bg-[#FFFFFF] px-3 py-0.5 text-[12px] font-bold text-[#4338CA]"
                    >
                      {permissionNameMap[dep.requiredPermissionCode] ?? dep.requiredPermissionCode}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {canEditAccess && (
            <>
              <div>
                <label htmlFor="staff-detail-reason" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
                  {t('admin:staff.modals.auditReasonLabel')}
                </label>
                <textarea
                  ref={registerRef('auditReason')}
                  id="staff-detail-reason"
                  rows={2}
                  value={auditReason}
                  onFocus={() => clearErrorIfMatching('auditReason')}
                  onChange={(e) => {
                    setAuditReason(e.target.value);
                    clearErrorIfMatching('auditReason');
                  }}
                  placeholder={t('admin:staff.modals.auditReasonPlaceholder')}
                  className="admin-input min-h-[70px] py-2.5"
                />
                {renderFieldError('auditReason')}
              </div>

              <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-5 py-2 text-[13.5px] font-bold text-[#FFFFFF] hover:bg-[#3730A3] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <AppIcon name="save" size="sm" />
                  <span>
                    {isSaving
                      ? t('admin:staff.actions.saving')
                      : t('admin:staff.actions.saveAccess')}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>

        {/* Card 2: Clean 3-Column Effective Permissions Table (Zero Raw Programming Codes) */}
        <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              {t('admin:staff.detail.effectiveSectionTitle')}
            </h2>
            <span className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA]">
              {t('admin:staff.detail.effectiveCountBadge', {
                count: detail.effectivePermissions.length,
              })}
            </span>
          </div>

          {detail.effectivePermissions.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-start text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2.5 pe-4 text-start text-[12px] font-medium">
                      {t('admin:staff.detail.table.permission')}
                    </th>
                    <th className="py-2.5 px-4 text-start text-[12px] font-medium">
                      {t('admin:staff.detail.table.source')}
                    </th>
                    <th className="py-2.5 ps-4 text-start text-[12px] font-medium">
                      {t('admin:staff.detail.table.relatedTo')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {detail.effectivePermissions.map((perm) => {
                    const grantMeta = detail.activeDirectAndDependencyGrants.find(
                      (g) =>
                        g.permissionCode === perm.permissionCode &&
                        g.grantSource === 'DEPENDENCY',
                    );
                    const badgeStyle = GRANT_SOURCE_STYLES[perm.grantSource] ?? GRANT_SOURCE_STYLES.ROLE;
                    const parentHumanName = grantMeta?.sourcePermissionCode
                      ? (permissionNameMap[grantMeta.sourcePermissionCode] ??
                        grantMeta.sourcePermissionCode)
                      : null;

                    return (
                      <tr key={`${perm.permissionCode}-${perm.grantSource}`}>
                        <td className="py-2.5 pe-4 font-bold text-[#0F172A]">
                          {isAr ? perm.permissionNameAr : perm.permissionNameEn}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${badgeStyle}`}
                          >
                            {t(`admin:staff.detail.sources.${perm.grantSource}`)}
                          </span>
                        </td>
                        <td className="py-2.5 ps-4 text-[12.5px] text-[#64748B]">
                          {parentHumanName
                            ? t('admin:staff.detail.dependencyFrom', { source: parentHumanName })
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-[13px] font-medium text-[#64748B]">
              —
            </p>
          )}
        </section>
      </div>

      {accessToken && modalKind && (
        <StaffLifecycleModals
          key={`${modalKind}-${detail.updatedAt}`}
          modalKind={modalKind}
          staff={detail}
          accessToken={accessToken}
          onClose={() => setModalKind(null)}
          onUnauthorized={signOut}
          onUpdated={(updated) => {
            setModalKind(null);
            syncDraftsFromDetail(updated);
            setSaveSuccess(true);
          }}
        />
      )}
    </div>
  );
}
