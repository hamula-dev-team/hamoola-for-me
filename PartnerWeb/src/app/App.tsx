import { PartnerSessionProvider } from '../shared/session/PartnerSessionContext.tsx';
import { AppRouter } from './router.tsx';

export function App() {
  return (
    <PartnerSessionProvider>
      <AppRouter />
    </PartnerSessionProvider>
  );
}

export default App;
