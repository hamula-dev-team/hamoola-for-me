import React from 'react'
import { I18nProvider } from '../core/i18n'
import { AuthProvider } from '../core/auth/AuthContext'
import { AppRouter } from '../core/routing/AppRouter'

export const App: React.FC = () => {
  return (
    <I18nProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </I18nProvider>
  )
}

export default App
