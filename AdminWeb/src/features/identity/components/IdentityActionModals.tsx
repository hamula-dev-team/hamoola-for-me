import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeKey } from '../../../shared/hooks/useEscapeKey.ts';
import {
  validateAuditReason,
  validateChangePhoneInput,
  validateNationalityInput,
  validatePublishTermsInput,
} from '../schemas/identityValidation.ts';
import type { AdminNationalityCatalogItem } from '../types/identityAdmin.types.ts';

function ModalShell({
  isOpen,
  title,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEscapeKey(isOpen, onClose);
  useActiveWorkScope(isOpen);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h3 className="text-[16px] font-bold text-[#14213D]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            aria-label="Close"
          >
            <AppIcon name="x" size="md" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ValidationAlert({ messageKey }: { messageKey: string | null }) {
  const { t } = useTranslation('identity');
  if (!messageKey) return null;
  return (
    <div className="mb-3 rounded-[6px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-700">
      {t(messageKey)}
    </div>
  );
}

export function ReasonConfirmModal({
  isOpen,
  title,
  showLockedUntil = false,
  danger = false,
  reasonOptional = false,
  submitting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  showLockedUntil?: boolean;
  danger?: boolean;
  reasonOptional?: boolean;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (payload: { reason: string; lockedUntil: string | null }) => void;
}) {
  const { t } = useTranslation('identity');
  const [reason, setReason] = useState('');
  const [lockedUntil, setLockedUntil] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setLockedUntil('');
      setErrorKey(null);
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonOptional) {
      const err = validateAuditReason(reason);
      if (err) {
        setErrorKey(err.messageKey);
        return;
      }
    }
    onConfirm({
      reason: reason.trim(),
      lockedUntil: showLockedUntil && lockedUntil ? new Date(lockedUntil).toISOString() : null,
    });
  };

  return (
    <ModalShell isOpen={isOpen} title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ValidationAlert messageKey={errorKey} />
        {showLockedUntil && (
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.lockedUntilLabel')}
            </label>
            <input
              type="datetime-local"
              dir="ltr"
              value={lockedUntil}
              onChange={(e) => setLockedUntil(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.reasonLabel')}
          </label>
          <textarea
            rows={3}
            value={reason}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('screens.IdentityModals.reasonPlaceholder')}
            className="w-full rounded-[6px] border border-[#CBD5E1] p-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[44px] rounded-[6px] border border-[#CBD5E1] px-4 text-[14px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('screens.IdentityModals.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`h-[44px] rounded-[6px] px-5 text-[14px] font-bold text-white disabled:opacity-60 ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#14B8A6] dark:bg-[#10B981] hover:bg-[#142F5C]'
            }`}
          >
            {submitting ? t('screens.IdentityModals.saving') : t('screens.IdentityModals.confirm')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ChangePhoneModal({
  isOpen,
  initialCountryCode,
  submitting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  initialCountryCode: string;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (payload: { countryCode: string; phoneNumber: string; reason: string }) => void;
}) {
  const { t } = useTranslation('identity');
  const [countryCode, setCountryCode] = useState(initialCountryCode || '+967');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [reason, setReason] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCountryCode(initialCountryCode || '+967');
      setPhoneNumber('');
      setReason('');
      setErrorKey(null);
    }
  }, [isOpen, initialCountryCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateChangePhoneInput({ countryCode, phoneNumber, reason });
    if (err) {
      setErrorKey(err.messageKey);
      return;
    }
    onConfirm({ countryCode: countryCode.trim(), phoneNumber: phoneNumber.trim(), reason: reason.trim() });
  };

  return (
    <ModalShell isOpen={isOpen} title={t('screens.IdentityModals.changePhone.title')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-[6px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800">
          {t('screens.IdentityModals.changePhone.warning')}
        </div>
        <ValidationAlert messageKey={errorKey} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.changePhone.countryCodeLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={countryCode}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setCountryCode(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] tabular-nums text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.changePhone.phoneLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={phoneNumber}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] tabular-nums text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.reasonLabel')}
          </label>
          <textarea
            rows={2}
            value={reason}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('screens.IdentityModals.reasonPlaceholder')}
            className="w-full rounded-[6px] border border-[#CBD5E1] p-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[44px] rounded-[6px] border border-[#CBD5E1] px-4 text-[14px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('screens.IdentityModals.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-[44px] rounded-[6px] bg-[#14B8A6] dark:bg-[#10B981] px-5 text-[14px] font-bold text-white hover:bg-[#142F5C] disabled:opacity-60"
          >
            {submitting ? t('screens.IdentityModals.saving') : t('screens.IdentityModals.confirm')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function DeletionActionModal({
  isOpen,
  mode,
  submitting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  mode: 'approve' | 'reject';
  submitting: boolean;
  onClose: () => void;
  onConfirm: (noteOrReason: string) => void;
}) {
  const { t } = useTranslation('identity');
  const [note, setNote] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNote('');
      setErrorKey(null);
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'reject') {
      const err = validateAuditReason(note);
      if (err) {
        setErrorKey(err.messageKey);
        return;
      }
    }
    onConfirm(note.trim());
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={
        mode === 'approve'
          ? t('screens.IdentityModals.deletion.approveTitle')
          : t('screens.IdentityModals.deletion.rejectTitle')
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'approve' && (
          <div className="rounded-[6px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-800">
            {t('screens.IdentityModals.deletion.approveWarning')}
          </div>
        )}
        <ValidationAlert messageKey={errorKey} />
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.deletion.noteLabel')}
          </label>
          <textarea
            rows={3}
            value={note}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('screens.IdentityModals.reasonPlaceholder')}
            className="w-full rounded-[6px] border border-[#CBD5E1] p-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[44px] rounded-[6px] border border-[#CBD5E1] px-4 text-[14px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('screens.IdentityModals.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`h-[44px] rounded-[6px] px-5 text-[14px] font-bold text-white disabled:opacity-60 ${
              mode === 'approve' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#14B8A6] dark:bg-[#10B981] hover:bg-[#142F5C]'
            }`}
          >
            {submitting ? t('screens.IdentityModals.saving') : t('screens.IdentityModals.confirm')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function NationalityFormModal({
  isOpen,
  editingItem,
  submitting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  editingItem: AdminNationalityCatalogItem | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (payload: { code: string; nameAr: string; nameEn: string }) => void;
}) {
  const { t } = useTranslation('identity');
  const isEdit = Boolean(editingItem);
  const [code, setCode] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCode(editingItem?.code ?? '');
      setNameAr(editingItem?.nameAr ?? '');
      setNameEn(editingItem?.nameEn ?? '');
      setErrorKey(null);
    }
  }, [isOpen, editingItem]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateNationalityInput({ code, nameAr, nameEn }, isEdit);
    if (err) {
      setErrorKey(err.messageKey);
      return;
    }
    onConfirm({
      code: code.trim().toUpperCase(),
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim(),
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={
        isEdit
          ? t('screens.IdentityModals.nationality.editTitle')
          : t('screens.IdentityModals.nationality.createTitle')
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ValidationAlert messageKey={errorKey} />
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.nationality.codeLabel')}
          </label>
          <input
            type="text"
            dir="ltr"
            maxLength={2}
            disabled={isEdit}
            value={code}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] uppercase text-[#14213D] disabled:bg-[#F1F5F9] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.nationality.nameArLabel')}
          </label>
          <input
            type="text"
            value={nameAr}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setNameAr(e.target.value)}
            className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.nationality.nameEnLabel')}
          </label>
          <input
            type="text"
            dir="ltr"
            value={nameEn}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setNameEn(e.target.value)}
            className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[44px] rounded-[6px] border border-[#CBD5E1] px-4 text-[14px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('screens.IdentityModals.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-[44px] rounded-[6px] bg-[#14B8A6] dark:bg-[#10B981] px-5 text-[14px] font-bold text-white hover:bg-[#142F5C] disabled:opacity-60"
          >
            {submitting ? t('screens.IdentityModals.saving') : t('screens.IdentityModals.confirm')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function PublishTermsModal({
  isOpen,
  submitting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    targetRole: string;
    versionCode: string;
    titleAr: string;
    titleEn: string;
    contentAr: string;
    contentEn: string;
  }) => void;
}) {
  const { t } = useTranslation('identity');
  const [targetRole, setTargetRole] = useState('SHIPPER');
  const [versionCode, setVersionCode] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [contentAr, setContentAr] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTargetRole('SHIPPER');
      setVersionCode('');
      setTitleAr('');
      setTitleEn('');
      setContentAr('');
      setContentEn('');
      setErrorKey(null);
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validatePublishTermsInput({
      targetRole,
      versionCode,
      titleAr,
      titleEn,
      contentAr,
      contentEn,
    });
    if (err) {
      setErrorKey(err.messageKey);
      return;
    }
    onConfirm({
      targetRole: targetRole.trim().toUpperCase(),
      versionCode: versionCode.trim(),
      titleAr: titleAr.trim(),
      titleEn: titleEn.trim(),
      contentAr: contentAr.trim(),
      contentEn: contentEn.trim(),
    });
  };

  return (
    <ModalShell isOpen={isOpen} title={t('screens.IdentityModals.publishTerms.title')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="rounded-[6px] border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[13px] font-semibold text-sky-800">
          {t('screens.IdentityModals.publishTerms.warning')}
        </div>
        <ValidationAlert messageKey={errorKey} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.publishTerms.roleLabel')}
            </label>
            <select
              value={targetRole}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setTargetRole(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            >
              <option value="SHIPPER">{t('statuses.role.SHIPPER')}</option>
              <option value="DRIVER">{t('statuses.role.DRIVER')}</option>
              <option value="PARTNER">{t('statuses.role.PARTNER')}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.publishTerms.versionLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={versionCode}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setVersionCode(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.publishTerms.titleArLabel')}
            </label>
            <input
              type="text"
              value={titleAr}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setTitleAr(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
              {t('screens.IdentityModals.publishTerms.titleEnLabel')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={titleEn}
              onFocus={() => setErrorKey(null)}
              onChange={(e) => setTitleEn(e.target.value)}
              className="h-[44px] w-full rounded-[6px] border border-[#CBD5E1] px-3 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.publishTerms.contentArLabel')}
          </label>
          <textarea
            rows={2}
            value={contentAr}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setContentAr(e.target.value)}
            className="w-full rounded-[6px] border border-[#CBD5E1] p-2.5 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[13px] font-semibold text-[#334155]">
            {t('screens.IdentityModals.publishTerms.contentEnLabel')}
          </label>
          <textarea
            rows={2}
            dir="ltr"
            value={contentEn}
            onFocus={() => setErrorKey(null)}
            onChange={(e) => setContentEn(e.target.value)}
            className="w-full rounded-[6px] border border-[#CBD5E1] p-2.5 text-[14px] text-[#14213D] focus:border-[#0054A6] dark:focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[44px] rounded-[6px] border border-[#CBD5E1] px-4 text-[14px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('screens.IdentityModals.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-[44px] rounded-[6px] bg-[#14B8A6] dark:bg-[#10B981] px-5 text-[14px] font-bold text-white hover:bg-[#142F5C] disabled:opacity-60"
          >
            {submitting ? t('screens.IdentityModals.saving') : t('screens.IdentityModals.confirm')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
