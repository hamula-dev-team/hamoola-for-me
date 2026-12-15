import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAdmin from './locales/ar/admin.json';
import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import enAdmin from './locales/en/admin.json';
import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';

export type SupportedLocale = 'ar' | 'en';

export function syncDocumentDirection(locale: SupportedLocale): void {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.title = i18n.t('common:brand.pageTitle');
}

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      auth: arAuth,
      admin: arAdmin,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      admin: enAdmin,
    },
  },
  lng: 'ar',
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: ['common', 'auth', 'admin'],
  interpolation: {
    escapeValue: false,
  },
});

syncDocumentDirection('ar');

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  syncDocumentDirection(normalized);
});

export default i18n;
