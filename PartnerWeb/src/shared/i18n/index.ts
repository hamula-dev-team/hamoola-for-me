import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import arPortal from './locales/ar/portal.json';
import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';
import enPortal from './locales/en/portal.json';

const LOCALE_STORAGE_KEY = 'hamoola_partnerweb_locale';

function resolveInitialLanguage(): 'ar' | 'en' {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

export function syncDocumentDirection(lang: string): void {
  const normalized = lang.toLowerCase().startsWith('en') ? 'en' : 'ar';
  document.documentElement.lang = normalized;
  document.documentElement.dir = normalized === 'en' ? 'ltr' : 'rtl';
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors
  }
}

const initialLang = resolveInitialLanguage();
syncDocumentDirection(initialLang);

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      auth: arAuth,
      portal: arPortal,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      portal: enPortal,
    },
  },
  lng: initialLang,
  fallbackLng: 'ar',
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  syncDocumentDirection(lng);
});

export default i18n;
