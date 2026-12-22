import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  ForgotPasswordPage,
  LoginPage,
  PendingDeletionPage,
  RegisterPage,
  SecurityBlockPage,
} from '../features/auth/index.ts';
import {
  AccountSecurityPage,
  DashboardPage,
  ProfileDocumentsPage,
  ShipmentsPage,
  UpgradeBusinessPage,
  VerifyIdentityPage,
} from '../features/portal/index.ts';
import { useShipperSession } from '../shared/session/shipperSession.ts';

function SessionBootstrapScreen() {
  const { t } = useTranslation('common');
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 dark:bg-[#0B1120]">
      <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5 text-[14px] font-bold text-[#0F172A] shadow-xs dark:border-[#293548] dark:bg-[#131C31] dark:text-[#F1F5F9]">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-[#0F4C81] border-t-transparent dark:border-[#60A5FA] dark:border-t-transparent"
        />
        <span>{t('session.loading')}</span>
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user, isAuthenticated, isBootstrapping } = useShipperSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    let hasExpiredNotice = false;
    try {
      hasExpiredNotice =
        window.sessionStorage.getItem('hamoola_shipperweb_expired_notice') === '1';
    } catch {
      hasExpiredNotice = false;
    }
    if (returnTo && returnTo !== '/' && !returnTo.startsWith('/login')) {
      const target = hasExpiredNotice
        ? `/login?reason=session_expired&returnTo=${encodeURIComponent(returnTo)}`
        : `/login?returnTo=${encodeURIComponent(returnTo)}`;
      return <Navigate to={target} replace />;
    }
    return (
      <Navigate
        to={hasExpiredNotice ? '/login?reason=session_expired' : '/login'}
        replace
      />
    );
  }
  if (user?.globalStatus === 'PENDING_DELETION' && location.pathname !== '/account/pending-deletion') {
    return <Navigate to="/account/pending-deletion" replace />;
  }
  if (user?.globalStatus !== 'PENDING_DELETION' && location.pathname === '/account/pending-deletion') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isBootstrapping } = useShipperSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated, isBootstrapping } = useShipperSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestOnly>
              <ForgotPasswordPage />
            </GuestOnly>
          }
        />
        <Route
          path="/security-block"
          element={
            <GuestOnly>
              <SecurityBlockPage />
            </GuestOnly>
          }
        />

        <Route
          path="/account/pending-deletion"
          element={
            <RequireAuth>
              <PendingDeletionPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/security"
          element={
            <RequireAuth>
              <AccountSecurityPage />
            </RequireAuth>
          }
        />

        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/shipments"
          element={
            <RequireAuth>
              <ShipmentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/documents"
          element={
            <RequireAuth>
              <ProfileDocumentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/verify-identity"
          element={
            <RequireAuth>
              <VerifyIdentityPage />
            </RequireAuth>
          }
        />
        <Route
          path="/upgrade-business"
          element={
            <RequireAuth>
              <UpgradeBusinessPage />
            </RequireAuth>
          }
        />

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
