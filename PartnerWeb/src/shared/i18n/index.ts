import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import arCommon from './locales/ar/common.json';
import arPartnerAuth from './locales/ar/partnerAuth.json';
import arPortal from './locales/ar/portal.json';
import enCommon from './locales/en/common.json';
import enPartnerAuth from './locales/en/partnerAuth.json';
import enPortal from './locales/en/portal.json';

export type SupportedLocale = 'ar' | 'en';

const STORAGE_KEY = 'hamoola_partnerweb_lang';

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
    // Ignore URL/storage access errors.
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
      partnerAuth: arPartnerAuth,
      portal: arPortal,
    },
    en: {
      common: enCommon,
      partnerAuth: enPartnerAuth,
      portal: enPortal,
    },
  },
  lng: initialLng,
  fallbackLng: 'ar',
  defaultNS: 'partnerAuth',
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
