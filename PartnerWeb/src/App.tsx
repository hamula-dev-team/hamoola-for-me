import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  AuthSplitShell,
  FirstRegistrationView,
  LanguageSwitcher,
  TermsConditionsView,
  type AuthSplitShellTheme,
  type WebFirstRegistrationPayload,
} from '@hamoola/web-ui'

const PARTNER_WEB_THEME: AuthSplitShellTheme = {
  primaryColor: '#1D4ED8',
  accentColor: '#FFC107',
  softSurfaceColor: '#E7F1FF',
}

export interface PartnerAppProps {
  onSubmitRegistration?: (payload: WebFirstRegistrationPayload) => Promise<void>
}

function PartnerRegistrationFlow({ onSubmitRegistration }: PartnerAppProps) {
  const { t } = useTranslation('auth')
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)

  return (
    <AuthSplitShell
      portalLabel={t('portal.title')}
      portalSubtitle={t('portal.registerTitle')}
      theme={PARTNER_WEB_THEME}
      headerTrailing={<LanguageSwitcher />}
    >
      <Routes>
        <Route path="/" element={<Navigate to="/register" replace />} />
        <Route
          path="/register"
          element={
            <FirstRegistrationView
              primaryIntent="TransportPartner"
              theme={PARTNER_WEB_THEME}
              fullName={fullName}
              phoneNumber={phoneNumber}
              termsAccepted={termsAccepted}
              onFullNameChange={setFullName}
              onPhoneNumberChange={setPhoneNumber}
              onOpenTerms={() => navigate('/register/terms')}
              onNavigateToLogin={() => navigate('/login')}
              onSubmit={onSubmitRegistration}
            />
          }
        />
        <Route
          path="/register/terms"
          element={
            <TermsConditionsView
              theme={PARTNER_WEB_THEME}
              onAgree={() => {
                setTermsAccepted(true)
                navigate('/register')
              }}
              onBack={() => navigate('/register')}
            />
          }
        />
        <Route
          path="/login"
          element={
            <div className="space-y-4 text-center py-6">
              <h1 className="text-xl font-extrabold text-[#0F172A]">
                {t('portal.loginTitle')}
              </h1>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="text-sm font-bold hover:underline cursor-pointer"
                style={{ color: PARTNER_WEB_THEME.primaryColor }}
              >
                {t('registration.backToRegistration')}
              </button>
            </div>
          }
        />
      </Routes>
    </AuthSplitShell>
  )
}

export default function App(props: PartnerAppProps) {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <PartnerRegistrationFlow {...props} />
    </BrowserRouter>
  )
}
