import { ConnectivityBanner } from '../shared/connectivity/ConnectivityBanner.tsx';
import { SessionExpiredReauthModal } from '../shared/session/SessionExpiredReauthModal.tsx';
import { ShipperSessionProvider } from '../shared/session/ShipperSessionContext.tsx';
import { useShipperSession } from '../shared/session/shipperSession.ts';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function ShipperGlobalOverlays() {
  const { reauthRequired, user, reauthenticateSession, signOut } =
    useShipperSession();
  const phoneDisplay = user
    ? `${user.countryCode} ${user.phoneNumber}`.trim()
    : '';

  return (
    <>
      <ConnectivityBanner />
      <SessionExpiredReauthModal
        isOpen={reauthRequired}
        phoneDisplay={phoneDisplay}
        onReauthenticate={reauthenticateSession}
        onSignOut={signOut}
      />
    </>
  );
}

export function App() {
  return (
    <ToastProvider>
      <ShipperSessionProvider>
        <ShipperGlobalOverlays />
        <AppRouter />
      </ShipperSessionProvider>
    </ToastProvider>
  );
}

export default App;
