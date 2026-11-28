import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { apiClient, ApiClientError } from '../../../core/api/apiClient'
import type { ApiResponse, SubmitVerificationResponse } from '../../../core/api/types'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { AlertTriangle, Edit3, Send, MessageSquare, AlertCircle, Home } from 'lucide-react'

export const ClarificationPage: React.FC = () => {
  const { user, refreshCurrentUser } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const publicNotes = user?.verification?.publicNotes || t('verification.clarification.defaultPublicNotes')

  const handleResubmit = async () => {
    setIsSubmitting(true)
    setError(null)
    try {
      const response = await apiClient.post<ApiResponse<SubmitVerificationResponse>>(
        '/api/user-management/verifications',
        {}
      )

      if (response.succeeded) {
        await refreshCurrentUser()
        navigate('/verification/pending', { replace: true })
      } else {
        setError(response.message || t('verification.clarification.errors.resubmitFailed'))
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('verification.clarification.errors.resubmitError'))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <HamoolaCard className="p-6 sm:p-8 shadow-md border-[#FDE68A] bg-white space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-[#E2E8F0]">
            <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-block text-[11px] font-bold text-[#D97706]">
                {t('verification.clarification.badge')}
              </span>
              <h1 className="text-lg sm:text-xl font-black text-[#0F172A]">
                {t('verification.clarification.title')}
              </h1>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2.5 text-xs text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Reviewer Notes */}
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
              <MessageSquare className="w-4 h-4 text-[#D97706]" />
              <span>{t('verification.clarification.notesTitle')}</span>
            </div>
            <div className="p-3.5 bg-white rounded-lg border border-[#FDE68A]">
              <p className="text-sm font-semibold text-[#0F172A] leading-relaxed select-text">
                {publicNotes}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <HamoolaButton
                type="button"
                variant="outline"
                size="md"
                className="flex-1 sm:flex-initial"
                onClick={() => navigate('/onboarding/complete-profile')}
                leftIcon={<Edit3 className="w-4 h-4" />}
              >
                {t('verification.clarification.editButton')}
              </HamoolaButton>

              <HamoolaButton
                type="button"
                variant="ghost"
                size="md"
                onClick={() => navigate('/')}
                leftIcon={<Home className="w-4 h-4" />}
              >
                {t('verification.clarification.goToHome')}
              </HamoolaButton>
            </div>

            <HamoolaButton
              type="button"
              variant="primary"
              size="lg"
              className="w-full sm:w-auto"
              isLoading={isSubmitting}
              onClick={handleResubmit}
              leftIcon={<Send className="w-4 h-4" />}
            >
              {t('verification.clarification.resubmitButton')}
            </HamoolaButton>
          </div>
        </HamoolaCard>
      </main>
    </div>
  )
}
