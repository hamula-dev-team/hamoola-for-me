import React from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useI18n } from '../i18n'
import { LoginPage } from '../../features/auth/pages/LoginPage'
import { RegisterPage } from '../../features/auth/pages/RegisterPage'
import { ForgotPasswordPage } from '../../features/auth/pages/ForgotPasswordPage'
import { CompleteProfilePage } from '../../features/onboarding/pages/CompleteProfilePage'
import { ReviewSubmitPage } from '../../features/onboarding/pages/ReviewSubmitPage'
import { PendingVerificationPage } from '../../features/verification/pages/PendingVerificationPage'
import { ClarificationPage } from '../../features/verification/pages/ClarificationPage'
import { RejectedPage } from '../../features/verification/pages/RejectedPage'
import { DashboardPage } from '../../features/dashboard/pages/DashboardPage'
import { LoadsPage } from '../../features/loads/pages/LoadsPage'
import { OrdersPage } from '../../features/orders/pages/OrdersPage'
import { PrivateLoadsPage } from '../../features/private-loads/pages/PrivateLoadsPage'
import { DriversPage } from '../../features/drivers/pages/DriversPage'
import { MapPage } from '../../features/map/pages/MapPage'
import { TripsPage } from '../../features/trips/pages/TripsPage'
import { VehiclesStagePlaceholderPage } from '../../features/vehicles/pages/VehiclesStagePlaceholderPage'
import { WalletPage } from '../../features/wallet/pages/WalletPage'
import { TransactionsPage } from '../../features/transactions/pages/TransactionsPage'
import { NotificationsPage } from '../../features/notifications/pages/NotificationsPage'
import { SettingsPage } from '../../features/settings/pages/SettingsPage'
import { AppShell } from '../../shared/layouts/AppShell'
import { ShieldAlert } from 'lucide-react'

const LegacyOrdersRedirect: React.FC = () => {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const tab = params.get('tab')

  if (location.pathname === '/orders/outgoing' || tab === 'published') {
    return <Navigate to="/loads/mine" replace />
  }
  if (tab === 'assigned') {
    return <Navigate to="/loads/trips" replace />
  }
  return <Navigate to="/loads/private" replace />
}

// Root redirect that routes based on GET /api/me status
const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const { t } = useI18n()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#D92D20] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#0F172A]">{t('common.verifyingOfficeStatus')}</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" replace />
  }

  if (
    user.accountType &&
    user.accountType !== 'TransportOffice' &&
    user.accountType !== 'TransportCompany'
  ) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#EF4444] flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#0F172A]">{t('common.unauthorized.title')}</h2>
        <p className="text-xs text-[#64748B] max-w-sm mt-1 mb-6">
          {t('common.unauthorized.message', { accountType: user.accountType })}
        </p>
        <button
          onClick={() => {
            localStorage.clear()
            window.location.href = '/auth/login'
          }}
          className="text-xs font-semibold text-[#FF6B00] hover:underline cursor-pointer"
        >
          {t('common.unauthorized.switchAccount')}
        </button>
      </div>
    )
  }

  // Any authenticated TransportOffice or TransportCompany account lands directly on the unified Dashboard.
  return (
    <AppShell>
      <DashboardPage />
    </AppShell>
  )
}

// Protected Route Guard
const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth()
  const { t } = useI18n()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#D92D20] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#0F172A]">{t('common.loadingData')}</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />
  }

  if (
    user?.accountType &&
    user.accountType !== 'TransportOffice' &&
    user.accountType !== 'TransportCompany'
  ) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

// Public Only Route Guard
const PublicOnlyRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth()
  const { t } = useI18n()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#D92D20] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#0F172A]">{t('common.loading')}</p>
      </div>
    )
  }

  if (isAuthenticated) {
    // Preserve immediate onboarding entry right after signup when verification is not submitted yet
    const status = user?.verification?.status
    const needsInitialOnboarding =
      location.pathname === '/auth/register' &&
      status !== 'Submitted' &&
      status !== 'Approved' &&
      status !== 'Rejected' &&
      status !== 'ClarificationRequested'

    return <Navigate to={needsInitialOnboarding ? '/onboarding/complete-profile' : '/'} replace />
  }

  return <Outlet />
}

// Development/UI-preview route guard: real authenticated accounts are redirected back to '/'
const PreviewOnlyRoute: React.FC = () => {
  const { isAuthenticated, user } = useAuth()
  if (isAuthenticated || user) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Standalone UI Preview Routes (Unauthenticated Preview / Dev Only) */}
        <Route element={<PreviewOnlyRoute />}>
          <Route
            path="/dashboard-preview"
            element={
              <AppShell previewMode>
                <DashboardPage previewMode />
              </AppShell>
            }
          />
          <Route
            path="/loads-preview"
            element={
              <AppShell previewMode>
                <LoadsPage previewMode />
              </AppShell>
            }
          />
          <Route
            path="/orders-preview"
            element={
              <AppShell previewMode>
                <OrdersPage previewMode defaultTab="incoming" />
              </AppShell>
            }
          />
          <Route path="/preview" element={<AppShell previewMode />}>
            <Route index element={<DashboardPage previewMode />} />
            <Route path="dashboard" element={<DashboardPage previewMode />} />
            <Route path="loads/market" element={<LoadsPage previewMode />} />
            <Route path="loads/private" element={<PrivateLoadsPage previewMode />} />
            <Route path="loads/mine" element={<OrdersPage previewMode defaultTab="published" />} />
            <Route path="loads/trips" element={<TripsPage />} />
            <Route path="drivers/network" element={<DriversPage />} />
            <Route path="drivers/internal" element={<DriversPage />} />
            <Route path="vehicles" element={<VehiclesStagePlaceholderPage previewMode />} />
            <Route path="map" element={<MapPage />} />
          </Route>
        </Route>

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<RootRedirect />} />

          {/* Onboarding & Verification standalone routes */}
          <Route path="/onboarding/complete-profile" element={<CompleteProfilePage />} />
          <Route path="/onboarding/review-submit" element={<ReviewSubmitPage />} />
          <Route path="/verification/pending" element={<PendingVerificationPage />} />
          <Route path="/verification/clarification" element={<ClarificationPage />} />
          <Route path="/verification/rejected" element={<RejectedPage />} />

          {/* Main Transport Office / Company Cargo-Centric Shell Routes */}
          <Route element={<AppShell />}>
            <Route path="/loads/market" element={<LoadsPage />} />
            <Route path="/loads/private" element={<PrivateLoadsPage />} />
            <Route path="/loads/mine" element={<OrdersPage defaultTab="published" />} />
            <Route path="/loads/trips" element={<TripsPage />} />
            <Route path="/drivers/network" element={<DriversPage />} />
            <Route path="/drivers/internal" element={<DriversPage />} />
            <Route path="/vehicles" element={<VehiclesStagePlaceholderPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/wallet" element={<WalletPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          {/* Legacy compatibility redirects */}
          <Route path="/loads" element={<Navigate to="/loads/market" replace />} />
          <Route path="/orders" element={<LegacyOrdersRedirect />} />
          <Route path="/orders/outgoing" element={<LegacyOrdersRedirect />} />
          <Route path="/orders/incoming" element={<LegacyOrdersRedirect />} />
          <Route path="/drivers" element={<Navigate to="/drivers/network" replace />} />
          <Route path="/trips" element={<Navigate to="/loads/trips" replace />} />
          <Route path="/dashboard" element={<Navigate to="/settings?tab=verification" replace />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
