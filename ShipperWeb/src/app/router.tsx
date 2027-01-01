import { type ReactNode, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { useShipperSession } from '../shared/session/shipperSession.ts';

const LoginPage = lazy(async () => {
  const m = await import('../features/auth/index.ts');
  return { default: m.LoginPage };
});
const RegisterPage = lazy(async () => {
  const m = await import('../features/auth/index.ts');
  return { default: m.RegisterPage };
});
const ForgotPasswordPage = lazy(async () => {
  const m = await import('../features/auth/index.ts');
  return { default: m.ForgotPasswordPage };
});
const SecurityBlockPage = lazy(async () => {
  const m = await import('../features/auth/index.ts');
  return { default: m.SecurityBlockPage };
});
const PendingDeletionPage = lazy(async () => {
  const m = await import('../features/auth/index.ts');
  return { default: m.PendingDeletionPage };
});
const DashboardPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.DashboardPage };
});
const AccountSecurityPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.AccountSecurityPage };
});
const ProfileDocumentsPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.ProfileDocumentsPage };
});
const VerifyIdentityPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.VerifyIdentityPage };
});
const UpgradeBusinessPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.UpgradeBusinessPage };
});
const NotificationsPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.NotificationsPage };
});
const DraftsListPage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.DraftsListPage };
});
const BulkLoadCreationPage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.BulkLoadCreationPage };
});
const LoadDraftWorkspacePage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.LoadDraftWorkspacePage };
});
const SavedLocationsPage = lazy(async () => {
  const m = await import('../features/saved-locations/index.ts');
  return { default: m.SavedLocationsPage };
});
const MyCargoSuggestionsPage = lazy(async () => {
  const m = await import('../features/cargo-suggestions/index.ts');
  return { default: m.MyCargoSuggestionsPage };
});
const ActiveLoadsPage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.ActiveLoadsPage };
});
const ActiveLoadMarketplacePage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.ActiveLoadMarketplacePage };
});
const ShipperWalletPage = lazy(async () => {
  const m = await import('../features/wallet/index.ts');
  return { default: m.ShipperWalletPage };
});
const ShipperFinancialAccountsPage = lazy(async () => {
  const m = await import('../features/financial-accounts/index.ts');
  return { default: m.ShipperFinancialAccountsPage };
});
const NotificationsInboxPage = lazy(async () => {
  const m = await import('../features/notifications/index.ts');
  return { default: m.NotificationsInboxPage };
});

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

function SessionBootstrapScreen() {
  const { t } = useTranslation('common');
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-line-subtle bg-surface px-5 py-3.5 text-[14px] font-bold text-ink shadow-xs">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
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
        window.sessionStorage.getItem('hamoola_shipperweb_expired_notice') ===
        '1';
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
  if (
    user?.globalStatus === 'PENDING_DELETION' &&
    location.pathname !== '/account/pending-deletion'
  ) {
    return <Navigate to="/account/pending-deletion" replace />;
  }
  if (
    user?.globalStatus !== 'PENDING_DELETION' &&
    location.pathname === '/account/pending-deletion'
  ) {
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
      <Suspense fallback={<RouteFallback />}>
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
          <Route path="/security-block" element={<SecurityBlockPage />} />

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
          <Route
            path="/notifications"
            element={
              <RequireAuth>
                <NotificationsPage />
              </RequireAuth>
            }
          />

          {/* Replace legacy /shipments placeholder with real features/loads workspace */}
          <Route
            path="/shipments"
            element={<Navigate to="/loads/drafts" replace />}
          />
          <Route
            path="/loads/drafts"
            element={
              <RequireAuth>
                <DraftsListPage />
              </RequireAuth>
            }
          />
          <Route
            path="/loads/new"
            element={
              <RequireAuth>
                <LoadDraftWorkspacePage />
              </RequireAuth>
            }
          />
          <Route
            path="/loads/drafts/new"
            element={<Navigate to="/loads/new" replace />}
          />
          <Route
            path="/loads/bulk-create"
            element={
              <RequireAuth>
                <BulkLoadCreationPage />
              </RequireAuth>
            }
          />
          <Route
            path="/loads/drafts/:loadId"
            element={
              <RequireAuth>
                <LoadDraftWorkspacePage />
              </RequireAuth>
            }
          />
          <Route
            path="/loads/active"
            element={
              <RequireAuth>
                <ActiveLoadsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/loads/active/:loadId"
            element={
              <RequireAuth>
                <ActiveLoadMarketplacePage />
              </RequireAuth>
            }
          />
          <Route
            path="/saved-locations"
            element={
              <RequireAuth>
                <SavedLocationsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/cargo-suggestions"
            element={
              <RequireAuth>
                <MyCargoSuggestionsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/wallet"
            element={
              <RequireAuth>
                <ShipperWalletPage />
              </RequireAuth>
            }
          />
          <Route
            path="/financial-accounts"
            element={
              <RequireAuth>
                <ShipperFinancialAccountsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/notifications"
            element={
              <RequireAuth>
                <NotificationsInboxPage />
              </RequireAuth>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export { AppRouter as ShipperRouter };
