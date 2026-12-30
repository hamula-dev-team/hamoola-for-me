import '../shared/i18n/index.ts';
import { type ReactNode, useEffect } from 'react';
import { configurePartnerAuthBridge } from '../shared/api/httpClient.ts';
import { PartnerSessionProvider as PartnerMarketplaceActorProvider } from '../shared/auth/partnerSession.tsx';
import { NotificationsProvider } from '../shared/notifications/NotificationsContext.tsx';
import { PartnerSessionProvider } from '../shared/session/PartnerSessionContext.tsx';
import { usePartnerSession } from '../shared/session/partnerSession.ts';
import { SessionExpiredReauthModal } from '../shared/session/SessionExpiredReauthModal.tsx';
import {
  getActivePartnerToken,
  tryRefreshPartnerSession,
} from '../shared/session/sessionManager.ts';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

function PartnerBridge({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = usePartnerSession();

  useEffect(() => {
    configurePartnerAuthBridge({
      getAccessToken: getActivePartnerToken,
      refreshSession: async () => {
        const lang = document.documentElement.lang?.toLowerCase().startsWith('en')
          ? 'en'
          : 'ar';
        const refreshed = await tryRefreshPartnerSession(
          lang,
          getActivePartnerToken(),
        );
        return refreshed.outcome === 'refreshed' ? refreshed.accessToken : null;
      },
    });
    return () => configurePartnerAuthBridge(null);
  }, []);

  const authenticatedActor =
    isAuthenticated && user
      ? {
          actorUserId: user.userId,
          partnerAccountId: user.portalAccountId,
        }
      : null;

  return (
    <PartnerMarketplaceActorProvider authenticatedActor={authenticatedActor}>
      {children}
      <SessionExpiredReauthModal />
    </PartnerMarketplaceActorProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <PartnerSessionProvider>
          <NotificationsProvider>
            <PartnerBridge>
              <AppRouter />
            </PartnerBridge>
          </NotificationsProvider>
        </PartnerSessionProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
