import { type ReactNode, lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AppIcon } from '../shared/components/icons/AppIcon.tsx';
import { PlannedFeaturePage } from '../shared/pages/PlannedFeaturePage.tsx';
import { usePartnerSession } from '../shared/session/partnerSession.ts';
import { PARTNER_EXPIRED_NOTICE_KEY } from '../shared/session/sessionManager.ts';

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
const VerifyPartnerPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.VerifyPartnerPage };
});
const AccountSecurityPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.AccountSecurityPage };
});
const PartnerProfilePage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.PartnerProfilePage };
});
const NotificationsPage = lazy(async () => {
  const m = await import('../features/portal/index.ts');
  return { default: m.NotificationsPage };
});
const MarketplaceLoadsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MarketplaceLoadsPage };
});
const MarketplaceLoadDetailsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MarketplaceLoadDetailsPage };
});
const MyBidsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MyBidsPage };
});
const ExecutionTripsPage = lazy(async () => {
  const m = await import('../features/execution/index.ts');
  return { default: m.ExecutionTripsPage };
});
const TripExecutionRoomPage = lazy(async () => {
  const m = await import('../features/execution/index.ts');
  return { default: m.TripExecutionRoomPage };
});
const OutboundLoadsPage = lazy(async () => {
  const m = await import('../features/outbound-loads/index.ts');
  return { default: m.OutboundLoadsPage };
});
const OutboundLoadEditorPage = lazy(async () => {
  const m = await import('../features/outbound-loads/index.ts');
  return { default: m.OutboundLoadEditorPage };
});
const OutboundLoadDetailPage = lazy(async () => {
  const m = await import('../features/outbound-loads/index.ts');
  return { default: m.OutboundLoadDetailPage };
});
const PartnerWalletPage = lazy(async () => {
  const m = await import('../features/wallet/index.ts');
  return { default: m.PartnerWalletPage };
});
const PartnerFinancialAccountsPage = lazy(async () => {
  const m = await import('../features/financial-accounts/index.ts');
  return { default: m.PartnerFinancialAccountsPage };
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
  const { user, isAuthenticated, isBootstrapping } = usePartnerSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    let hasExpiredNotice = false;
    try {
      hasExpiredNotice =
        window.sessionStorage.getItem(PARTNER_EXPIRED_NOTICE_KEY) === '1';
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
  const { isAuthenticated, isBootstrapping } = usePartnerSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated, isBootstrapping } = usePartnerSession();
  if (isBootstrapping) {
    return <SessionBootstrapScreen />;
  }
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

function PartnerSessionEffects() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const {
    securityBlockReason,
    clearSecurityBlock,
    pendingReloadNotice,
    applyReloadNoticeRefresh,
    dismissReloadNotice,
  } = usePartnerSession();

  useEffect(() => {
    if (!securityBlockReason) return;
    const targetReason = securityBlockReason;
    clearSecurityBlock();
    navigate(`/security-block?reason=${targetReason}`, { replace: true });
  }, [securityBlockReason, clearSecurityBlock, navigate]);

  if (!pendingReloadNotice) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-4 z-[85] mx-auto flex w-[calc(100%-2rem)] max-w-xl items-center justify-between gap-3 rounded-2xl border border-info-border bg-info-soft px-4 py-3 text-[13px] font-bold text-info-strong shadow-lg backdrop-blur-xs"
    >
      <div className="flex items-center gap-2.5">
        <AppIcon name="info" size="sm" className="shrink-0" />
        <span>{t('session.reloadNoticeMessage')}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => void applyReloadNoticeRefresh()}
          className="rounded-xl bg-primary px-3 py-1.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
        >
          {t('actions.refresh')}
        </button>
        <button
          type="button"
          onClick={dismissReloadNotice}
          aria-label={t('actions.close')}
          className="rounded-lg p-1 opacity-75 hover:opacity-100"
        >
          <AppIcon name="x" size="sm" />
        </button>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <PartnerSessionEffects />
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
            path="/account/security"
            element={
              <RequireAuth>
                <AccountSecurityPage />
              </RequireAuth>
            }
          />
          <Route
            path="/account/profile"
            element={
              <RequireAuth>
                <PartnerProfilePage />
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
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/verify-partner"
            element={
              <RequireAuth>
                <VerifyPartnerPage />
              </RequireAuth>
            }
          />

          <Route
            path="/marketplace/loads"
            element={
              <RequireAuth>
                <MarketplaceLoadsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/marketplace/loads/:publishingCycleId"
            element={
              <RequireAuth>
                <MarketplaceLoadDetailsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/marketplace/my-bids"
            element={
              <RequireAuth>
                <MyBidsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/execution"
            element={
              <RequireAuth>
                <ExecutionTripsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/execution/:loadId"
            element={
              <RequireAuth>
                <TripExecutionRoomPage />
              </RequireAuth>
            }
          />
          <Route
            path="/fleet"
            element={
              <RequireAuth>
                <PlannedFeaturePage titleKey="nav.items.fleet" icon="truck" />
              </RequireAuth>
            }
          />
          <Route
            path="/outbound-loads"
            element={
              <RequireAuth>
                <OutboundLoadsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/outbound-loads/new"
            element={
              <RequireAuth>
                <OutboundLoadEditorPage />
              </RequireAuth>
            }
          />
          <Route
            path="/outbound-loads/:loadId/edit"
            element={
              <RequireAuth>
                <OutboundLoadEditorPage />
              </RequireAuth>
            }
          />
          <Route
            path="/outbound-loads/:loadId"
            element={
              <RequireAuth>
                <OutboundLoadDetailPage />
              </RequireAuth>
            }
          />
          <Route
            path="/wallet"
            element={
              <RequireAuth>
                <PartnerWalletPage />
              </RequireAuth>
            }
          />
          <Route
            path="/financial-accounts"
            element={
              <RequireAuth>
                <PartnerFinancialAccountsPage />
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

export { AppRouter as PartnerRouter };
