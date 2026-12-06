import React from 'react'
import { PwaUpdateBanner } from '@hamoola/web-ui'
import { usePwaPrompt } from '@hamoola/web-core'
import { I18nProvider } from '../core/i18n'
import { AuthProvider } from '../core/auth/AuthContext'
import { AppRouter } from '../core/routing/AppRouter'

export const App: React.FC = () => {
  const pwa = usePwaPrompt()

  return (
    <I18nProvider>
      <AuthProvider>
        <AppRouter />
        <PwaUpdateBanner
          needRefresh={pwa.needRefresh}
          canInstall={pwa.canInstall}
          onApplyUpdate={() => void pwa.applyUpdate()}
          onDismissUpdate={pwa.dismissUpdate}
          onInstallApp={() => void pwa.promptInstall()}
          onDismissInstall={pwa.dismissInstall}
          appName="بوابة شريك النقل — حمولة"
        />
      </AuthProvider>
    </I18nProvider>
  )
}

export default App
