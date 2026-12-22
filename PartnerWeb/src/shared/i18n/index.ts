import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arCommon from './locales/ar/common.json';
import arMarketplace from './locales/ar/marketplace.json';
import enCommon from './locales/en/common.json';
import enMarketplace from './locales/en/marketplace.json';

export type SupportedLocale = 'ar' | 'en';
export const PARTNER_LANG_STORAGE_KEY = 'hamoola.partnerweb.lang';

function readInitialLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(PARTNER_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') {
      return saved;
    }
  } catch {
    // Ignore storage read errors; keep Arabic default.
  }
  return 'ar';
}

export function syncDocumentDirection(locale: SupportedLocale): void {
  if (typeof document === 'undefined') {
    return;
  }
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.title = i18n.t('common:brand.pageTitle');
}

const initialLocale = readInitialLocale();

void i18n.use(initReactI18next).init({
  resources: {
    ar: { common: arCommon, marketplace: arMarketplace },
    en: { common: enCommon, marketplace: enMarketplace },
  },
  lng: initialLocale,
  fallbackLng: 'ar',
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
});

syncDocumentDirection(initialLocale);

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  syncDocumentDirection(normalized);
  try {
    window.localStorage.setItem(PARTNER_LANG_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage persistence errors cleanly.
  }
});

export default i18n;
