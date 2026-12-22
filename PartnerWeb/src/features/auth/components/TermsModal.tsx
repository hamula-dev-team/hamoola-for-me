import { useEffect } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

interface TermsModalProps {
  open: boolean;
  title: string;
  content: string;
  acceptLabel: string;
  closeLabel: string;
  onAccept: () => void;
  onClose: () => void;
}

export function TermsModal({
  open,
  title,
  content,
  acceptLabel,
  closeLabel,
  onAccept,
  onClose,
}: TermsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-relaxed whitespace-pre-line text-[#475569] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#CBD5E1]">
          {content}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#E2E8F0] px-4 text-[13px] font-bold text-[#475569] dark:border-[#293548] dark:text-[#CBD5E1]"
          >
            {closeLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onAccept();
              onClose();
            }}
            className="h-10 rounded-xl bg-[#0F4C81] px-5 text-[13px] font-bold text-white hover:bg-[#0B3B64]"
          >
            {acceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
