import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  notifyTerminalAdminUnauthorized,
  useActiveWorkScope,
} from '../../../shared/auth/sessionManager.ts';
import type { PermissionCode } from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  PermissionSwitchboard,
  type StaffDepartmentCatalogDto,
  type StaffPermissionCatalogDto,
  type StaffRoleCatalogDto,
  createDepartmentApi,
  createRoleApi,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
  fetchRolesCatalogApi,
  updateDepartmentApi,
  updateRoleApi,
} from '../../staff/index.ts';

const DEPARTMENT_DISPLAY_ORDER = [
  'EXECUTIVE',
  'VERIFICATION',
  'COMPLIANCE',
  'FINANCE',
  'OPERATIONS',
  'CUSTOMER_SUPPORT',
];

function sortDepartmentsDeterministically(
  items: readonly StaffDepartmentCatalogDto[],
): StaffDepartmentCatalogDto[] {
  return [...items].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const ia = DEPARTMENT_DISPLAY_ORDER.indexOf(a.code);
    const ib = DEPARTMENT_DISPLAY_ORDER.indexOf(b.code);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.nameAr.localeCompare(b.nameAr);
  });
}

/**
 * Super-Admin-only Master-Detail Departments & Department-Scoped Approved Roles Editor (/departments).
 * Supports multiple approved roles per department and enforces complete isolation of EXECUTIVE permissions.
 */
export function DepartmentsRolesPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { accessToken, currentStaff, hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const canManage = isSuperAdmin && hasPermission('rbac.manage');

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [roles, setRoles] = useState<StaffRoleCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('');
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>('');

  const [deptNameAr, setDeptNameAr] = useState('');
  const [deptNameEn, setDeptNameEn] = useState('');
  const [deptActive, setDeptActive] = useState(true);
  const [deptSaveError, setDeptSaveError] = useState<string | null>(null);
  const [deptSaveSuccess, setDeptSaveSuccess] = useState(false);
  const [isSavingDept, setIsSavingDept] = useState(false);

  const [roleNameAr, setRoleNameAr] = useState('');
  const [roleNameEn, setRoleNameEn] = useState('');
  const [roleActive, setRoleActive] = useState(true);
  const [roleDraftPerms, setRoleDraftPerms] = useState<PermissionCode[]>([]);
  const [roleSaveError, setRoleSaveError] = useState<string | null>(null);
  const [roleSaveSuccess, setRoleSaveSuccess] = useState(false);
  const [isSavingRole, setIsSavingRole] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isCreateDeptOpen, setIsCreateDeptOpen] = useState(false);
  useActiveWorkScope(isCreateDeptOpen, 'departments-create-modal');
  const [newDeptNameAr, setNewDeptNameAr] = useState('');
  const [newDeptNameEn, setNewDeptNameEn] = useState('');
  const [newDeptRoleNameAr, setNewDeptRoleNameAr] = useState('');
  const [newDeptRoleNameEn, setNewDeptRoleNameEn] = useState('');
  const [newDeptPerms, setNewDeptPerms] = useState<PermissionCode[]>([]);
  const [createDeptError, setCreateDeptError] = useState<string | null>(null);
  const [isCreatingDept, setIsCreatingDept] = useState(false);

  const [isCreateRoleOpen, setIsCreateRoleOpen] = useState(false);
  useActiveWorkScope(isCreateRoleOpen, 'department-role-create-modal');
  const [newRoleNameAr, setNewRoleNameAr] = useState('');
  const [newRoleNameEn, setNewRoleNameEn] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<PermissionCode[]>([]);
  const [createRoleError, setCreateRoleError] = useState<string | null>(null);
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<'roles' | 'settings'>('roles');

  useEscapeLayer({
    active: isCreateDeptOpen,
    canDismiss: !isCreatingDept,
    onDismiss: () => setIsCreateDeptOpen(false),
  });
  useEscapeLayer({
    active: isCreateRoleOpen,
    canDismiss: !isCreatingRole,
    onDismiss: () => setIsCreateRoleOpen(false),
  });

  const syncRoleForm = useCallback(
    (role: StaffRoleCatalogDto | undefined) => {
      if (!role) {
        setSelectedRoleCode('');
        setRoleNameAr('');
        setRoleNameEn('');
        setRoleActive(true);
        setRoleDraftPerms([]);
        return;
      }
      setSelectedRoleCode(role.code);
      setRoleNameAr(role.nameAr);
      setRoleNameEn(role.nameEn);
      setRoleActive(role.isActive);
      setRoleDraftPerms([...role.permissionCodes]);
      setRoleSaveError(null);
      setRoleSaveSuccess(false);
    },
    [],
  );

  const syncSelection = useCallback(
    (
      deptCode: string,
      deptList: StaffDepartmentCatalogDto[],
      roleList: StaffRoleCatalogDto[],
      preferredRoleCode?: string,
    ) => {
      const targetDept = deptList.find((d) => d.code === deptCode) ?? deptList[0];
      if (!targetDept) return;
      setSelectedDeptCode(targetDept.code);
      setDeptNameAr(targetDept.nameAr);
      setDeptNameEn(targetDept.nameEn);
      setDeptActive(targetDept.isActive);
      setDeptSaveError(null);
      setDeptSaveSuccess(false);

      const deptRoles = roleList.filter(
        (r) => r.departmentCode === targetDept.code && r.code !== 'SUPER_ADMIN',
      );
      const targetRole =
        (preferredRoleCode ? deptRoles.find((r) => r.code === preferredRoleCode) : undefined) ??
        deptRoles.find((r) => r.code === targetDept.defaultRoleCode) ??
        deptRoles[0];
      syncRoleForm(targetRole);
    },
    [syncRoleForm],
  );

  const refreshControllerRef = useRef<AbortController | null>(null);

  const fetchCatalogs = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return null;
      const [deptsRes, rolesRes, permsRes] = await Promise.all([
        fetchDepartmentsCatalogApi(accessToken, i18n.language, signal),
        fetchRolesCatalogApi(accessToken, i18n.language, signal),
        fetchPermissionsCatalogApi(accessToken, i18n.language, signal),
      ]);
      return { deptsRes, rolesRes, permsRes };
    },
    [accessToken, i18n.language],
  );

  const applyCatalogs = useCallback(
    (
      bundle: Awaited<ReturnType<typeof fetchCatalogs>>,
      preferredDeptCode?: string,
      preferredRoleCode?: string,
    ) => {
      if (!bundle) return;
      const { deptsRes, rolesRes, permsRes } = bundle;
      if (deptsRes.status === 401 || rolesRes.status === 401 || permsRes.status === 401) {
        notifyTerminalAdminUnauthorized();
        return;
      }
      if (!deptsRes.ok || !rolesRes.ok || !permsRes.ok) {
        setLoadError(
          !deptsRes.ok
            ? resolveApiErrorMessage(deptsRes, (k) => t(k))
            : !rolesRes.ok
              ? resolveApiErrorMessage(rolesRes, (k) => t(k))
              : resolveApiErrorMessage(permsRes, (k) => t(k)),
        );
        setIsLoading(false);
        return;
      }
      const nextDepts = sortDepartmentsDeterministically(deptsRes.data ?? []);
      const nextRoles = rolesRes.data ?? [];
      setDepartments(nextDepts);
      setRoles(nextRoles);
      setPermissions(permsRes.data?.permissions ?? []);
      syncSelection(
        preferredDeptCode ?? selectedDeptCode,
        nextDepts,
        nextRoles,
        preferredRoleCode ?? selectedRoleCode,
      );
      setLoadError(null);
      setIsLoading(false);
    },
    [selectedDeptCode, selectedRoleCode, syncSelection, t],
  );

  const reloadCatalogs = useCallback(
    async (options?: {
      showLoading?: boolean;
      preferredDeptCode?: string;
      preferredRoleCode?: string;
    }) => {
      if (!accessToken) return;
      refreshControllerRef.current?.abort();
      const controller = new AbortController();
      refreshControllerRef.current = controller;
      if (options?.showLoading) {
        setIsLoading(true);
        setLoadError(null);
      }
      try {
        const bundle = await fetchCatalogs(controller.signal);
        if (!controller.signal.aborted) {
          applyCatalogs(bundle, options?.preferredDeptCode, options?.preferredRoleCode);
        }
      } catch (err) {
        if (!controller.signal.aborted && !(err instanceof DOMException && err.name === 'AbortError')) {
          setLoadError(t('common:errors.unexpected'));
          setIsLoading(false);
        }
      }
    },
    [accessToken, applyCatalogs, fetchCatalogs, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchCatalogs(controller.signal)
      .then((bundle) => {
        if (!controller.signal.aborted) {
          applyCatalogs(bundle);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && !(err instanceof DOMException && err.name === 'AbortError')) {
          setLoadError(t('common:errors.unexpected'));
          setIsLoading(false);
        }
      });
    return () => {
      controller.abort();
      refreshControllerRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, i18n.language]);

  const selectedDept = useMemo(
    () => departments.find((d) => d.code === selectedDeptCode) ?? null,
    [departments, selectedDeptCode],
  );

  const rolesInSelectedDept = useMemo(
    () => roles.filter((r) => r.departmentCode === selectedDeptCode && r.code !== 'SUPER_ADMIN'),
    [roles, selectedDeptCode],
  );

  const selectedRole = useMemo(
    () => rolesInSelectedDept.find((r) => r.code === selectedRoleCode) ?? null,
    [rolesInSelectedDept, selectedRoleCode],
  );

  const handleSaveDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedDept || !canManage || isSavingDept) return;

    if (!deptNameAr.trim() || !deptNameEn.trim()) {
      setDeptSaveError(t('admin:departments.validationRequired'));
      return;
    }

    const defaultRole = roles.find((r) => r.code === selectedDept.defaultRoleCode);

    setDeptSaveError(null);
    setDeptSaveSuccess(false);
    setIsSavingDept(true);

    const res = await updateDepartmentApi(accessToken, i18n.language, selectedDept.code, {
      nameAr: deptNameAr.trim(),
      nameEn: deptNameEn.trim(),
      isActive: selectedDept.code === 'EXECUTIVE' ? true : deptActive,
      defaultRoleNameAr: defaultRole?.nameAr ?? selectedDept.defaultRoleNameAr,
      defaultRoleNameEn: defaultRole?.nameEn ?? selectedDept.defaultRoleNameEn,
      permissionCodes: defaultRole?.permissionCodes ?? [],
      rowVersion: selectedDept.rowVersion,
    });

    setIsSavingDept(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok) {
      setDeptSaveError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    await reloadCatalogs({
      preferredDeptCode: selectedDept.code,
      preferredRoleCode: selectedRoleCode,
    });
    setDeptSaveSuccess(true);
  };

  const handleSaveRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedDept || !selectedRole || !canManage || isSavingRole) return;

    if (!roleNameAr.trim() || !roleNameEn.trim()) {
      setRoleSaveError(t('admin:departments.validationRequired'));
      return;
    }

    setRoleSaveError(null);
    setRoleSaveSuccess(false);
    setIsSavingRole(true);

    const res = await updateRoleApi(accessToken, i18n.language, selectedRole.code, {
      nameAr: roleNameAr.trim(),
      nameEn: roleNameEn.trim(),
      isActive: selectedRole.isSystem ? true : roleActive,
      permissionCodes: roleDraftPerms,
      rowVersion: selectedRole.rowVersion,
    });

    setIsSavingRole(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok) {
      setRoleSaveError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    await reloadCatalogs({
      preferredDeptCode: selectedDept.code,
      preferredRoleCode: selectedRole.code,
    });
    setRoleSaveSuccess(true);
  };

  const handleCreateDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canManage || isCreatingDept) return;

    if (
      !newDeptNameAr.trim() ||
      !newDeptNameEn.trim() ||
      !newDeptRoleNameAr.trim() ||
      !newDeptRoleNameEn.trim()
    ) {
      setCreateDeptError(t('admin:departments.validationRequired'));
      return;
    }

    setCreateDeptError(null);
    setIsCreatingDept(true);

    const res = await createDepartmentApi(accessToken, i18n.language, {
      nameAr: newDeptNameAr.trim(),
      nameEn: newDeptNameEn.trim(),
      defaultRoleNameAr: newDeptRoleNameAr.trim(),
      defaultRoleNameEn: newDeptRoleNameEn.trim(),
      permissionCodes: newDeptPerms,
    });

    setIsCreatingDept(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
      setCreateDeptError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    const createdCode = res.data.code;
    setIsCreateDeptOpen(false);
    setNewDeptNameAr('');
    setNewDeptNameEn('');
    setNewDeptRoleNameAr('');
    setNewDeptRoleNameEn('');
    setNewDeptPerms([]);
    await reloadCatalogs({ preferredDeptCode: createdCode });
  };

  const handleCreateRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedDept || !canManage || isCreatingRole) return;

    if (!newRoleNameAr.trim() || !newRoleNameEn.trim()) {
      setCreateRoleError(t('admin:departments.validationRequired'));
      return;
    }

    setCreateRoleError(null);
    setIsCreatingRole(true);

    const res = await createRoleApi(accessToken, i18n.language, {
      departmentCode: selectedDept.code,
      nameAr: newRoleNameAr.trim(),
      nameEn: newRoleNameEn.trim(),
      permissionCodes: newRolePerms,
    });

    setIsCreatingRole(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (!res.ok || !res.data) {
      setCreateRoleError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    const createdRoleCode = res.data.code;
    setIsCreateRoleOpen(false);
    setNewRoleNameAr('');
    setNewRoleNameEn('');
    setNewRolePerms([]);
    await reloadCatalogs({
      preferredDeptCode: selectedDept.code,
      preferredRoleCode: createdRoleCode,
    });
  };

  const isExecutiveDept = selectedDept?.code === 'EXECUTIVE';

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:nav.groups.internalTeam')}
          </p>
          <h1 className="mt-1 text-[22px] font-bold text-[#14213D] sm:text-[24px] dark:text-[#F1F5F9]">
            {t('admin:nav.departments')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void reloadCatalogs({ showLoading: true })}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:staff.refreshBtn')}</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setCreateDeptError(null);
                setIsCreateDeptOpen(true);
              }}
              className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('admin:departments.addBtn')}</span>
            </button>
          )}
        </div>
      </header>

      {isLoading ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('admin:roles.loading')}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13.5px] font-bold text-[#B91C1C] dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void reloadCatalogs({ showLoading: true })}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3.5 py-1.5 text-[12.5px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] dark:border-[#991B1B] dark:bg-[#1E293B] dark:text-[#FCA5A5] dark:hover:bg-[#334155]"
          >
            <AppIcon name="refreshCw" size="xs" />
            <span>{t('admin:staff.retryBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Department Tabs (MonsterASP Light & Dark) */}
          <div
            role="tablist"
            aria-label={t('admin:nav.departments')}
            className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]"
          >
            {departments.map((dept) => {
              const isSelected = dept.code === selectedDeptCode;
              const deptRolesCount = roles.filter(
                (r) => r.departmentCode === dept.code && r.code !== 'SUPER_ADMIN',
              ).length;
              return (
                <button
                  key={dept.code}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => syncSelection(dept.code, departments, roles)}
                  className={[
                    'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                    isSelected
                      ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                  ].join(' ')}
                >
                  <span>{isAr ? dept.nameAr : dept.nameEn}</span>
                  {!dept.isActive && (
                    <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-bold text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300">
                      {t('admin:departments.inactiveBadge')}
                    </span>
                  )}
                  <span
                    dir="ltr"
                    className="rounded-full bg-[#FFFFFF]/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#64748B] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]"
                  >
                    {deptRolesCount}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedDept && (
            <div className="space-y-4">
              {/* Workspace Tab Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('roles')}
                    className={[
                      'inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                      workspaceTab === 'roles'
                        ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                    ].join(' ')}
                  >
                    <span>{t('admin:departments.rolesSectionTitle')}</span>
                    <span
                      dir="ltr"
                      className="rounded-full bg-[#FFFFFF]/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#64748B] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]"
                    >
                      {rolesInSelectedDept.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('settings')}
                    className={[
                      'inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                      workspaceTab === 'settings'
                        ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                    ].join(' ')}
                  >
                    <span>{t('admin:staff.detail.meta.department')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {isAr ? selectedDept.nameAr : selectedDept.nameEn}
                  </span>

                  {workspaceTab === 'roles' && canManage && !isExecutiveDept && (
                    <button
                      type="button"
                      onClick={() => {
                        setCreateRoleError(null);
                        setNewRoleNameAr('');
                        setNewRoleNameEn('');
                        setNewRolePerms([]);
                        setIsCreateRoleOpen(true);
                      }}
                      className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#14B8A6] px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                    >
                      <AppIcon name="plus" size="xs" />
                      <span>{t('admin:departments.addRoleBtn')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Department Metadata Card */}
              {workspaceTab === 'settings' && (
              <form
                onSubmit={handleSaveDepartment}
                noValidate
                className="space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5 dark:border-[#334155]">
                  <h2 className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {isAr ? selectedDept.nameAr : selectedDept.nameEn}
                  </h2>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[12.5px] font-bold text-[#475569] dark:text-[#94A3B8]">
                      {deptActive
                        ? t('admin:departments.activeLabel')
                        : t('admin:departments.inactiveBadge')}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={deptActive}
                      disabled={!canManage || isExecutiveDept}
                      onClick={() => {
                        setDeptActive((prev) => !prev);
                        setDeptSaveSuccess(false);
                      }}
                      className={[
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-55',
                        deptActive ? 'bg-[#14B8A6]' : 'bg-[#CBD5E1] dark:bg-[#475569]',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden="true"
                        className={[
                          'inline-block h-5 w-5 rounded-full bg-[#FFFFFF] transition-transform',
                          deptActive
                            ? isAr
                              ? '-translate-x-5'
                              : 'translate-x-5'
                            : 'translate-x-0',
                        ].join(' ')}
                      />
                    </button>
                  </div>
                </div>

                {deptSaveError && (
                  <div
                    role="alert"
                    className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    {deptSaveError}
                  </div>
                )}

                {deptSaveSuccess && (
                  <div className="flex items-center gap-2 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-[13px] font-bold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <AppIcon name="checkCircle" size="sm" />
                    <span>{t('admin:departments.savedBanner')}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                      {t('admin:departments.fields.nameAr')}
                      <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      disabled={!canManage}
                      value={deptNameAr}
                      onFocus={() => setDeptSaveError(null)}
                      onChange={(e) => {
                        setDeptNameAr(e.target.value);
                        setDeptSaveError(null);
                        setDeptSaveSuccess(false);
                      }}
                      className="admin-input min-h-[40px] px-3 text-[13.5px] disabled:opacity-65"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                      {t('admin:departments.fields.nameEn')}
                      <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={100}
                      disabled={!canManage}
                      value={deptNameEn}
                      onFocus={() => setDeptSaveError(null)}
                      onChange={(e) => {
                        setDeptNameEn(e.target.value);
                        setDeptSaveError(null);
                        setDeptSaveSuccess(false);
                      }}
                      className="admin-input min-h-[40px] px-3 text-[13.5px] disabled:opacity-65"
                    />
                  </div>
                </div>

                {canManage && (
                  <div className="flex justify-end border-t border-[#E2E8F0] pt-3.5 dark:border-[#334155]">
                    <button
                      type="submit"
                      disabled={isSavingDept}
                      className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-60 dark:bg-[#4F46E5] dark:hover:bg-[#4338CA]"
                    >
                      <AppIcon name="save" size="sm" />
                      <span>
                        {isSavingDept
                          ? t('admin:staff.actions.saving')
                          : t('admin:departments.saveBtn')}
                      </span>
                    </button>
                  </div>
                )}
              </form>
              )}

              {/* Approved Roles inside Selected Department */}
              {workspaceTab === 'roles' && (
              <section className="space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
                {/* Role Selector Pills + Hint */}
                <div className="space-y-2.5 border-b border-[#E2E8F0] pb-3.5 dark:border-[#334155]">
                  <div className="flex flex-wrap items-center gap-2" role="tablist">
                    {rolesInSelectedDept.map((role) => {
                      const isSelectedRole = role.code === selectedRoleCode;
                      return (
                        <button
                          key={role.code}
                          type="button"
                          role="tab"
                          aria-selected={isSelectedRole}
                          onClick={() => syncRoleForm(role)}
                          className={[
                            'inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
                            isSelectedRole
                              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#14213D] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                          ].join(' ')}
                        >
                          <span>{isAr ? role.nameAr : role.nameEn}</span>
                          {!role.isActive && (
                            <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-bold text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300">
                              {t('admin:departments.inactiveBadge')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                    {isExecutiveDept
                      ? t('admin:departments.executiveRolesLockedHint')
                      : t('admin:departments.executivePermsIsolatedHint')}
                  </p>
                </div>

                {selectedRole && (
                  <form onSubmit={handleSaveRole} noValidate className="space-y-4">
                    {roleSaveError && (
                      <div
                        role="alert"
                        className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                      >
                        {roleSaveError}
                      </div>
                    )}

                    {roleSaveSuccess && (
                      <div className="flex items-center gap-2 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-[13px] font-bold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <AppIcon name="checkCircle" size="sm" />
                        <span>{t('admin:departments.savedRoleBanner')}</span>
                      </div>
                    )}

                    {/* Compact Role Identity & Active Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]/60">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="rounded bg-[#E2E8F0] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]"
                        >
                          {selectedRole.code}
                        </span>
                        {selectedRole.isSystem && (
                          <span className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11px] font-bold text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]">
                            {t('admin:departments.systemRoleProtectedBadge')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-[12.5px] font-bold text-[#475569] dark:text-[#94A3B8]">
                          {t('admin:departments.roleActiveLabel')}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={roleActive}
                          disabled={!canManage || selectedRole.isSystem}
                          onClick={() => {
                            setRoleActive((prev) => !prev);
                            setRoleSaveSuccess(false);
                          }}
                          className={[
                            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-55',
                            roleActive ? 'bg-[#14B8A6]' : 'bg-[#CBD5E1] dark:bg-[#475569]',
                          ].join(' ')}
                        >
                          <span
                            aria-hidden="true"
                            className={[
                              'inline-block h-5 w-5 rounded-full bg-[#FFFFFF] transition-transform',
                              roleActive
                                ? isAr
                                  ? '-translate-x-5'
                                  : 'translate-x-5'
                                : 'translate-x-0',
                            ].join(' ')}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                          {t('admin:departments.fields.roleNameAr')}
                          <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                        </label>
                        <input
                          type="text"
                          maxLength={100}
                          disabled={!canManage}
                          value={roleNameAr}
                          onFocus={() => setRoleSaveError(null)}
                          onChange={(e) => {
                            setRoleNameAr(e.target.value);
                            setRoleSaveError(null);
                            setRoleSaveSuccess(false);
                          }}
                          className="admin-input min-h-[40px] px-3 text-[13.5px] disabled:opacity-65"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                          {t('admin:departments.fields.roleNameEn')}
                          <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          maxLength={100}
                          disabled={!canManage}
                          value={roleNameEn}
                          onFocus={() => setRoleSaveError(null)}
                          onChange={(e) => {
                            setRoleNameEn(e.target.value);
                            setRoleSaveError(null);
                            setRoleSaveSuccess(false);
                          }}
                          className="admin-input min-h-[40px] px-3 text-[13.5px] disabled:opacity-65"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {t('admin:departments.permissionsTitle')}
                        </h4>
                        <span
                          dir="ltr"
                          className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                        >
                          {roleDraftPerms.length}
                        </span>
                      </div>
                      <PermissionSwitchboard
                        permissions={permissions}
                        selectedCodes={roleDraftPerms}
                        targetDepartmentCode={selectedDept.code}
                        viewerIsSuperAdmin
                        mode="department"
                        disabled={!canManage}
                        onToggle={(code) => {
                          setRoleDraftPerms((prev) =>
                            prev.includes(code)
                              ? prev.filter((p) => p !== code)
                              : [...prev, code],
                          );
                          setRoleSaveError(null);
                          setRoleSaveSuccess(false);
                        }}
                        columnsClassName="grid-cols-1 sm:grid-cols-2"
                      />
                    </div>

                    {canManage && (
                      <div className="flex justify-end border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
                        <button
                          type="submit"
                          disabled={isSavingRole}
                          className="inline-flex h-[40px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] px-5 text-[13.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-60 dark:bg-[#4F46E5] dark:hover:bg-[#4338CA]"
                        >
                          <AppIcon name="save" size="sm" />
                          <span>
                            {isSavingRole
                              ? t('admin:staff.actions.saving')
                              : t('admin:departments.saveRoleBtn')}
                          </span>
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create New Department Modal (strictly isolated from EXECUTIVE permissions) */}
      {isCreateDeptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleCreateDepartment}
            noValidate
            className="max-h-[90vh] w-full max-w-[620px] space-y-4 overflow-y-auto rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <h2 className="text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:departments.createModalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateDeptOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>

            {createDeptError && (
              <div
                role="alert"
                className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                {createDeptError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.nameAr')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={newDeptNameAr}
                  onFocus={() => setCreateDeptError(null)}
                  onChange={(e) => {
                    setNewDeptNameAr(e.target.value);
                    setCreateDeptError(null);
                  }}
                  className="admin-input min-h-[42px] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.nameEn')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={100}
                  value={newDeptNameEn}
                  onFocus={() => setCreateDeptError(null)}
                  onChange={(e) => {
                    setNewDeptNameEn(e.target.value);
                    setCreateDeptError(null);
                  }}
                  className="admin-input min-h-[42px] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.roleNameAr')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={newDeptRoleNameAr}
                  onFocus={() => setCreateDeptError(null)}
                  onChange={(e) => {
                    setNewDeptRoleNameAr(e.target.value);
                    setCreateDeptError(null);
                  }}
                  className="admin-input min-h-[42px] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.roleNameEn')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={100}
                  value={newDeptRoleNameEn}
                  onFocus={() => setCreateDeptError(null)}
                  onChange={(e) => {
                    setNewDeptRoleNameEn(e.target.value);
                    setCreateDeptError(null);
                  }}
                  className="admin-input min-h-[42px] px-3 text-[13.5px]"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:departments.permissionsTitle')}
              </h3>
              <PermissionSwitchboard
                permissions={permissions}
                selectedCodes={newDeptPerms}
                targetDepartmentCode="OPERATIONS"
                viewerIsSuperAdmin
                mode="department"
                onToggle={(code) =>
                  setNewDeptPerms((prev) =>
                    prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code],
                  )
                }
                columnsClassName="grid-cols-1 sm:grid-cols-2"
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
              <button
                type="button"
                onClick={() => setIsCreateDeptOpen(false)}
                className="min-h-[42px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
              >
                {t('admin:staff.actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={isCreatingDept}
                className="min-h-[42px] cursor-pointer rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-60"
              >
                {isCreatingDept ? t('admin:staff.actions.saving') : t('admin:departments.createSubmitBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Approved Role Inside Selected Department Modal */}
      {isCreateRoleOpen && selectedDept && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleCreateRole}
            noValidate
            className="max-h-[90vh] w-full max-w-[580px] space-y-4 overflow-y-auto rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <h2 className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                <span>{t('admin:departments.createRoleModalTitle')}</span>
                <span className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[12.5px] font-bold text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]">
                  ({isAr ? selectedDept.nameAr : selectedDept.nameEn})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateRoleOpen(false)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>

            {createRoleError && (
              <div
                role="alert"
                className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-bold text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                {createRoleError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.roleNameAr')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={newRoleNameAr}
                  onFocus={() => setCreateRoleError(null)}
                  onChange={(e) => {
                    setNewRoleNameAr(e.target.value);
                    setCreateRoleError(null);
                  }}
                  className="admin-input min-h-[40px] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:departments.fields.roleNameEn')}
                  <span className="text-[#DC2626] dark:text-rose-400"> *</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={100}
                  value={newRoleNameEn}
                  onFocus={() => setCreateRoleError(null)}
                  onChange={(e) => {
                    setNewRoleNameEn(e.target.value);
                    setCreateRoleError(null);
                  }}
                  className="admin-input min-h-[40px] px-3 text-[13.5px]"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('admin:departments.permissionsTitle')}
                </h3>
                <span
                  dir="ltr"
                  className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                >
                  {newRolePerms.length}
                </span>
              </div>
              <PermissionSwitchboard
                permissions={permissions}
                selectedCodes={newRolePerms}
                targetDepartmentCode={selectedDept.code}
                viewerIsSuperAdmin
                mode="department"
                onToggle={(code) =>
                  setNewRolePerms((prev) =>
                    prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code],
                  )
                }
                columnsClassName="grid-cols-1 sm:grid-cols-2"
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
              <button
                type="button"
                onClick={() => setIsCreateRoleOpen(false)}
                className="inline-flex h-[40px] cursor-pointer items-center rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
              >
                {t('admin:staff.actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={isCreatingRole}
                className="inline-flex h-[40px] cursor-pointer items-center rounded-[6px] bg-[#0054A6] px-5 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-60 dark:bg-[#4F46E5] dark:hover:bg-[#4338CA]"
              >
                {isCreatingRole ? t('admin:staff.actions.saving') : t('admin:departments.createRoleSubmitBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
