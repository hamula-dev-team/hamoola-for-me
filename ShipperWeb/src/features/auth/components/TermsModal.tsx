import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActiveTermsPayload } from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';

interface TermsModalProps {
  open: boolean;
  terms: ActiveTermsPayload | null;
  loading: boolean;
  errorText: string | null;
  onRetry: () => void;
  onClose: () => void;
  onAccept: () => void;
}

export function TermsModal({
  open,
  terms,
  loading,
  errorText,
  onRetry,
  onClose,
  onAccept,
}: TermsModalProps) {
  const { t, i18n } = useTranslation(['auth', 'common']);
  useActiveWorkScope(open);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const isEn = i18n.language.toLowerCase().startsWith('en');
  const titleText = terms
    ? isEn
      ? terms.titleEn
      : terms.titleAr
    : t('screens.TermsModal.title');
  const bodyText = terms
    ? isEn
      ? terms.contentEn
      : terms.contentAr
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 text-start shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-[#293548]">
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {titleText}
            </h2>
            {terms && (
              <p className="mt-0.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.TermsModal.version', { version: terms.versionCode })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close', { ns: 'common' })}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[14px] leading-relaxed whitespace-pre-line text-[#0F172A] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#E2E8F0]">
          {loading ? (
            <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.TermsModal.loading')}
            </p>
          ) : bodyText ? (
            <p>{bodyText}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                {errorText || t('screens.TermsModal.loadError')}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-bold text-[#0F4C81] hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#60A5FA]"
              >
                {t('actions.retry', { ns: 'common' })}
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#293548]"
          >
            {t('actions.cancel', { ns: 'common' })}
          </button>
          <button
            type="button"
            disabled={loading || !terms}
            onClick={() => {
              if (!terms) return;
              onAccept();
              onClose();
            }}
            className="cursor-pointer rounded-xl bg-[#0F4C81] px-5 py-2 text-[13px] font-bold text-white hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
          >
            {t('screens.TermsModal.acceptButton')}
          </button>
        </div>
      </div>
    </div>
  );
}
