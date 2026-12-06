import React from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useI18n } from '../../../core/i18n'

interface PrimaryDevicePromptModalProps {
  isOpen: boolean
  isLoading: boolean
  titleId?: string
  onConfirm: (setPrimary: boolean) => void
}

/** Shared DEC-D1 confirmation dialog prompting to promote the first trusted browser as primary. */
export const PrimaryDevicePromptModal: React.FC<PrimaryDevicePromptModalProps> = ({
  isOpen,
  isLoading,
  titleId = 'primary-device-title',
  onConfirm,
}) => {
  const { t } = useI18n()

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-[#E2E8F0] space-y-4 text-right">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#ECFDF5] text-[#10B981] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h2 id={titleId} className="text-base font-bold text-[#0F172A]">
            {t('auth.primaryDeviceModal.title')}
          </h2>
        </div>

        <p className="text-xs text-[#475569] leading-relaxed">
          {t('auth.primaryDeviceModal.description')}
        </p>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => onConfirm(false)}
            disabled={isLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer disabled:opacity-50"
          >
            {t('auth.primaryDeviceModal.later')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(true)}
            disabled={isLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#D92D20] hover:bg-[#B91C1C] transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            {t('auth.primaryDeviceModal.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
