import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { usePwaPrompt } from '@hamoola/web-core'
import { PwaUpdateBanner } from '@hamoola/web-ui'
import { MainAuthProvider } from '../core/auth/MainAuthContext'
import { PublicLayout } from '../features/public/components/PublicLayout'
import { HomePage } from '../features/public/pages/HomePage'
import { ServicesPage } from '../features/public/pages/ServicesPage'
import { AuthEntrySelectPage } from '../features/auth/pages/AuthEntrySelectPage'
import { PortalLoginPage } from '../features/auth/pages/PortalLoginPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { SuspendedAccountPage } from '../features/auth/pages/SuspendedAccountPage'

export const App: React.FC = () => {
  const { needRefresh, canInstall, applyUpdate, dismissUpdate, promptInstall, dismissInstall } =
    usePwaPrompt()

  return (
    <BrowserRouter>
      <MainAuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/services" element={<ServicesPage />} />
          </Route>

          <Route path="/auth/login" element={<AuthEntrySelectPage />} />
          <Route path="/auth/login/shipper" element={<PortalLoginPage mode="shipper" />} />
          <Route path="/auth/login/partner" element={<PortalLoginPage mode="partner" />} />

          <Route path="/auth/register" element={<RegisterPage />} />
          <Route
            path="/auth/register/shipper"
            element={<RegisterPage defaultAccountType="Shipper" />}
          />
          <Route
            path="/auth/register/partner"
            element={<RegisterPage defaultAccountType="TransportPartner" />}
          />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth/suspended" element={<SuspendedAccountPage />} />

          <Route path="/login" element={<Navigate to="/auth/login" replace />} />
          <Route path="/register" element={<Navigate to="/auth/register" replace />} />
          <Route path="/forgot-password" element={<Navigate to="/auth/forgot-password" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <PwaUpdateBanner
          needRefresh={needRefresh}
          canInstall={canInstall}
          onApplyUpdate={applyUpdate}
          onDismissUpdate={dismissUpdate}
          onInstallApp={promptInstall}
          onDismissInstall={dismissInstall}
          appName="منصة حمولة"
        />
      </MainAuthProvider>
    </BrowserRouter>
  )
}

export default App
