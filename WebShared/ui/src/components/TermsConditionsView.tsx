import React from 'react'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AuthSplitShellTheme } from './AuthSplitShell'

export interface TermsConditionsViewProps {
  theme: AuthSplitShellTheme
  onAgree: () => void
  onBack: () => void
}

/**
 * Empty-content Terms & Conditions view per CAND-001 G4 decision.
 * Approval is recorded ONLY when clicking the explicit agree button.
 */
export const TermsConditionsView: React.FC<TermsConditionsViewProps> = ({
  theme,
  onAgree,
  onBack,
}) => {
  const { t } = useTranslation('auth')

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('registration.backToRegistration')}
          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
        >
          <ArrowRight className="h-4 w-4 ltr:rotate-180" />
        </button>
        <h1 className="text-lg font-extrabold text-[#0F172A]">
          {t('registration.termsScreenTitle')}
        </h1>
      </div>

      {/* Empty terms content per approved decision */}
      <div className="min-h-[200px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]" />

      <button
        type="button"
        onClick={onAgree}
        style={{ backgroundColor: theme.primaryColor }}
        className="w-full min-h-[48px] rounded-xl px-4 py-3 text-sm font-bold text-white cursor-pointer"
      >
        {t('registration.termsAgree')}
      </button>
    </div>
  )
}
