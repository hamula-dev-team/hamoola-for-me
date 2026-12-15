import type { ReactNode } from 'react';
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

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useShipperSession();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useShipperSession();
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated } = useShipperSession();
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
