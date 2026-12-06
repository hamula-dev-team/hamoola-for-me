import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../../core/i18n'
import type { VerificationStatus } from '../../../core/api/types'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import {
  X,
  Lock,
  RefreshCw,
  ArrowLeft,
  FileEdit,
  Clock,
  AlertTriangle,
  XCircle,
} from 'lucide-react'

interface RestrictedFeatureModalProps {
  isOpen: boolean
  onClose: () => void
  actionTitle: string
  verificationStatus: VerificationStatus | null | undefined
  submissionNumber?: number | null
  publicNotes?: string | null
  onRefreshStatus: () => Promise<boolean>
  isRefreshing: boolean
  onSuccessApproved?: () => void
}

export const RestrictedFeatureModal: React.FC<RestrictedFeatureModalProps> = ({
  isOpen,
  onClose,
  actionTitle,
  verificationStatus,
  submissionNumber,
  publicNotes,
  onRefreshStatus,
  isRefreshing,
  onSuccessApproved,
}) => {
  const navigate = useNavigate()
  const { t } = useI18n()

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleCheckStatus = async () => {
    const isNowApproved = await onRefreshStatus()
    if (isNowApproved) {
      onClose()
      if (onSuccessApproved) {
        onSuccessApproved()
      }
    }
  }

  const isSubmitted = verificationStatus === 'Submitted'
  const isClarification = verificationStatus === 'ClarificationRequested'
  const isRejected = verificationStatus === 'Rejected'
  const isDraft = !verificationStatus || verificationStatus === 'Draft'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restricted-feature-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#E2E8F0] animate-in fade-in zoom-in-95 duration-150 my-auto text-right">
        {/* Header with Close */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center shrink-0 border border-[#FED7AA]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#FF6B00] block">
                {t('orders.restrictedModal.badge')}
              </span>
              <h3 id="restricted-feature-modal-title" className="text-base font-black text-[#0F172A] mt-0.5">
                {t('orders.restrictedModal.title')}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            title={t('orders.restrictedModal.closeTitle')}
            aria-label={t('orders.restrictedModal.closeTitle')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="py-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
            <span className="text-[#64748B] block text-[11px]">
              {t('orders.restrictedModal.actionLabel')}
            </span>
            <span className="font-bold text-[#0F172A] text-sm mt-0.5 block">{actionTitle}</span>
          </div>

          <p className="text-xs text-[#64748B] leading-relaxed">
            {t('orders.restrictedModal.policyNote')}
          </p>

          {/* Current Status Box */}
          <div className="p-4 rounded-xl border bg-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#334155]">
                {t('orders.restrictedModal.currentStatusLabel')}
              </span>
              <StatusBadge status={verificationStatus} size="sm" />
            </div>

            {isSubmitted && (
              <div className="text-xs text-[#92400E] bg-[#FEF3C7] p-3 rounded-lg border border-[#FDE68A] flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold block">
                    {t('orders.restrictedModal.submittedHeading')}
                    {submissionNumber
                      ? t('orders.restrictedModal.submittedBatch', { number: submissionNumber })
                      : ''}
                  </span>
                  <span>{t('orders.restrictedModal.submittedHint')}</span>
                </div>
              </div>
            )}

            {isClarification && (
              <div className="text-xs text-[#9A3412] bg-[#FFF7ED] p-3 rounded-lg border border-[#FDBA74] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold block">
                    {t('orders.restrictedModal.clarificationHeading')}
                  </span>
                  <span className="italic block mt-0.5">
                    {publicNotes || t('orders.restrictedModal.clarificationFallback')}
                  </span>
                </div>
              </div>
            )}

            {isRejected && (
              <div className="text-xs text-[#991B1B] bg-[#FEF2F2] p-3 rounded-lg border border-[#FECACA] flex items-start gap-2">
                <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold block">{t('orders.restrictedModal.rejectedHeading')}</span>
                  <span>{publicNotes || t('orders.restrictedModal.rejectedFallback')}</span>
                </div>
              </div>
            )}

            {isDraft && (
              <div className="text-xs text-[#334155] bg-[#F1F5F9] p-3 rounded-lg border border-[#CBD5E1] flex items-start gap-2">
                <FileEdit className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{t('orders.restrictedModal.draftText')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC] text-xs font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            {t('orders.restrictedModal.closeContinue')}
          </button>

          {isSubmitted ? (
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={isRefreshing}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF6B00] hover:bg-[#E85D04] text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>
                {isRefreshing
                  ? t('orders.restrictedModal.checkingNow')
                  : t('orders.restrictedModal.checkNow')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose()
                navigate('/onboarding/complete-profile')
              }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF6B00] hover:bg-[#E85D04] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              <span>
                {isDraft
                  ? t('orders.restrictedModal.completeNow')
                  : t('orders.restrictedModal.editVerification')}
              </span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
