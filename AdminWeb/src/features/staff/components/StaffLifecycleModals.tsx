import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { EmploymentStatus } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  type StaffDetailDto,
  changeAdminStaffStatusApi,
  resetAdminStaffPasswordApi,
  unlockAdminStaffApi,
} from '../api/staffApi.ts';
import { resolveApiErrorMessage } from '../domain/staffAccess.ts';
import {
  type StaffFormField,
  type StaffValidationError,
  validateChangeStatusSequential,
  validateResetPasswordSequential,
  validateUnlockStaffSequential,
} from '../schemas/staffValidation.ts';

export type LifecycleModalKind = 'status' | 'resetPassword' | 'unlock' | null;

const TARGET_STATUSES: readonly EmploymentStatus[] = [
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'TERMINATED',
];

interface StaffLifecycleModalsProps {
  modalKind: LifecycleModalKind;
  staff: StaffDetailDto;
  accessToken: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onUpdated: (updated: StaffDetailDto) => void;
}

export function StaffLifecycleModals({
  modalKind,
  staff,
  accessToken,
  onClose,
  onUnauthorized,
  onUpdated,
}: StaffLifecycleModalsProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);

  const [targetStatus, setTargetStatus] = useState<EmploymentStatus>(() =>
    staff.employmentStatus === 'SUSPENDED' || staff.employmentStatus === 'ON_LEAVE'
      ? 'ACTIVE'
      : 'SUSPENDED',
  );
  const [statusReason, setStatusReason] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newPasswordUnlocked, setNewPasswordUnlocked] = useState(false);
  const [confirmPasswordUnlocked, setConfirmPasswordUnlocked] = useState(false);
  const [auditReason, setAuditReason] = useState('');

  const [activeError, setActiveError] = useState<StaffValidationError | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeLayer({
    active: Boolean(modalKind),
    canDismiss: !isSubmitting,
    onDismiss: onClose,
  });

  const fieldRefs = useRef<Partial<Record<StaffFormField, HTMLElement | null>>>({});
  const registerRef = (field: StaffFormField) => (el: HTMLElement | null) => {
    fieldRefs.current[field] = el;
  };

  if (!modalKind) {
    return null;
  }

  const clearErrorIfMatching = (field: StaffFormField) => {
    setServerError(null);
    setActiveError((prev) => (prev?.field === field ? null : prev));
  };

  const scrollToField = (field: StaffFormField) => {
    const el = fieldRefs.current[field];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const renderFieldError = (field: StaffFormField) => {
    if (activeError?.field !== field) return null;
    return (
      <p role="alert" className="mt-1.5 text-[12.5px] font-bold text-[#DC2626] dark:text-[#FCA5A5]">
        {t(activeError.messageKey, activeError.messageParams ?? {})}
      </p>
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (modalKind === 'status') {
      const validation = validateChangeStatusSequential({
        targetStatus,
        statusReason,
        auditReason,
      });
      if (validation) {
        setActiveError(validation);
        scrollToField(validation.field);
        return;
      }

      setActiveError(null);
      setIsSubmitting(true);
      const res = await changeAdminStaffStatusApi(accessToken, i18n.language, staff.id, {
        employmentStatus: targetStatus,
        statusReason: targetStatus === 'ACTIVE' ? null : statusReason.trim() || null,
        expectedUpdatedAt: staff.updatedAt,
        rowVersion: staff.rowVersion ?? undefined,
        auditReason: auditReason.trim(),
      });
      setIsSubmitting(false);

      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok && res.data) {
        onUpdated(res.data);
        return;
      }
      setServerError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    if (modalKind === 'resetPassword') {
      const validation = validateResetPasswordSequential({
        newPassword,
        confirmPassword,
        auditReason,
      });
      if (validation) {
        setActiveError(validation);
        scrollToField(validation.field);
        return;
      }

      setActiveError(null);
      setIsSubmitting(true);
      const res = await resetAdminStaffPasswordApi(accessToken, i18n.language, staff.id, {
        newPassword,
        expectedUpdatedAt: staff.updatedAt,
        rowVersion: staff.rowVersion ?? undefined,
        auditReason: auditReason.trim(),
      });
      setIsSubmitting(false);

      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok && res.data) {
        onUpdated(res.data);
        return;
      }
      setServerError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    const validation = validateUnlockStaffSequential({ auditReason });
    if (validation) {
      setActiveError(validation);
      scrollToField(validation.field);
      return;
    }

    setActiveError(null);
    setIsSubmitting(true);
    const res = await unlockAdminStaffApi(accessToken, i18n.language, staff.id, {
      expectedUpdatedAt: staff.updatedAt,
      rowVersion: staff.rowVersion ?? undefined,
      auditReason: auditReason.trim(),
    });
    setIsSubmitting(false);

    if (res.status === 401) {
      onUnauthorized();
      return;
    }
    if (res.ok && res.data) {
      onUpdated(res.data);
      return;
    }
    setServerError(resolveApiErrorMessage(res, (k) => t(k)));
  };

  const titleKey =
    modalKind === 'status'
      ? 'admin:staff.modals.statusTitle'
      : modalKind === 'resetPassword'
        ? 'admin:staff.modals.resetPasswordTitle'
        : 'admin:staff.modals.unlockTitle';

  const subtitleKey =
    modalKind === 'status'
      ? 'admin:staff.modals.statusSubtitle'
      : modalKind === 'resetPassword'
        ? 'admin:staff.modals.resetPasswordSubtitle'
        : 'admin:staff.modals.unlockSubtitle';

  const confirmKey =
    modalKind === 'status'
      ? 'admin:staff.modals.confirmStatusBtn'
      : modalKind === 'resetPassword'
        ? 'admin:staff.modals.confirmResetBtn'
        : 'admin:staff.modals.confirmUnlockBtn';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-lifecycle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-[500px] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl dark:border-[#334155] dark:bg-[#1E293B]">
        <header className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#334155]">
          <div>
            <h2 id="staff-lifecycle-modal-title" className="text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t(titleKey)}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">{t(subtitleKey)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('admin:staff.actions.cancel')}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4 px-6 py-5">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-bold text-[#B91C1C] dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]"
            >
              <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {modalKind === 'status' && (
            <>
              <div>
                <p className="mb-2 text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:staff.modals.targetStatusLabel')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {TARGET_STATUSES.map((status) => {
                    const isCurrent = staff.employmentStatus === status;
                    const selected = targetStatus === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={isCurrent}
                        onClick={() => {
                          setTargetStatus(status);
                          setServerError(null);
                          clearErrorIfMatching('statusReason');
                        }}
                        className={[
                          'min-h-[44px] cursor-pointer rounded-[6px] border px-3 py-2 text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                          selected
                            ? 'border-[#0054A6] bg-[#EEF2FF] text-[#312E81] dark:border-[#7C3AED] dark:bg-[#312E81]/60 dark:text-[#E0E7FF]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#14213D] hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#475569]',
                        ].join(' ')}
                      >
                        {t(`admin:staff.statuses.${status}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {targetStatus === 'SUSPENDED' && (
                <p className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[12.5px] font-medium text-[#92400E] dark:border-[#92400E]/60 dark:bg-[#451A03]/40 dark:text-[#FDE68A]">
                  {t('admin:staff.modals.suspendedHint')}
                </p>
              )}

              {targetStatus === 'TERMINATED' && (
                <p className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-bold text-[#B91C1C] dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]">
                  {t('admin:staff.modals.terminatedWarning')}
                </p>
              )}

              {targetStatus !== 'ACTIVE' && (
                <div>
                  <label htmlFor="modal-status-reason" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                    {t('admin:staff.modals.statusReasonLabel')}
                  </label>
                  <input
                    ref={registerRef('statusReason')}
                    id="modal-status-reason"
                    type="text"
                    value={statusReason}
                    onFocus={() => clearErrorIfMatching('statusReason')}
                    onChange={(e) => {
                      setStatusReason(e.target.value);
                      clearErrorIfMatching('statusReason');
                    }}
                    placeholder={t('admin:staff.modals.statusReasonPlaceholder')}
                    className="admin-input min-h-[44px]"
                  />
                  {renderFieldError('statusReason')}
                </div>
              )}
            </>
          )}

          {modalKind === 'resetPassword' && (
            <>
              <div>
                <label htmlFor="modal-new-password" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:staff.modals.newPasswordLabel')}
                </label>
                <div className="relative">
                  <input
                    ref={registerRef('newPassword')}
                    id="modal-new-password"
                    name="staff-reset-new-password-field"
                    type={showNewPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    readOnly={!newPasswordUnlocked}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    value={newPassword}
                    onPointerDown={() => setNewPasswordUnlocked(true)}
                    onFocus={() => {
                      setNewPasswordUnlocked(true);
                      clearErrorIfMatching('newPassword');
                    }}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      clearErrorIfMatching('newPassword');
                    }}
                    placeholder={t('admin:staff.createDrawer.passwordPlaceholder')}
                    className="admin-input min-h-[44px] pe-12 ps-3.5 font-mono text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword
                        ? t('admin:staff.createDrawer.hidePassword')
                        : t('admin:staff.createDrawer.showPassword')
                    }
                    className="absolute inset-y-0 end-1.5 my-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9]"
                  >
                    <AppIcon name={showNewPassword ? 'eyeOff' : 'eye'} size="sm" />
                  </button>
                </div>
                {renderFieldError('newPassword')}
              </div>

              <div>
                <label htmlFor="modal-confirm-password" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
                  {t('admin:staff.modals.confirmPasswordLabel')}
                </label>
                <input
                  ref={registerRef('confirmPassword')}
                  id="modal-confirm-password"
                  name="staff-reset-confirm-password-field"
                  type={showNewPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  readOnly={!confirmPasswordUnlocked}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  value={confirmPassword}
                  onPointerDown={() => setConfirmPasswordUnlocked(true)}
                  onFocus={() => {
                    setConfirmPasswordUnlocked(true);
                    clearErrorIfMatching('confirmPassword');
                  }}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearErrorIfMatching('confirmPassword');
                  }}
                  className="admin-input min-h-[44px] font-mono text-[13px]"
                />
                {renderFieldError('confirmPassword')}
              </div>
            </>
          )}

          <div>
            <label htmlFor="modal-audit-reason" className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#E2E8F0]">
              {t('admin:staff.modals.auditReasonLabel')}
            </label>
            <textarea
              ref={registerRef('auditReason')}
              id="modal-audit-reason"
              rows={2}
              value={auditReason}
              onFocus={() => clearErrorIfMatching('auditReason')}
              onChange={(e) => {
                setAuditReason(e.target.value);
                clearErrorIfMatching('auditReason');
              }}
              placeholder={t('admin:staff.modals.auditReasonPlaceholder')}
              className="admin-input min-h-[76px] py-2.5"
            />
            {renderFieldError('auditReason')}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
            >
              {t('admin:staff.actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={[
                'min-h-[44px] cursor-pointer rounded-[6px] px-5 py-2 text-[13.5px] font-bold text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-60',
                modalKind === 'status' && targetStatus === 'TERMINATED'
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'bg-[#0054A6] dark:bg-[#4F46E5] hover:bg-[#00468C] dark:hover:bg-[#7C3AED]',
              ].join(' ')}
            >
              {isSubmitting ? t('admin:staff.actions.saving') : t(confirmKey)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
