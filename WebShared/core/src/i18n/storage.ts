import {
  DEFAULT_LANGUAGE,
  HAMOOLA_LOCALE_STORAGE_KEY,
  type SupportedLanguage,
} from './types'

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'ar' || value === 'en'
}

export function getStoredLanguage(
  storageKey: string = HAMOOLA_LOCALE_STORAGE_KEY
): SupportedLanguage {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_LANGUAGE
  }
  try {
    const stored = window.localStorage.getItem(storageKey)
    return isSupportedLanguage(stored) ? stored : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

export function saveLanguage(
  language: SupportedLanguage,
  storageKey: string = HAMOOLA_LOCALE_STORAGE_KEY
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return
  }
  try {
    window.localStorage.setItem(storageKey, language)
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
