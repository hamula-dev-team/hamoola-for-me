import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../core/auth/AuthContext';
import { ThemeProvider } from '../core/theme/ThemeContext';
import { I18nProvider } from '../core/i18n';
import { router } from './routes';
import { usePwaPrompt } from '../shared/pwa/usePwaPrompt';
import { PwaUpdateBanner } from '../shared/pwa/PwaUpdateBanner';

export function App() {
  const pwa = usePwaPrompt();

  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <RouterProvider router={router} />
          <PwaUpdateBanner
            needRefresh={pwa.needRefresh}
            canInstall={pwa.canInstall}
            onApplyUpdate={() => void pwa.applyUpdate()}
            onDismissUpdate={pwa.dismissUpdate}
            onInstallApp={() => void pwa.promptInstall()}
            onDismissInstall={pwa.dismissInstall}
            appName="بوابة إدارة المنصة"
          />
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
