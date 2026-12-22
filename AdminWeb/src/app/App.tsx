import { useEffect } from 'react';
import { AdminStoreProvider } from '../shared/admin/AdminStoreContext.tsx';
import { useAdminStore } from '../shared/admin/adminStore.ts';
import { configureAdminAuthBridge } from '../shared/api/httpClient.ts';
import { AdminSessionProvider } from '../shared/auth/adminSession.tsx';
import {
  type AdminPortalRole,
  useAdminSession,
} from '../shared/auth/adminSessionContext.ts';
import { SessionExpiredReauthModal } from '../shared/auth/SessionExpiredReauthModal.tsx';
import {
  getActiveAdminToken,
  tryRefreshAdminSession,
} from '../shared/auth/sessionManager.ts';
import { ConnectivityBanner } from '../shared/connectivity/ConnectivityBanner.tsx';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function derivePortalRole(roles: string[], department: string): AdminPortalRole {
  if (roles.includes('SUPER_ADMIN')) return 'SuperAdmin';
  if (roles.includes('FINANCE_AUDITOR') || department === 'FINANCE') {
    return 'FinanceAdmin';
  }
  return 'Admin';
}

function AdminSessionAndOverlaysBridge() {
  const {
    isAuthenticated,
    reauthRequired,
    currentStaff,
    reauthenticateSession,
    signOut,
  } = useAdminStore();
  const { role, setRole } = useAdminSession();

  useEffect(() => {
    configureAdminAuthBridge({
      getAccessToken: getActiveAdminToken,
      refreshSession: async () => {
        const lang = document.documentElement.lang?.toLowerCase().startsWith('en')
          ? 'en'
          : 'ar';
        const refreshed = await tryRefreshAdminSession(
          lang,
          getActiveAdminToken(),
        );
        return refreshed.outcome === 'refreshed' ? refreshed.accessToken : null;
      },
    });
    return () => configureAdminAuthBridge(null);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const derived = derivePortalRole(
      currentStaff.roles,
      currentStaff.departmentCode,
    );
    if (derived !== role) {
      setRole(derived);
    }
  }, [isAuthenticated, currentStaff.roles, currentStaff.departmentCode, role, setRole]);

  return (
    <>
      <ConnectivityBanner />
      <SessionExpiredReauthModal
        isOpen={reauthRequired}
        email={currentStaff.email}
        onReauthenticate={reauthenticateSession}
        onSignOut={signOut}
      />
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AdminStoreProvider>
          <AdminSessionProvider>
            <AdminSessionAndOverlaysBridge />
            <AppRouter />
          </AdminSessionProvider>
        </AdminStoreProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
