import '../shared/i18n/index.ts';
import { PartnerSessionProvider } from '../shared/session/PartnerSessionContext.tsx';
import { SessionExpiredReauthModal } from '../shared/session/SessionExpiredReauthModal.tsx';
import { ToastProvider } from '../shared/toast/ToastProvider.tsx';
import { AppRouter } from './router.tsx';

export function App() {
  return (
    <ToastProvider>
      <PartnerSessionProvider>
        <AppRouter />
        <SessionExpiredReauthModal />
      </PartnerSessionProvider>
    </ToastProvider>
  );
}

export default App;
