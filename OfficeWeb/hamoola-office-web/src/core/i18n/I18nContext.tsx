import React, { createContext, useContext, useMemo } from 'react'
import { arTranslations } from './locales/ar'
import type { SupportedLanguage, TranslationKey } from './types'

interface I18nContextValue {
  language: SupportedLanguage
  direction: 'rtl' | 'ltr'
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function resolveTranslation(key: string, localeObj: Record<string, unknown>): string | null {
  const parts = key.split('.')
  let current: unknown = localeObj
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return null
    }
  }
  return typeof current === 'string' ? current : null
}

/** Standalone translation helper for non-React modules such as API clients and services. */
export function translate(key: TranslationKey, params?: Record<string, string | number>): string {
  let text = resolveTranslation(key, arTranslations)
  if (text === null) {
    if (import.meta.env.DEV) {
      console.warn(`[i18n] Missing translation key: ${key}`)
    }
    return key
  }
  if (params) {
    Object.entries(params).forEach(([paramKey, val]) => {
      text = text!.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(val))
    })
  }
  return text
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const language: SupportedLanguage = 'ar'
  const direction: 'rtl' | 'ltr' = 'rtl'

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      direction,
      t: translate,
    }),
    [language, direction]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider')
  }
  return ctx
}
