import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAdmin from './locales/ar/admin.json' with { type: 'json' };
import arAuth from './locales/ar/auth.json' with { type: 'json' };
import arCommon from './locales/ar/common.json' with { type: 'json' };
import arIdentity from './locales/ar/identity.json' with { type: 'json' };
import enAdmin from './locales/en/admin.json' with { type: 'json' };
import enAuth from './locales/en/auth.json' with { type: 'json' };
import enCommon from './locales/en/common.json' with { type: 'json' };
import enIdentity from './locales/en/identity.json' with { type: 'json' };

export type SupportedLocale = 'ar' | 'en';

export function syncDocumentDirection(locale: SupportedLocale): void {
  if (typeof document === 'undefined') {
    return;
  }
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
      identity: arIdentity,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      admin: enAdmin,
      identity: enIdentity,
    },
  },
  lng: 'ar',
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: ['common', 'auth', 'admin', 'identity'],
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
