import { type FormEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type StaffDepartmentCatalogDto,
  type StaffDetailDto,
  type StaffPermissionCatalogDto,
  type StaffPermissionDependencyDto,
  type StaffRoleCatalogDto,
  createAdminStaffApi,
} from '../api/staffApi.ts';
import {
  buildPermissionNameMap,
  resolveApiErrorMessage,
  summarizeDepartmentRoleAccess,
} from '../domain/staffAccess.ts';
import { DepartmentAccessPreview } from './DepartmentAccessPreview.tsx';
import { DepartmentExtraPermissionsSection } from './DepartmentExtraPermissionsSection.tsx';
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
  dependencies: StaffPermissionDependencyDto[];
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
  permissions,
  dependencies,
  initialDepartmentCode,
  onClose,
  onUnauthorized,
  onCreated,
}: AddStaffDrawerProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isAr = !i18n.language.startsWith('en');

  const activeDepartments = useMemo(() => departments.filter((d) => d.isActive), [departments]);

  const [fullNameAr, setFullNameAr] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [jobTitleAr, setJobTitleAr] = useState('');
  const [jobTitleEn, setJobTitleEn] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [departmentCode, setDepartmentCode] = useState<DepartmentCode>(
    () => initialDepartmentCode ?? activeDepartments[0]?.code ?? 'VERIFICATION',
  );
  const [directPermissionCodes, setDirectPermissionCodes] = useState<PermissionCode[]>([]);
  const [auditReason, setAuditReason] = useState('');

  const [activeError, setActiveError] = useState<StaffValidationError | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fieldRefs = useRef<Partial<Record<StaffFormField, HTMLElement | null>>>({});
  const registerRef = (field: StaffFormField) => (el: HTMLElement | null) => {
    fieldRefs.current[field] = el;
  };

  const selectedDepartment = useMemo(
    () => activeDepartments.find((d) => d.code === departmentCode) ?? null,
    [activeDepartments, departmentCode],
  );

  const accessSummary = useMemo(
    () =>
      summarizeDepartmentRoleAccess({
        departmentCode,
        departments: activeDepartments,
        roles,
        permissions,
        dependencies,
        directPermissionCodes,
      }),
    [activeDepartments, departmentCode, dependencies, directPermissionCodes, permissions, roles],
  );

  const permissionNameMap = useMemo(
    () => buildPermissionNameMap(permissions, isAr),
    [isAr, permissions],
  );

  if (!isOpen) {
    return null;
  }

  const clearErrorIfMatching = (field: StaffFormField) => {
    setServerError(null);
    setActiveError((prev) => (prev?.field === field ? null : prev));
  };

  const handleDepartmentChange = (nextDept: DepartmentCode) => {
    setDepartmentCode(nextDept);
    // Keep only non-inherited extra permissions belonging strictly to the newly selected department.
    const nextSummary = summarizeDepartmentRoleAccess({
      departmentCode: nextDept,
      departments: activeDepartments,
      roles,
      permissions,
      dependencies,
      directPermissionCodes: [],
    });
    const allowedExtraCodes = new Set(
      nextSummary.availableExtraPermissions.map((p) => p.code),
    );
    setDirectPermissionCodes((prev) => prev.filter((code) => allowedExtraCodes.has(code)));
    clearErrorIfMatching('departmentCode');
  };

  const toggleDirectPermission = (code: PermissionCode) => {
    setDirectPermissionCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    setServerError(null);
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
      jobTitleAr,
      jobTitleEn,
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
      jobTitleAr: jobTitleAr.trim(),
      jobTitleEn: jobTitleEn.trim(),
      email: email.trim(),
      departmentCode,
      initialPassword,
      directPermissionCodes,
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
              className="text-[18px] font-bold text-[#0F172A]"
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
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </header>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-bold text-[#B91C1C]"
            >
              <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Arabic + English Full Names */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-create-name-ar" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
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
              <label htmlFor="staff-create-name-en" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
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

          {/* Arabic + English Job Titles */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-create-title-ar" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
                {t('admin:staff.createDrawer.jobTitleArLabel')}
              </label>
              <input
                ref={registerRef('jobTitleAr')}
                id="staff-create-title-ar"
                type="text"
                value={jobTitleAr}
                onFocus={() => clearErrorIfMatching('jobTitleAr')}
                onChange={(e) => {
                  setJobTitleAr(e.target.value);
                  clearErrorIfMatching('jobTitleAr');
                }}
                placeholder={t('admin:staff.createDrawer.jobTitleArPlaceholder')}
                className="admin-input min-h-[44px]"
              />
              {renderFieldError('jobTitleAr')}
            </div>

            <div>
              <label htmlFor="staff-create-title-en" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
                {t('admin:staff.createDrawer.jobTitleEnLabel')}
              </label>
              <input
                ref={registerRef('jobTitleEn')}
                id="staff-create-title-en"
                type="text"
                dir="ltr"
                value={jobTitleEn}
                onFocus={() => clearErrorIfMatching('jobTitleEn')}
                onChange={(e) => {
                  setJobTitleEn(e.target.value);
                  clearErrorIfMatching('jobTitleEn');
                }}
                placeholder={t('admin:staff.createDrawer.jobTitleEnPlaceholder')}
                className="admin-input min-h-[44px]"
              />
              {renderFieldError('jobTitleEn')}
            </div>
          </div>

          {/* Email + Department */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-create-email" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
                {t('admin:staff.createDrawer.emailLabel')}
              </label>
              <input
                ref={registerRef('email')}
                id="staff-create-email"
                type="email"
                dir="ltr"
                value={email}
                onFocus={() => clearErrorIfMatching('email')}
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
              <label htmlFor="staff-create-dept" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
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
            <label htmlFor="staff-create-password" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
              {t('admin:staff.createDrawer.passwordLabel')}
            </label>
            <div className="relative">
              <input
                ref={registerRef('initialPassword')}
                id="staff-create-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                value={initialPassword}
                onFocus={() => clearErrorIfMatching('initialPassword')}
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

          {/* Automatic Department Role + Included Permissions Preview */}
          <DepartmentAccessPreview
            departmentCode={departmentCode}
            departments={activeDepartments}
            roleName={
              selectedDepartment
                ? isAr
                  ? selectedDepartment.defaultRoleNameAr
                  : selectedDepartment.defaultRoleNameEn
                : '—'
            }
            includedPermissions={accessSummary.includedPermissions}
            singleColumn
          />

          {/* Optional Direct Permissions Scoped Strictly to Selected Department */}
          <DepartmentExtraPermissionsSection
            summary={accessSummary}
            directPermissionCodes={directPermissionCodes}
            permissionNameMap={permissionNameMap}
            onTogglePermission={toggleDirectPermission}
          />

          {/* Audit Reason */}
          <div>
            <label htmlFor="staff-create-reason" className="mb-1.5 block text-[13px] font-bold text-[#0F172A]">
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
              className="min-h-[44px] cursor-pointer rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-bold text-[#475569] hover:bg-[#F8FAFC]"
            >
              {t('admin:staff.actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-5 py-2 text-[13.5px] font-bold text-[#FFFFFF] hover:bg-[#3730A3] disabled:cursor-not-allowed disabled:opacity-60"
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
