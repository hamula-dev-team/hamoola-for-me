import { type FormEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { DepartmentCode } from '../../../shared/admin/types.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeKey } from '../../../shared/hooks/useEscapeKey.ts';
import {
  type StaffDepartmentCatalogDto,
  type StaffDetailDto,
  type StaffPermissionCatalogDto,
  type StaffRoleCatalogDto,
  createAdminStaffApi,
} from '../api/staffApi.ts';
import { resolveApiErrorMessage } from '../domain/staffAccess.ts';
import {
  type StaffFormField,
  type StaffValidationError,
  validateCreateStaffSequential,
} from '../schemas/staffValidation.ts';

interface AddStaffDrawerProps {
  isOpen: boolean;
  accessToken: string;
  departments: StaffDepartmentCatalogDto[];
  roles: StaffRoleCatalogDto[];
  permissions: StaffPermissionCatalogDto[];
  initialDepartmentCode?: DepartmentCode;
  onClose: () => void;
  onUnauthorized: () => void;
  onCreated: (created: StaffDetailDto) => void;
}

export function AddStaffDrawer({
  isOpen,
  accessToken,
  departments,
  roles,
  permissions: _permissions,
  initialDepartmentCode,
  onClose,
  onUnauthorized,
  onCreated,
}: AddStaffDrawerProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  useActiveWorkScope(isOpen, 'add-staff-drawer');
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const isAr = !i18n.language.startsWith('en');

  const activeDepartments = useMemo(
    () =>
      departments.filter(
        (d) => d.isActive && (isSuperAdmin || d.code !== 'EXECUTIVE'),
      ),
    [departments, isSuperAdmin],
  );

  const [fullNameAr, setFullNameAr] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailInputUnlocked, setEmailInputUnlocked] = useState(false);
  const [passwordInputUnlocked, setPasswordInputUnlocked] = useState(false);
  const [departmentCode, setDepartmentCode] = useState<DepartmentCode>(
    () => initialDepartmentCode ?? activeDepartments[0]?.code ?? 'VERIFICATION',
  );
  const [roleCode, setRoleCode] = useState<string>(() => {
    const initDept = initialDepartmentCode ?? activeDepartments[0]?.code ?? 'VERIFICATION';
    const matching = roles.filter(
      (r) => r.isActive && r.departmentCode === initDept && r.code !== 'SUPER_ADMIN',
    );
    const deptObj = activeDepartments.find((d) => d.code === initDept);
    if (deptObj && matching.some((r) => r.code === deptObj.defaultRoleCode)) {
      return deptObj.defaultRoleCode;
    }
    return matching[0]?.code ?? '';
  });
  const [auditReason, setAuditReason] = useState('');

  const [activeError, setActiveError] = useState<StaffValidationError | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeKey(isOpen && !isSubmitting, onClose);

  const fieldRefs = useRef<Partial<Record<StaffFormField, HTMLElement | null>>>({});
  const registerRef = (field: StaffFormField) => (el: HTMLElement | null) => {
    fieldRefs.current[field] = el;
  };

  const selectedDepartment = useMemo(
    () => activeDepartments.find((d) => d.code === departmentCode) ?? null,
    [activeDepartments, departmentCode],
  );

  const departmentRoles = useMemo(
    () =>
      roles.filter(
        (r) => r.isActive && r.departmentCode === departmentCode && r.code !== 'SUPER_ADMIN',
      ),
    [departmentCode, roles],
  );

  const effectiveRoleCode = useMemo(() => {
    if (roleCode && departmentRoles.some((r) => r.code === roleCode)) {
      return roleCode;
    }
    if (
      selectedDepartment &&
      departmentRoles.some((r) => r.code === selectedDepartment.defaultRoleCode)
    ) {
      return selectedDepartment.defaultRoleCode;
    }
    return departmentRoles[0]?.code ?? '';
  }, [departmentRoles, roleCode, selectedDepartment]);

  if (!isOpen) {
    return null;
  }

  const clearErrorIfMatching = (field: StaffFormField) => {
    setServerError(null);
    setActiveError((prev) => (prev?.field === field ? null : prev));
  };

  const handleDepartmentChange = (nextDept: DepartmentCode) => {
    setDepartmentCode(nextDept);
    const nextMatchingRoles = roles.filter(
      (r) => r.isActive && r.departmentCode === nextDept && r.code !== 'SUPER_ADMIN',
    );
    const nextDeptObj = activeDepartments.find((d) => d.code === nextDept);
    const nextRole =
      nextDeptObj && nextMatchingRoles.some((r) => r.code === nextDeptObj.defaultRoleCode)
        ? nextDeptObj.defaultRoleCode
        : nextMatchingRoles[0]?.code ?? '';
    setRoleCode(nextRole);
    clearErrorIfMatching('departmentCode');
  };

  const scrollToField = (field: StaffFormField) => {
    const target = fieldRefs.current[field];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const validation = validateCreateStaffSequential({
      fullNameAr,
      fullNameEn,
      email,
      departmentCode,
      initialPassword,
      auditReason,
    });

    if (validation) {
      setActiveError(validation);
      scrollToField(validation.field);
      return;
    }

    setActiveError(null);
    setIsSubmitting(true);

    const res = await createAdminStaffApi(accessToken, i18n.language, {
      fullNameAr: fullNameAr.trim(),
      fullNameEn: fullNameEn.trim(),
      email: email.trim(),
      departmentCode,
      roleCode: effectiveRoleCode || undefined,
      initialPassword,
      directPermissionCodes: [],
      auditReason: auditReason.trim(),
    });

    setIsSubmitting(false);

    if (res.status === 401) {
      onUnauthorized();
      return;
    }

    if (res.ok && res.data) {
      onCreated(res.data);
      return;
    }

    setServerError(resolveApiErrorMessage(res, (k) => t(k)));
  };

  const renderFieldError = (field: StaffFormField) => {
    if (activeError?.field !== field) {
      return null;
    }
    return (
      <p role="alert" className="mt-1.5 text-[12.5px] font-bold text-[#DC2626]">
        {t(activeError.messageKey, activeError.messageParams ?? {})}
      </p>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-staff-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
    >
      <div className="flex h-full w-full max-w-[600px] flex-col border-s border-[#E2E8F0] bg-[#FFFFFF] shadow-xl">
        {/* Drawer Header */}
        <header className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2
              id="add-staff-drawer-title"
              className="text-[18px] font-bold text-[#14213D]"
            >
              {t('admin:staff.createDrawer.title')}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {t('admin:staff.createDrawer.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('admin:staff.actions.cancel')}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </header>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} noValidate autoComplete="off" className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-bold text-[#B91C1C]"
            >
              <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Arabic + English Full Names */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-create-name-ar" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
                {t('admin:staff.createDrawer.fullNameArLabel')}
              </label>
              <input
                ref={registerRef('fullNameAr')}
                id="staff-create-name-ar"
                type="text"
                value={fullNameAr}
                onFocus={() => clearErrorIfMatching('fullNameAr')}
                onChange={(e) => {
                  setFullNameAr(e.target.value);
                  clearErrorIfMatching('fullNameAr');
                }}
                placeholder={t('admin:staff.createDrawer.fullNameArPlaceholder')}
                className="admin-input min-h-[44px]"
              />
              {renderFieldError('fullNameAr')}
            </div>

            <div>
              <label htmlFor="staff-create-name-en" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
                {t('admin:staff.createDrawer.fullNameEnLabel')}
              </label>
              <input
                ref={registerRef('fullNameEn')}
                id="staff-create-name-en"
                type="text"
                dir="ltr"
                value={fullNameEn}
                onFocus={() => clearErrorIfMatching('fullNameEn')}
                onChange={(e) => {
                  setFullNameEn(e.target.value);
                  clearErrorIfMatching('fullNameEn');
                }}
                placeholder={t('admin:staff.createDrawer.fullNameEnPlaceholder')}
                className="admin-input min-h-[44px]"
              />
              {renderFieldError('fullNameEn')}
            </div>
          </div>

          {/* Email + Department */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-create-email" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
                {t('admin:staff.createDrawer.emailLabel')}
              </label>
              <input
                ref={registerRef('email')}
                id="staff-create-email"
                name="staff-create-email-field"
                type="email"
                dir="ltr"
                autoComplete="off"
                readOnly={!emailInputUnlocked}
                data-lpignore="true"
                data-1p-ignore="true"
                value={email}
                onPointerDown={() => setEmailInputUnlocked(true)}
                onFocus={() => {
                  setEmailInputUnlocked(true);
                  clearErrorIfMatching('email');
                }}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrorIfMatching('email');
                }}
                placeholder={t('admin:staff.createDrawer.emailPlaceholder')}
                className="admin-input min-h-[44px] font-mono text-[13px]"
              />
              {renderFieldError('email')}
            </div>

            <div>
              <label htmlFor="staff-create-dept" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
                {t('admin:staff.createDrawer.departmentLabel')}
              </label>
              <select
                ref={registerRef('departmentCode')}
                id="staff-create-dept"
                value={departmentCode}
                onFocus={() => clearErrorIfMatching('departmentCode')}
                onChange={(e) => handleDepartmentChange(e.target.value as DepartmentCode)}
                className="admin-input min-h-[44px]"
              >
                {activeDepartments.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {isAr ? dept.nameAr : dept.nameEn}
                  </option>
                ))}
              </select>
              {renderFieldError('departmentCode')}
            </div>
          </div>

          {/* Initial Password */}
          <div>
            <label htmlFor="staff-create-password" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
              {t('admin:staff.createDrawer.passwordLabel')}
            </label>
            <div className="relative">
              <input
                ref={registerRef('initialPassword')}
                id="staff-create-password"
                name="staff-create-password-field"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                readOnly={!passwordInputUnlocked}
                data-lpignore="true"
                data-1p-ignore="true"
                value={initialPassword}
                onPointerDown={() => setPasswordInputUnlocked(true)}
                onFocus={() => {
                  setPasswordInputUnlocked(true);
                  clearErrorIfMatching('initialPassword');
                }}
                onChange={(e) => {
                  setInitialPassword(e.target.value);
                  clearErrorIfMatching('initialPassword');
                }}
                placeholder={t('admin:staff.createDrawer.passwordPlaceholder')}
                className="admin-input min-h-[44px] pe-12 ps-3.5 font-mono text-[13px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? t('admin:staff.createDrawer.hidePassword')
                    : t('admin:staff.createDrawer.showPassword')
                }
                className="absolute inset-y-0 end-1.5 my-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
              </button>
            </div>
            {renderFieldError('initialPassword')}
          </div>

          {/* Approved Role Selector inside Department */}
          <div>
            <label htmlFor="staff-create-role" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
              {t('admin:staff.createDrawer.roleSelectLabel')}
            </label>
            {departmentRoles.length > 0 ? (
              <select
                id="staff-create-role"
                value={effectiveRoleCode}
                onChange={(e) => {
                  setRoleCode(e.target.value);
                  setServerError(null);
                }}
                className="admin-input min-h-[44px]"
              >
                {departmentRoles.map((role) => (
                  <option key={role.code} value={role.code}>
                    {isAr ? role.nameAr : role.nameEn}
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-[6px] border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-2.5 text-[12.5px] font-bold text-[#92400E]">
                {t('admin:staff.createDrawer.noRolesForDepartment')}
              </p>
            )}
          </div>

          {/* Audit Reason */}
          <div>
            <label htmlFor="staff-create-reason" className="mb-1.5 block text-[13px] font-bold text-[#14213D]">
              {t('admin:staff.createDrawer.auditReasonLabel')}
            </label>
            <textarea
              ref={registerRef('auditReason')}
              id="staff-create-reason"
              rows={2}
              value={auditReason}
              onFocus={() => clearErrorIfMatching('auditReason')}
              onChange={(e) => {
                setAuditReason(e.target.value);
                clearErrorIfMatching('auditReason');
              }}
              placeholder={t('admin:staff.createDrawer.auditReasonPlaceholder')}
              className="admin-input min-h-[76px] py-2.5"
            />
            {renderFieldError('auditReason')}
          </div>

          {/* Sticky Action Footer inside Form */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-bold text-[#475569] hover:bg-[#F8FAFC]"
            >
              {t('admin:staff.actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13.5px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AppIcon name="plus" size="sm" />
              <span>
                {isSubmitting
                  ? t('admin:staff.actions.saving')
                  : t('admin:staff.createDrawer.submitBtn')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
