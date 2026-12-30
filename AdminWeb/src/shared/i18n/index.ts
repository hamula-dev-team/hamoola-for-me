import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAdmin from './locales/ar/admin.json';
import arAuth from './locales/ar/auth.json';
import arCatalogs from './locales/ar/catalogs.json';
import arCommon from './locales/ar/common.json';
import arCurrencies from './locales/ar/currencies.json';
import arExecution from './locales/ar/execution.json';
import arGeography from './locales/ar/geography.json';
import arIdentity from './locales/ar/identity.json';
import arLedgerSagas from './locales/ar/ledgerSagas.json';
import arLoadsMarketplace from './locales/ar/loadsMarketplace.json';
import arNotifications from './locales/ar/notifications.json';
import arPolicies from './locales/ar/policies.json';
import arProviders from './locales/ar/providers.json';
import arSecurityDeposits from './locales/ar/securityDeposits.json';
import arSettings from './locales/ar/settings.json';
import arTopupsPayouts from './locales/ar/topupsPayouts.json';
import arTreasuryReports from './locales/ar/treasuryReports.json';
import arUserAccounts from './locales/ar/userAccounts.json';
import arVehicles from './locales/ar/vehicles.json';
import enAdmin from './locales/en/admin.json';
import enAuth from './locales/en/auth.json';
import enCatalogs from './locales/en/catalogs.json';
import enCommon from './locales/en/common.json';
import enCurrencies from './locales/en/currencies.json';
import enExecution from './locales/en/execution.json';
import enGeography from './locales/en/geography.json';
import enIdentity from './locales/en/identity.json';
import enLedgerSagas from './locales/en/ledgerSagas.json';
import enLoadsMarketplace from './locales/en/loadsMarketplace.json';
import enNotifications from './locales/en/notifications.json';
import enPolicies from './locales/en/policies.json';
import enProviders from './locales/en/providers.json';
import enSecurityDeposits from './locales/en/securityDeposits.json';
import enSettings from './locales/en/settings.json';
import enTopupsPayouts from './locales/en/topupsPayouts.json';
import enTreasuryReports from './locales/en/treasuryReports.json';
import enUserAccounts from './locales/en/userAccounts.json';
import enVehicles from './locales/en/vehicles.json';

export type SupportedLocale = 'ar' | 'en';
export const ADMIN_LANG_STORAGE_KEY = 'hamoola.adminweb.lang';

function readInitialLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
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
    ar: {
      common: arCommon,
      auth: arAuth,
      admin: arAdmin,
      identity: arIdentity,
      catalogs: arCatalogs,
      currencies: arCurrencies,
      execution: arExecution,
      geography: arGeography,
      ledgerSagas: arLedgerSagas,
      loadsMarketplace: arLoadsMarketplace,
      notifications: arNotifications,
      policies: arPolicies,
      providers: arProviders,
      securityDeposits: arSecurityDeposits,
      settings: arSettings,
      topupsPayouts: arTopupsPayouts,
      treasuryReports: arTreasuryReports,
      userAccounts: arUserAccounts,
      vehicles: arVehicles,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      admin: enAdmin,
      identity: enIdentity,
      catalogs: enCatalogs,
      currencies: enCurrencies,
      execution: enExecution,
      geography: enGeography,
      ledgerSagas: enLedgerSagas,
      loadsMarketplace: enLoadsMarketplace,
      notifications: enNotifications,
      policies: enPolicies,
      providers: enProviders,
      securityDeposits: enSecurityDeposits,
      settings: enSettings,
      topupsPayouts: enTopupsPayouts,
      treasuryReports: enTreasuryReports,
      userAccounts: enUserAccounts,
      vehicles: enVehicles,
    },
  },
  lng: initialLocale,
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: [
    'common',
    'auth',
    'admin',
    'identity',
    'catalogs',
    'currencies',
    'execution',
    'geography',
    'ledgerSagas',
    'loadsMarketplace',
    'notifications',
    'policies',
    'providers',
    'securityDeposits',
    'settings',
    'topupsPayouts',
    'userAccounts',
    'vehicles',
  ],
  interpolation: {
    escapeValue: false,
  },
});

syncDocumentDirection(initialLocale);

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  syncDocumentDirection(normalized);
  try {
    window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage persistence errors cleanly.
  }
});

export default i18n;
