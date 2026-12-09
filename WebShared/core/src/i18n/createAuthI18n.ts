import i18next, { type i18n as I18nInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import arAuth from './locales/ar/auth.json'
import enAuth from './locales/en/auth.json'
import { applyDocumentDirection } from './documentDirection'
import { getStoredLanguage, isSupportedLanguage, saveLanguage } from './storage'
import {
  DEFAULT_LANGUAGE,
  HAMOOLA_LOCALE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  type AuthTranslationResource,
  type CreateAuthI18nOptions,
  type SupportedLanguage,
} from './types'

export const sharedAuthResources: Record<SupportedLanguage, AuthTranslationResource> = {
  ar: arAuth,
  en: enAuth,
}

function mergeTranslationObjects(
  base: AuthTranslationResource,
  override?: AuthTranslationResource
): AuthTranslationResource {
  if (!override) return { ...base }
  const result: AuthTranslationResource = { ...base }
  for (const [key, value] of Object.entries(override)) {
    const baseValue = result[key]
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      baseValue &&
      typeof baseValue === 'object' &&
      !Array.isArray(baseValue)
    ) {
      result[key] = mergeTranslationObjects(
        baseValue as AuthTranslationResource,
        value as AuthTranslationResource
      )
    } else {
      result[key] = value
    }
  }
  return result
}

export function createAuthI18n(options: CreateAuthI18nOptions = {}): I18nInstance {
  const storageKey = options.storageKey ?? HAMOOLA_LOCALE_STORAGE_KEY
  const initialLanguage = getStoredLanguage(storageKey)

  applyDocumentDirection(initialLanguage)

  const instance = i18next.createInstance()

  const arMerged = mergeTranslationObjects(sharedAuthResources.ar, options.appResources?.ar)
  const enMerged = mergeTranslationObjects(sharedAuthResources.en, options.appResources?.en)

  instance.on('languageChanged', (nextLang: string) => {
    const normalized: SupportedLanguage = isSupportedLanguage(nextLang)
      ? nextLang
      : DEFAULT_LANGUAGE
    saveLanguage(normalized, storageKey)
    applyDocumentDirection(normalized)
  })

  void instance.use(initReactI18next).init({
    lng: initialLanguage,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    defaultNS: 'auth',
    ns: ['auth'],
    resources: {
      ar: { auth: arMerged },
      en: { auth: enMerged },
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  })

  return instance
}

export async function changeAuthLanguage(
  instance: I18nInstance,
  language: SupportedLanguage
): Promise<void> {
  if (instance.language === language) {
    applyDocumentDirection(language)
    return
  }
  await instance.changeLanguage(language)
}
