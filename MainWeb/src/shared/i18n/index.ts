import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import arCommon from './locales/ar/common.json';
import arLanding from './locales/ar/landing.json';
import enCommon from './locales/en/common.json';
import enLanding from './locales/en/landing.json';

export type SupportedLocale = 'ar' | 'en';

const STORAGE_KEY = 'hamoola_mainweb_lang';

function resolveInitialLanguage(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return 'ar';
}

export function applyDocumentLocale(lang: SupportedLocale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const title =
    lang === 'ar' ? arCommon.brand.pageTitle : enCommon.brand.pageTitle;
  document.title = title;
}

const initialLng = resolveInitialLanguage();
applyDocumentLocale(initialLng);

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      landing: arLanding,
    },
    en: {
      common: enCommon,
      landing: enLanding,
    },
  },
  lng: initialLng,
  fallbackLng: 'ar',
  defaultNS: 'landing',
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  applyDocumentLocale(normalized);
  try {
    window.localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // Ignore storage write errors.
  }
});

export default i18n;
