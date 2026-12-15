import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

interface PartnerTermsModalProps {
  open: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export function PartnerTermsModal({
  open,
  onClose,
  onAccept,
}: PartnerTermsModalProps) {
  const { t } = useTranslation(['partnerAuth', 'common']);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px] dark:bg-black/65"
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
              {t('screens.PartnerTermsModal.title')}
            </h2>
            <p className="mt-0.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.PartnerTermsModal.version')}
            </p>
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

        <p className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[14px] leading-relaxed text-[#0F172A] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#E2E8F0]">
          {t('screens.PartnerTermsModal.body')}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-slate-50 dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#293548]"
          >
            {t('actions.cancel', { ns: 'common' })}
          </button>
          <button
            type="button"
            onClick={() => {
              onAccept();
              onClose();
            }}
            className="cursor-pointer rounded-xl bg-[#0F766E] px-5 py-2 text-[13px] font-bold text-white hover:bg-[#0D655E]"
          >
            {t('screens.PartnerTermsModal.acceptButton')}
          </button>
        </div>
      </div>
    </div>
  );
}
