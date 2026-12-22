import { useAdminStore } from '../shared/admin/adminStore.ts';
import { SessionExpiredReauthModal } from '../shared/auth/SessionExpiredReauthModal.tsx';
import { AdminStoreProvider } from '../shared/admin/AdminStoreContext.tsx';
import { ConnectivityBanner } from '../shared/connectivity/ConnectivityBanner.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function AdminGlobalOverlays() {
  const {
    reauthRequired,
    currentStaff,
    reauthenticateSession,
    signOut,
  } = useAdminStore();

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
    <ToastProvider>
      <AdminStoreProvider>
        <AdminGlobalOverlays />
        <AppRouter />
      </AdminStoreProvider>
    </ToastProvider>
  );
}
