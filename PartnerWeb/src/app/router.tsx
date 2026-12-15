import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  ForgotPasswordPage,
  LoginPage,
  OtpVerificationPage,
  RegisterPage,
  SetPasswordPage,
} from '../features/auth/index.ts';
import {
  AssignmentsPage,
  FleetDriversPage,
  PartnerHomePage,
  ProfileDocumentsPage,
  VehiclesPage,
  VerificationWizardPage,
} from '../features/portal/index.ts';
import { usePartnerSession } from '../shared/session/partnerSession.ts';

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = usePartnerSession();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated } = usePartnerSession();
  if (isAuthenticated) {
    return <Navigate to="/home" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated } = usePartnerSession();
  return <Navigate to={isAuthenticated ? '/home' : '/login'} replace />;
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
          path="/otp"
          element={
            <GuestOnly>
              <OtpVerificationPage />
            </GuestOnly>
          }
        />
        <Route
          path="/set-password"
          element={
            <GuestOnly>
              <SetPasswordPage />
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
          path="/home"
          element={
            <RequireAuth>
              <PartnerHomePage />
            </RequireAuth>
          }
        />
        <Route
          path="/verification"
          element={
            <RequireAuth>
              <VerificationWizardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/vehicles"
          element={
            <RequireAuth>
              <VehiclesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/drivers"
          element={
            <RequireAuth>
              <FleetDriversPage />
            </RequireAuth>
          }
        />
        <Route
          path="/fleet/drivers"
          element={
            <RequireAuth>
              <FleetDriversPage />
            </RequireAuth>
          }
        />
        <Route
          path="/fleet/assignments"
          element={
            <RequireAuth>
              <AssignmentsPage />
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

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
