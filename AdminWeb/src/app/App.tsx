import { AdminSessionProvider } from '../shared/auth/adminSession.tsx';
import { ThemeProvider } from '../shared/theme/ThemeProvider.tsx';
import { AppRouter } from './router.tsx';

export function App() {
  return (
    <ThemeProvider>
      <AdminSessionProvider>
        <AppRouter />
      </AdminSessionProvider>
    </ThemeProvider>
  );
}
