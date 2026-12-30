import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemSettingItemDto } from '../../../shared/api/systemSettingsApi.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  formatSettingDisplayValue,
  validateAuditReason,
} from '../domain/settingsValidation.ts';

export interface ModifiedSettingDiff {
  setting: SystemSettingItemDto;
  newValue: string;
}

interface AuditConfirmModalProps {
  open: boolean;
  changes: ModifiedSettingDiff[];
  isSaving: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  onDismissServerError: () => void;
}

export function AuditConfirmModal({
  open,
  changes,
  isSaving,
  serverError,
  onClose,
  onConfirm,
  onDismissServerError,
}: AuditConfirmModalProps) {
  const { t, i18n } = useTranslation(['admin']);
  const isAr = !i18n.language.startsWith('en');

  const [reason, setReason] = useState('');
  const [reasonErrorKey, setReasonErrorKey] = useState<string | null>(null);

  useEscapeLayer({
    active: open,
    canDismiss: !isSaving,
    onDismiss: onClose,
  });
  useActiveWorkScope(open);

  if (!open) {
    return null;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;

    const errKey = validateAuditReason(reason);
    if (errKey) {
      setReasonErrorKey(errKey);
      return;
    }

    setReasonErrorKey(null);
    await onConfirm(reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-confirm-title"
    >
      <div className="w-full max-w-xl rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xl dark:border-[#334155] dark:bg-[#1E293B] sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
            <AppIcon name="shieldWarning" size="md" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="audit-confirm-title"
              className="text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
            >
              {t('admin:systemSettings.modal.title')}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('admin:systemSettings.modal.subtitle')}
            </p>
          </div>
        </div>

        <div className="mt-4 max-h-56 space-y-2 overflow-y-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#334155] dark:bg-[#0F172A]">
          {changes.map(({ setting, newValue }) => {
            const useArabicTags = !setting.key.endsWith('_en');
            const oldDisplay = setting.isSensitive
              ? { text: '••••••••', isNumericOrCode: true }
              : formatSettingDisplayValue(
                  setting,
                  setting.valueText,
                  t,
                  useArabicTags,
                );
            const newDisplay = setting.isSensitive
              ? { text: '••••••••', isNumericOrCode: true }
              : formatSettingDisplayValue(
                  setting,
                  newValue,
                  t,
                  useArabicTags,
                );

            return (
              <div
                key={setting.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-[12.5px] dark:border-[#334155] dark:bg-[#1E293B]"
              >
                <span className="font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {isAr ? setting.nameAr : setting.nameEn}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    dir={oldDisplay.isNumericOrCode ? 'ltr' : undefined}
                    className={[
                      'rounded bg-[#FEE2E2] px-2 py-0.5 font-semibold text-[#991B1B] line-through dark:bg-red-500/15 dark:text-red-300',
                      oldDisplay.isNumericOrCode ? 'font-mono tabular-nums' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {oldDisplay.text}
                  </span>
                  <span className="text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true">
                    →
                  </span>
                  <span
                    dir={newDisplay.isNumericOrCode ? 'ltr' : undefined}
                    className={[
                      'rounded bg-[#DCFCE7] px-2 py-0.5 font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300',
                      newDisplay.isNumericOrCode ? 'font-mono tabular-nums' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {newDisplay.text}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="audit-reason-input"
              className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
            >
              {t('admin:systemSettings.modal.reasonLabel')}
            </label>
            <textarea
              id="audit-reason-input"
              rows={2}
              value={reason}
              disabled={isSaving}
              onFocus={() => {
                setReasonErrorKey(null);
                onDismissServerError();
              }}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('admin:systemSettings.modal.reasonPlaceholder')}
              aria-invalid={Boolean(reasonErrorKey)}
              className={[
                'admin-input min-h-[72px] px-3.5 py-2.5 text-[13.5px]',
                reasonErrorKey ? 'admin-input--error' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
            {reasonErrorKey && (
              <p role="alert" className="mt-1.5 text-[12.5px] font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                {t(reasonErrorKey)}
              </p>
            )}
          </div>

          {!reasonErrorKey && serverError && (
            <div
              role="alert"
              className="rounded-[6px] border border-[#DC2626]/30 bg-[#FEE2E2] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#DC2626] dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
            >
              {serverError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="min-h-[44px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-bold text-[#14213D] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
            >
              {t('admin:systemSettings.modal.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13.5px] font-bold text-white transition-colors hover:bg-[#00468C] dark:hover:bg-[#7C3AED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <AppIcon name="save" size="sm" />
              <span>
                {isSaving
                  ? t('admin:systemSettings.modal.saving')
                  : t('admin:systemSettings.modal.confirm')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
