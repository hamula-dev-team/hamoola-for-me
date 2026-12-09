import type { SupportedLanguage, TextDirection } from './types'

export function getDirectionForLanguage(language: SupportedLanguage): TextDirection {
  return language === 'ar' ? 'rtl' : 'ltr'
}

export function applyDocumentDirection(language: SupportedLanguage): TextDirection {
  const direction = getDirectionForLanguage(language)
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = language
    document.documentElement.dir = direction
  }
  return direction
}
