import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { XCircle, HelpCircle, Home, FileText } from 'lucide-react'

export const RejectedPage: React.FC = () => {
  const { user } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  const publicNotes = user?.verification?.publicNotes

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <HamoolaCard className="p-6 sm:p-10 shadow-md border-[#FECACA] text-center space-y-6">
          <div className="space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#EF4444] flex items-center justify-center mx-auto border border-[#FECACA]">
              <XCircle className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              {t('verification.rejected.title')}
            </h1>
          </div>

          {publicNotes && (
            <div className="max-w-md mx-auto bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 text-right space-y-1">
              <span className="text-xs font-bold text-[#991B1B] block">
                {t('verification.rejected.notesHeading')}
              </span>
              <p className="text-xs text-[#7F1D1D] leading-relaxed font-semibold">
                {publicNotes}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <HamoolaButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => navigate('/settings?tab=verification')}
              leftIcon={<FileText className="w-4 h-4" />}
            >
              {t('verification.rejected.viewDetails')}
            </HamoolaButton>

            <HamoolaButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/')}
              leftIcon={<Home className="w-4 h-4" />}
            >
              {t('verification.rejected.goToHome')}
            </HamoolaButton>
          </div>

          <div className="max-w-md mx-auto bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 text-right space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#334155]">
              <HelpCircle className="w-4 h-4 text-[#64748B]" />
              <span>{t('verification.rejected.supportTitle')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#0F172A]">
              <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">{t('verification.rejected.supportEmailLabel')}</span>
                <span className="font-mono font-semibold" dir="ltr">
                  {t('verification.rejected.supportEmailValue')}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">{t('verification.rejected.supportPhoneLabel')}</span>
                <span className="font-mono font-semibold" dir="ltr">
                  {t('verification.rejected.supportPhoneValue')}
                </span>
              </div>
            </div>
          </div>
        </HamoolaCard>
      </main>
    </div>
  )
}
