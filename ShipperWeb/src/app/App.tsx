import { type ReactNode, useEffect } from 'react';
import { configureShipperAuthBridge } from '../shared/api/httpClient.ts';
import { ShipperSessionProvider as ShipperLoadsActorProvider } from '../shared/auth/shipperSession.tsx';
import { ConnectivityBanner } from '../shared/connectivity/ConnectivityBanner.tsx';
import { SessionExpiredReauthModal } from '../shared/session/SessionExpiredReauthModal.tsx';
import {
  getActiveShipperToken,
  tryRefreshShipperSession,
} from '../shared/session/sessionManager.ts';
import { ShipperSessionProvider } from '../shared/session/ShipperSessionContext.tsx';
import { useShipperSession } from '../shared/session/shipperSession.ts';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function ShipperBridgeAndOverlays({ children }: { children: ReactNode }) {
  const {
    user,
    isAuthenticated,
    reauthRequired,
    reauthRequiresDeviceOtp,
    reauthenticateSession,
    establishSessionFromAuth,
    signOut,
  } = useShipperSession();
  const phoneDisplay = user
    ? `${user.countryCode} ${user.phoneNumber}`.trim()
    : '';

  useEffect(() => {
    configureShipperAuthBridge({
      getAccessToken: getActiveShipperToken,
      refreshSession: async () => {
        const lang = document.documentElement.lang?.toLowerCase().startsWith('en')
          ? 'en'
          : 'ar';
        const refreshed = await tryRefreshShipperSession(
          lang,
          getActiveShipperToken(),
        );
        return refreshed.outcome === 'refreshed' ? refreshed.accessToken : null;
      },
    });
    return () => configureShipperAuthBridge(null);
  }, []);

  const authenticatedActor =
    isAuthenticated && user
      ? {
          actorUserId: user.id,
          ownerAccountId: user.portalAccountId,
          profileType:
            user.accountType === 'SHIPPER_BUSINESS'
              ? ('Commercial' as const)
              : ('Individual' as const),
        }
      : null;

  return (
    <ShipperLoadsActorProvider authenticatedActor={authenticatedActor}>
      <ConnectivityBanner />
      <SessionExpiredReauthModal
        isOpen={reauthRequired}
        requiresDeviceOtp={reauthRequiresDeviceOtp}
        countryCode={user?.countryCode ?? ''}
        phoneNumber={user?.phoneNumber ?? ''}
        phoneDisplay={phoneDisplay}
        onReauthenticate={reauthenticateSession}
        onEstablishSession={establishSessionFromAuth}
        onSignOut={signOut}
      />
      {children}
    </ShipperLoadsActorProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ShipperSessionProvider>
          <ShipperBridgeAndOverlays>
            <AppRouter />
          </ShipperBridgeAndOverlays>
        </ShipperSessionProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
