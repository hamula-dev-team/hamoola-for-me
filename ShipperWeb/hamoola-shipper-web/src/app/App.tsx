import React from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { isShipperAccountType, usePwaPrompt } from '@hamoola/web-core'
import { PwaUpdateBanner } from '@hamoola/web-ui'
import { CommercialAuthProvider, useCommercialAuth } from '../state/CommercialAuthContext'
import { CommercialWorkspaceProvider } from '../state/CommercialWorkspaceContext'
import { CommercialShell } from '../components/CommercialShell'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { OnboardingPage } from '../pages/OnboardingPage'
import { WelcomeAfterRegisterPage } from '../pages/WelcomeAfterRegisterPage'
import {
  ClarificationPage,
  PendingVerificationPage,
  RejectedPage,
  SuspendedAccountPage,
} from '../pages/VerificationStatusPages'
import { DashboardPage } from '../pages/DashboardPage'
import { CargosPage } from '../pages/CargosPage'
import { CreateCargoPage } from '../pages/CreateCargoPage'
import { CargoDetailsPage } from '../pages/CargoDetailsPage'
import { OffersPage } from '../pages/OffersPage'
import { OrdersPage } from '../pages/OrdersPage'
import { TrackingPage } from '../pages/TrackingPage'
import { SettingsPage } from '../pages/SettingsPage'

function getRouterBasename(): string | undefined {
  const base = import.meta.env.BASE_URL || '/'
  if (base === '/') return undefined
  return base.endsWith('/') ? base.slice(0, -1) : base
}

const ProtectedShipperRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useCommercialAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#047857] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" replace />
  }

  if (user.isRestrictedAccess || user.accountStatus === 'Suspended') {
    if (location.pathname !== '/verification/suspended') {
      return <Navigate to="/verification/suspended" replace />
    }
    return <Outlet />
  }

  if (user.accountType && !isShipperAccountType(user.accountType)) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <h1 className="text-xl font-black text-[#0F172A]">بوابة غير مخصصة لهذا الحساب</h1>
        <p className="text-xs text-[#64748B]">
          هذه البوابة مخصصة لحساب الشاحن فقط ({user.accountType}).
        </p>
        <button
          type="button"
          onClick={() => {
            localStorage.clear()
            window.location.href = `${import.meta.env.BASE_URL}auth/login`
          }}
          className="text-xs font-bold text-[#047857] hover:underline cursor-pointer"
        >
          تبديل الحساب
        </button>
      </div>
    )
  }

  return <Outlet />
}

const PublicOnlyShipperRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useCommercialAuth()
  const location = useLocation()
  if (isLoading) return null
  if (isAuthenticated) {
    const status = user?.verification?.status
    const needsWelcome =
      location.pathname === '/auth/register' &&
      !user?.verificationDeferredAtUtc &&
      status !== 'Submitted' &&
      status !== 'UnderReview' &&
      status !== 'Approved' &&
      status !== 'Rejected' &&
      status !== 'ActionRequired' &&
      status !== 'ClarificationRequested'
    return <Navigate to={needsWelcome ? '/onboarding/welcome' : '/dashboard'} replace />
  }
  return <Outlet />
}

export const App: React.FC = () => {
  const pwa = usePwaPrompt()

  return (
    <CommercialAuthProvider>
      <CommercialWorkspaceProvider>
        <BrowserRouter basename={getRouterBasename()}>
          <Routes>
            <Route element={<PublicOnlyShipperRoute />}>
              <Route path="/auth/login" element={<LoginPage />} />
              <Route path="/auth/register" element={<RegisterPage />} />
              <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            <Route element={<ProtectedShipperRoute />}>
              <Route path="/onboarding/welcome" element={<WelcomeAfterRegisterPage />} />
              <Route path="/verification/suspended" element={<SuspendedAccountPage />} />
              <Route path="/verification/pending" element={<PendingVerificationPage />} />
              <Route path="/verification/clarification" element={<ClarificationPage />} />
              <Route path="/verification/rejected" element={<RejectedPage />} />

              <Route element={<CommercialShell />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/cargos" element={<CargosPage />} />
                <Route path="/cargos/new" element={<CreateCargoPage />} />
                <Route path="/cargos/:id" element={<CargoDetailsPage />} />
                <Route path="/offers" element={<OffersPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/tracking" element={<TrackingPage />} />
                <Route path="/tracking/:orderId" element={<TrackingPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>

        <PwaUpdateBanner
          needRefresh={pwa.needRefresh}
          canInstall={pwa.canInstall}
          onApplyUpdate={() => void pwa.applyUpdate()}
          onDismissUpdate={pwa.dismissUpdate}
          onInstallApp={() => void pwa.promptInstall()}
          onDismissInstall={pwa.dismissInstall}
          appName="شاحن حمولة"
        />
      </CommercialWorkspaceProvider>
    </CommercialAuthProvider>
  )
}

export default App
