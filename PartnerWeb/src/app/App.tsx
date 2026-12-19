import '../shared/i18n/index.ts';
import { PartnerSessionProvider } from '../shared/auth/partnerSession.tsx';
import { PartnerRouter } from './router.tsx';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';

export function App() {
  return (
    <ThemeProvider>
      <PartnerSessionProvider>
        <PartnerRouter />
      </PartnerSessionProvider>
    </ThemeProvider>
  );
}

export default App;
