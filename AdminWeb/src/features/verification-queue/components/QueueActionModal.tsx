import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';

export type QueueActionModalMode = 'return' | 'close';

interface QueueActionModalProps {
  mode: QueueActionModalMode;
  applicantName: string;
  docTitle: string;
  reviewerName?: string | null;
  remainingText?: string | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onConfirm: (reason: string | null) => Promise<void> | void;
  onCancel: () => void;
}

export function QueueActionModal({
  mode,
  applicantName,
  docTitle,
  reviewerName,
  remainingText,
  isSubmitting,
  errorMessage,
  onConfirm,
  onCancel,
}: QueueActionModalProps) {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');
  const [reason, setReason] = useState('');

  useEscapeLayer({
    active: true,
    canDismiss: !isSubmitting,
    onDismiss: onCancel,
  });
  useActiveWorkScope(true);

  const isReturn = mode === 'return';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-[520px] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={[
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border',
                isReturn
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
              ].join(' ')}
            >
              <AppIcon
                name={isReturn ? 'rotateCcw' : 'shieldWarning'}
                size="md"
              />
            </span>
            <h3 className="text-[16px] font-bold text-[#14213D]">
              {isReturn
                ? t('queue.modals.returnTitle')
                : t('queue.modals.closeTitle')}
            </h3>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label={t('queue.cancel')}
            className="cursor-pointer rounded-[8px] p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] disabled:opacity-40"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        <div className="mt-4 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] font-semibold text-[#334155]">
          <span>
            {applicantName} · {docTitle}
          </span>
          {reviewerName && (
            <span className="text-[#64748B]">
              {' '}
              — {reviewerName}
              {remainingText ? ` (${remainingText})` : ''}
            </span>
          )}
        </div>

        {isReturn ? (
          <ul className="mt-4 space-y-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-[13px] text-[#334155]">
            <li className="flex items-start gap-2">
              <AppIcon
                name="checkCircle"
                size="sm"
                className="mt-0.5 text-[#4338CA]"
              />
              <span>{t('queue.modals.returnOutcomes.discardDraft')}</span>
            </li>
            <li className="flex items-start gap-2">
              <AppIcon
                name="checkCircle"
                size="sm"
                className="mt-0.5 text-[#4338CA]"
              />
              <span>{t('queue.modals.returnOutcomes.reopenQueue')}</span>
            </li>
            <li className="flex items-start gap-2">
              <AppIcon
                name="checkCircle"
                size="sm"
                className="mt-0.5 text-[#4338CA]"
              />
              <span>{t('queue.modals.returnOutcomes.stopFirst')}</span>
            </li>
          </ul>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-[13px] leading-relaxed text-[#475569]">
              {t('queue.modals.closeDescription')}
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="close-request-reason-input"
                className="block text-[12.5px] font-bold text-[#334155]"
              >
                {t('queue.modals.closeReasonLabel')}
              </label>
              <input
                id="close-request-reason-input"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('queue.modals.closeReasonPlaceholder')}
                className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#7C3AED]"
              />
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="mt-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-bold text-[#991B1B]">
            {errorMessage}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            {t('queue.cancel')}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onConfirm(reason.trim() || null)}
            className={[
              'cursor-pointer rounded-[6px] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] transition-colors disabled:opacity-50',
              isReturn
                ? 'bg-[#0054A6] dark:bg-[#4F46E5] hover:bg-[#00468C] dark:hover:bg-[#7C3AED]'
                : 'bg-[#0F172A] hover:bg-[#1E293B]',
            ].join(' ')}
          >
            {isReturn
              ? t('queue.modals.confirmReturnBtn')
              : t('queue.modals.confirmCloseBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
