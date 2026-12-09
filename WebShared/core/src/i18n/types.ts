export type SupportedLanguage = 'ar' | 'en'

export type TextDirection = 'rtl' | 'ltr'

export const DEFAULT_LANGUAGE: SupportedLanguage = 'ar'

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['ar', 'en'] as const

export const HAMOOLA_LOCALE_STORAGE_KEY = 'hamoola_locale'

export type AuthTranslationResource = Record<string, unknown>

export interface CreateAuthI18nOptions {
  appResources?: Partial<Record<SupportedLanguage, AuthTranslationResource>>
  storageKey?: string
}
