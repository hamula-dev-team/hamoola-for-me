import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAuth from './locales/ar/auth.json';
import arCatalogs from './locales/ar/catalogs.json';
import arCommon from './locales/ar/common.json';
import arCurrencies from './locales/ar/currencies.json';
import arGeography from './locales/ar/geography.json';
import arLedgerSagas from './locales/ar/ledgerSagas.json';
import arLoadsMarketplace from './locales/ar/loadsMarketplace.json';
import arPolicies from './locales/ar/policies.json';
import arProviders from './locales/ar/providers.json';
import arSettings from './locales/ar/settings.json';
import arTopupsPayouts from './locales/ar/topupsPayouts.json';
import arVehicles from './locales/ar/vehicles.json';
import enAuth from './locales/en/auth.json';
import enCatalogs from './locales/en/catalogs.json';
import enCommon from './locales/en/common.json';
import enCurrencies from './locales/en/currencies.json';
import enGeography from './locales/en/geography.json';
import enLedgerSagas from './locales/en/ledgerSagas.json';
import enLoadsMarketplace from './locales/en/loadsMarketplace.json';
import enPolicies from './locales/en/policies.json';
import enProviders from './locales/en/providers.json';
import enSettings from './locales/en/settings.json';
import enTopupsPayouts from './locales/en/topupsPayouts.json';
import enVehicles from './locales/en/vehicles.json';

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
      catalogs: arCatalogs,
      currencies: arCurrencies,
      geography: arGeography,
      ledgerSagas: arLedgerSagas,
      loadsMarketplace: arLoadsMarketplace,
      policies: arPolicies,
      providers: arProviders,
      settings: arSettings,
      topupsPayouts: arTopupsPayouts,
      vehicles: arVehicles,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      catalogs: enCatalogs,
      currencies: enCurrencies,
      geography: enGeography,
      ledgerSagas: enLedgerSagas,
      loadsMarketplace: enLoadsMarketplace,
      policies: enPolicies,
      providers: enProviders,
      settings: enSettings,
      topupsPayouts: enTopupsPayouts,
      vehicles: enVehicles,
    },
  },
  lng: 'ar',
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: [
    'common',
    'auth',
    'catalogs',
    'currencies',
    'geography',
    'ledgerSagas',
    'loadsMarketplace',
    'policies',
    'providers',
    'settings',
    'topupsPayouts',
    'vehicles',
  ],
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
