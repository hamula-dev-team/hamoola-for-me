import '../shared/i18n/index.ts';
import { ShipperSessionProvider } from '../shared/auth/shipperSession.tsx';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { ShipperRouter } from './router.tsx';

export function App() {
  return (
    <ThemeProvider>
      <ShipperSessionProvider>
        <ShipperRouter />
      </ShipperSessionProvider>
    </ThemeProvider>
  );
}

export default App;
