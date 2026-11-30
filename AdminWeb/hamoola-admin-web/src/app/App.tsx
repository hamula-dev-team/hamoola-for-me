import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../core/auth/AuthContext';
import { ThemeProvider } from '../core/theme/ThemeContext';
import { I18nProvider } from '../core/i18n';
import { router } from './routes';

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
