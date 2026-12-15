import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import arVerification from './locales/ar/verification.json';
import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';
import enVerification from './locales/en/verification.json';

export type SupportedLocale = 'ar' | 'en';

const STORAGE_KEY = 'hamoola_shipperweb_lang';

function resolveInitialLanguage(): SupportedLocale {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('lang');
    if (fromQuery === 'ar' || fromQuery === 'en') {
      return fromQuery;
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage/URL access errors.
  }
  return 'ar';
}

export function applyDocumentLocale(lang: SupportedLocale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title =
    lang === 'ar' ? arCommon.brand.pageTitle : enCommon.brand.pageTitle;
}

const initialLng = resolveInitialLanguage();
applyDocumentLocale(initialLng);

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      auth: arAuth,
      verification: arVerification,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      verification: enVerification,
    },
  },
  lng: initialLng,
  fallbackLng: 'ar',
  defaultNS: 'auth',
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
    // Ignore storage errors.
  }
});

export default i18n;
