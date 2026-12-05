import React, { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import {
  isPartnerAccountType,
  isShipperAccountType,
  type TransportPartnerType,
} from '@hamoola/web-core'
import { useAuth } from '../auth/AuthContext'
import { tokenStorage } from '../api/apiClient'
import { useI18n } from '../i18n'
import { CompleteProfilePage } from '../../features/onboarding/pages/CompleteProfilePage'
import { ReviewSubmitPage } from '../../features/onboarding/pages/ReviewSubmitPage'
import { WelcomeAfterRegisterPage } from '../../features/onboarding/pages/WelcomeAfterRegisterPage'
import { PendingVerificationPage } from '../../features/verification/pages/PendingVerificationPage'
import { ClarificationPage } from '../../features/verification/pages/ClarificationPage'
import { RejectedPage } from '../../features/verification/pages/RejectedPage'
import { SuspendedAccountPage } from '../../features/verification/pages/SuspendedAccountPage'
import { PartnerTypeLicensingPage } from '../../features/partner-licensing/pages/PartnerTypeLicensingPage'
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
import {
  getRouterBasename,
  resolveMainAuthEntryUrl,
  resolveShipperPortalUrl,
} from '../../shared/utils/partnerNavigation'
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

/**
 * External redirect to central MainWeb authentication routes without token URL parameters.
 */
const RedirectToMainAuth: React.FC<{
  target: '/auth/login/partner' | '/auth/register/partner' | '/auth/forgot-password'
}> = ({ target }) => {
  const { isAuthenticated, user } = useAuth()
  useEffect(() => {
    if (!isAuthenticated || !user) {
      window.location.replace(
        resolveMainAuthEntryUrl(target, {
          mainPortalEnvUrl: import.meta.env.VITE_MAIN_PORTAL_URL,
        })
      )
    }
  }, [isAuthenticated, user, target])

  if (isAuthenticated && user && isPartnerAccountType(user.accountType)) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 text-center">
      <div className="w-10 h-10 border-4 border-[#047857] border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-sm font-semibold text-[#0F172A]">جاري التحويل إلى بوابة الدخول الموحدة لمنصة حمولة...</p>
    </div>
  )
}

const UnauthorizedRoleScreen: React.FC<{ accountType: string | null }> = ({ accountType }) => {
  const { t } = useI18n()
  const isShipper = isShipperAccountType(accountType)

  const handleReturnToMainLogin = () => {
    tokenStorage.clearTokens()
    window.location.assign(
      resolveMainAuthEntryUrl('/auth/login/partner', {
        mainPortalEnvUrl: import.meta.env.VITE_MAIN_PORTAL_URL,
      })
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#EF4444] flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-[#0F172A]">{t('common.unauthorized.title')}</h2>
      <p className="text-xs text-[#64748B] max-w-sm mt-1 mb-4">
        {isShipper
          ? 'هذا الحساب خاص ببوابة الشاحن التجاري وليس ببوابة شريك النقل.'
          : t('common.unauthorized.message', { accountType: accountType || 'Unknown' })}
      </p>
      {isShipper && (
        <a
          href={resolveShipperPortalUrl()}
          className="mb-3 inline-flex items-center px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold hover:bg-[#1E40AF]"
        >
          الانتقال إلى بوابة الشاحن التجاري
        </a>
      )}
      <button
        type="button"
        onClick={handleReturnToMainLogin}
        className="text-xs font-semibold text-[#D92D20] hover:underline cursor-pointer"
      >
        {t('common.unauthorized.switchAccount')}
      </button>
    </div>
  )
}

/**
 * Prevents accessing Company-only or Office-only regulatory routes when PartnerType differs.
 */
const PartnerTypeGuard: React.FC<{
  allowedPartnerTypes: TransportPartnerType[]
  children: React.ReactNode
}> = ({ allowedPartnerTypes, children }) => {
  const { partnerType } = useAuth()

  if (!partnerType || !allowedPartnerTypes.includes(partnerType)) {
    const requiredLabel = allowedPartnerTypes.includes('Company') ? 'شركة نقل (Company)' : 'مكتب نقل (Office)'
    return (
      <div dir="rtl" className="max-w-xl mx-auto my-12 p-6 bg-white rounded-2xl border border-[#FECACA] text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-black text-[#0B1120]">صفحة مقيدة حسب نوع شريك النقل</h2>
        <p className="text-xs text-[#475569] leading-relaxed">
          هذه الواجهة متاحة حصراً لحسابات <strong>{requiredLabel}</strong>. نوع حسابك الحالي المعتمد من الخادم هو{' '}
          <span className="font-mono font-bold">{partnerType || 'غير محدد'}</span>.
        </p>
      </div>
    )
  }

  return <>{children}</>
}

// Root redirect that routes strictly via authoritative Backend CurrentUserInfo
const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const { t } = useI18n()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#047857] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#0F172A]">{t('common.verifyingOfficeStatus')}</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <RedirectToMainAuth target="/auth/login/partner" />
  }

  if (user.isRestrictedAccess || user.accountStatus === 'Suspended') {
    return <Navigate to="/verification/suspended" replace />
  }

  if (!isPartnerAccountType(user.accountType)) {
    return <UnauthorizedRoleScreen accountType={user.accountType} />
  }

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
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#047857] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#0F172A]">{t('common.loadingData')}</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <RedirectToMainAuth target="/auth/login/partner" />
  }

  if (user.isRestrictedAccess || user.accountStatus === 'Suspended') {
    if (location.pathname !== '/verification/suspended') {
      return <Navigate to="/verification/suspended" replace />
    }
    return <Outlet />
  }

  if (!isPartnerAccountType(user.accountType)) {
    return <Navigate to="/" replace />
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
    <BrowserRouter basename={getRouterBasename()}>
      <Routes>
        {/* Central MainWeb Auth Redirects */}
        <Route path="/auth/login" element={<RedirectToMainAuth target="/auth/login/partner" />} />
        <Route path="/auth/register" element={<RedirectToMainAuth target="/auth/register/partner" />} />
        <Route path="/auth/forgot-password" element={<RedirectToMainAuth target="/auth/forgot-password" />} />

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
            <Route path="loads/trips" element={<TripsPage previewMode />} />
            <Route path="drivers/network" element={<DriversPage previewMode />} />
            <Route path="drivers/internal" element={<DriversPage previewMode />} />
            <Route path="vehicles" element={<VehiclesStagePlaceholderPage previewMode />} />
            <Route path="map" element={<MapPage previewMode />} />
          </Route>
        </Route>

        {/* Protected Partner Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<RootRedirect />} />

          {/* Onboarding & Verification standalone routes */}
          <Route path="/onboarding/welcome" element={<WelcomeAfterRegisterPage />} />
          <Route path="/onboarding/complete-profile" element={<CompleteProfilePage />} />
          <Route path="/onboarding/review-submit" element={<ReviewSubmitPage />} />
          <Route path="/verification/pending" element={<PendingVerificationPage />} />
          <Route path="/verification/clarification" element={<ClarificationPage />} />
          <Route path="/verification/rejected" element={<RejectedPage />} />
          <Route path="/verification/suspended" element={<SuspendedAccountPage />} />

          {/* Unified Operational Shell Routes */}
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

            {/* Type-conditional Partner Routes */}
            <Route
              path="/company/licensing"
              element={
                <PartnerTypeGuard allowedPartnerTypes={['Company']}>
                  <PartnerTypeLicensingPage requiredPartnerType="Company" />
                </PartnerTypeGuard>
              }
            />
            <Route
              path="/office/licensing"
              element={
                <PartnerTypeGuard allowedPartnerTypes={['Office']}>
                  <PartnerTypeLicensingPage requiredPartnerType="Office" />
                </PartnerTypeGuard>
              }
            />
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
