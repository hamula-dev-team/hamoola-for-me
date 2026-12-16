import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
} from '../features/auth/index.ts';
import {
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
  const { isAuthenticated, isBootstrapping } = useShipperSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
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
