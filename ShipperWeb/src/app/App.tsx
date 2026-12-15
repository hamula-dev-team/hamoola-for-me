import { ShipperSessionProvider } from '../shared/session/ShipperSessionContext.tsx';
import { AppRouter } from './router.tsx';

export function App() {
  return (
    <ShipperSessionProvider>
      <AppRouter />
    </ShipperSessionProvider>
  );
}

export default App;
