import React from 'react'
import { Link } from 'react-router-dom'
import type { VerificationStatus } from '../../core/api/types'
import { useI18n } from '../../core/i18n'
import {
  Clock,
  AlertTriangle,
  XCircle,
  FileEdit,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react'

interface VerificationNoticeBannerProps {
  status: VerificationStatus | null | undefined
  submissionNumber?: number | null
  publicNotes?: string | null
  submittedAtUtc?: string | null
  onRefreshStatus: () => Promise<boolean | void>
  isRefreshing: boolean
}

export const VerificationNoticeBanner: React.FC<VerificationNoticeBannerProps> = ({
  status,
  submissionNumber,
  publicNotes,
  onRefreshStatus,
  isRefreshing,
}) => {
  const { t } = useI18n()

  if (status === 'Approved') {
    return null
  }

  if (status === 'Submitted' || status === 'UnderReview') {
    return (
      <div className="mb-6 rounded-xl bg-gradient-to-l from-[#FFFBEB] to-[#FEF3C7] border border-[#FDE68A] p-4 text-[#92400E] shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/80 border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0 mt-0.5">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-sm text-[#78350F]">
                  {t('orders.verificationBanner.submitted.title')}
                </h4>
                {submissionNumber && (
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-white/70 border border-[#FDE68A] text-[#92400E]">
                    {t('orders.verificationBanner.submitted.batch', { number: submissionNumber })}
                  </span>
                )}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40">
                  {t('orders.verificationBanner.submitted.restrictedTag')}
                </span>
              </div>
              <p className="text-xs text-[#92400E]/90 mt-1 leading-relaxed max-w-2xl">
                {t('orders.verificationBanner.submitted.description')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFFDF5] text-[#92400E] border border-[#FDE68A] text-xs font-bold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
              title={t('orders.verificationBanner.submitted.checkTitle')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#D97706]' : ''}`} />
              <span>
                {isRefreshing
                  ? t('orders.verificationBanner.submitted.checking')
                  : t('orders.verificationBanner.submitted.checkAction')}
              </span>
            </button>

            <Link
              to="/settings?tab=verification"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-[#92400E]/10 hover:bg-[#92400E]/15 text-[#78350F] text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              <span>{t('orders.verificationBanner.submitted.facilityDetails')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'ClarificationRequested' || status === 'ActionRequired') {
    return (
      <div className="mb-6 rounded-xl bg-gradient-to-l from-[#FFF7ED] to-[#FFEDD5] border-2 border-[#FDBA74] p-4 text-[#9A3412] shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/90 border border-[#FDBA74] flex items-center justify-center text-[#EA580C] shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-[#7C2D12]">
                  {t('orders.verificationBanner.clarification.title')}
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EA580C] text-white">
                  {t('orders.verificationBanner.clarification.actionBadge')}
                </span>
              </div>
              <div className="text-xs text-[#9A3412] mt-1 leading-relaxed max-w-2xl">
                {publicNotes ? (
                  <div className="p-2 bg-white/70 rounded-md border border-[#FDBA74]/50 my-1 font-semibold text-[#0F172A]">
                    {t('orders.verificationBanner.clarification.quote', { notes: publicNotes })}
                  </div>
                ) : (
                  <p>{t('orders.verificationBanner.clarification.defaultNote')}</p>
                )}
                <p className="mt-0.5 text-[#9A3412]/85">
                  {t('orders.verificationBanner.submitted.description')}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-white text-[#9A3412] border border-[#FDBA74] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{t('orders.verificationBanner.submitted.checkAction')}</span>
            </button>

            <Link
              to="/verification/clarification"
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold shadow-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              <span>{t('orders.verificationBanner.clarification.editAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'Rejected') {
    return (
      <div className="mb-6 rounded-xl bg-gradient-to-l from-[#FEF2F2] to-[#FEE2E2] border-2 border-[#FCA5A5] p-4 text-[#991B1B] shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/90 border border-[#FCA5A5] flex items-center justify-center text-[#DC2626] shrink-0 mt-0.5">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-[#7F1D1D]">
                {t('orders.verificationBanner.rejected.title')}
              </h4>
              <div className="text-xs text-[#991B1B] mt-1 leading-relaxed max-w-2xl">
                {publicNotes ? (
                  <div className="p-2 bg-white/70 rounded-md border border-[#FCA5A5]/50 my-1 font-semibold text-[#0F172A]">
                    {t('orders.verificationBanner.rejected.reasonPrefix', { notes: publicNotes })}
                  </div>
                ) : (
                  <p>{t('orders.verificationBanner.rejected.defaultNote')}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/verification/rejected"
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <span>{t('orders.verificationBanner.rejected.rejectedAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mb-6 rounded-xl bg-gradient-to-l from-[#EFF6FF] to-[#DBEAFE] border border-[#BFDBFE] p-4 text-[#1E3A8A] shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/90 border border-[#BFDBFE] flex items-center justify-center text-[#1D4ED8] shrink-0 mt-0.5">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-[#1E3A8A]">
              {t('orders.verificationBanner.draft.title')}
            </h4>
            <p className="text-xs text-[#1E40AF] mt-1 leading-relaxed max-w-2xl">
              {t('orders.verificationBanner.draft.description')}
            </p>
          </div>
        </div>

        <Link
          to="/onboarding/complete-profile"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold shadow-xs transition-colors shrink-0 self-start sm:self-center"
        >
          <span>{t('orders.verificationBanner.draft.completeAction')}</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  )
}
