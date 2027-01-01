import { useEffect } from 'react';
import { AdminStoreProvider } from '../shared/admin/AdminStoreContext.tsx';
import { useAdminStore } from '../shared/admin/adminStore.ts';
import { configureAdminAuthBridge } from '../shared/api/httpClient.ts';
import { SessionExpiredReauthModal } from '../shared/auth/SessionExpiredReauthModal.tsx';
import {
  getActiveAdminToken,
  tryRefreshAdminSession,
} from '../shared/auth/sessionManager.ts';
import { ConnectivityBanner } from '../shared/connectivity/ConnectivityBanner.tsx';
import { LiveUpdateBanner } from '../shared/connectivity/LiveUpdateBanner.tsx';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function AdminSessionAndOverlaysBridge() {
  const {
    reauthRequired,
    hasPendingLiveUpdate,
    applyPendingLiveUpdate,
    dismissPendingLiveUpdate,
    currentStaff,
    reauthenticateSession,
    signOut,
  } = useAdminStore();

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

  return (
    <>
      <ConnectivityBanner />
      <LiveUpdateBanner
        visible={Boolean(hasPendingLiveUpdate)}
        onRefresh={() => void applyPendingLiveUpdate?.()}
        onDismiss={() => dismissPendingLiveUpdate?.()}
      />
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
          <AdminSessionAndOverlaysBridge />
          <AppRouter />
        </AdminStoreProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
