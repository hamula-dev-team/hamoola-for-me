import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { Clock, CheckCircle2, ShieldCheck, RefreshCw, FileText, Home } from 'lucide-react'

export const PendingVerificationPage: React.FC = () => {
  const { user, refreshCurrentUser } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      const updatedUser = await refreshCurrentUser()
      const status = updatedUser?.verification?.status
      if (status === 'ClarificationRequested' || status === 'ActionRequired') {
        navigate('/verification/clarification', { replace: true })
      } else if (status === 'Approved') {
        navigate('/', { replace: true })
      } else if (status === 'Rejected') {
        navigate('/verification/rejected', { replace: true })
      }
    } finally {
      setIsRefreshing(false)
    }
  }

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return t('common.dash')
    try {
      return new Date(isoString).toLocaleDateString('ar-YE-u-ca-gregory', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return isoString
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <HamoolaCard className="p-6 sm:p-10 shadow-md border-[#E2E8F0] space-y-8 text-center">
          {/* Status Header */}
          <div className="space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mx-auto border border-[#FDE68A]">
              <Clock className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              {t('verification.pending.title')}
            </h1>
          </div>

          {/* 3-Stage Visual Progress Track */}
          <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto">
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              <span className="text-xs font-bold text-[#065F46]">{t('verification.pending.stageSubmitted')}</span>
            </div>

            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDBA74] ring-2 ring-[#FF6B00]/15 flex flex-col items-center gap-1.5">
              <Clock className="w-5 h-5 text-[#D97706]" />
              <span className="text-xs font-bold text-[#92400E]">{t('verification.pending.stageReview')}</span>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] opacity-65 flex flex-col items-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-[#94A3B8]" />
              <span className="text-xs font-bold text-[#64748B]">{t('verification.pending.stageApproved')}</span>
            </div>
          </div>

          {/* Compact Metadata Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-right">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <dt className="text-[#64748B]">{t('verification.pending.submissionNumberLabel')}</dt>
              <dd className="font-mono tabular-nums font-bold text-[#0F172A] mt-1" dir="ltr">
                #{user?.verification?.submissionNumber || 1}
              </dd>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <dt className="text-[#64748B]">{t('verification.pending.submittedAtLabel')}</dt>
              <dd className="font-semibold text-[#0F172A] tabular-nums mt-1" dir="ltr">
                {formatDate(user?.verification?.submittedAtUtc)}
              </dd>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <dt className="text-[#64748B]">{t('verification.pending.currentStatusLabel')}</dt>
              <dd className="font-bold text-[#D97706] mt-1">
                {t('verification.pending.currentStatusValue')}
              </dd>
            </div>
          </dl>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <HamoolaButton
              type="button"
              variant="primary"
              size="md"
              isLoading={isRefreshing}
              onClick={handleRefresh}
              leftIcon={<RefreshCw className="w-4 h-4" />}
            >
              {t('verification.pending.refreshStatus')}
            </HamoolaButton>

            <HamoolaButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/settings?tab=verification')}
              leftIcon={<FileText className="w-4 h-4" />}
            >
              {t('verification.pending.viewProfile')}
            </HamoolaButton>

            <HamoolaButton
              type="button"
              variant="ghost"
              size="md"
              onClick={() => navigate('/')}
              leftIcon={<Home className="w-4 h-4" />}
            >
              {t('verification.pending.goToHome')}
            </HamoolaButton>
          </div>
        </HamoolaCard>
      </main>
    </div>
  )
}
