import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import arExecution from './locales/ar/execution.json';
import arFinancialAccounts from './locales/ar/financialAccounts.json';
import arLoads from './locales/ar/loads.json';
import arNotifications from './locales/ar/notifications.json';
import arSavedLocations from './locales/ar/savedLocations.json';
import arVerification from './locales/ar/verification.json';
import arWallet from './locales/ar/wallet.json';
import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';
import enExecution from './locales/en/execution.json';
import enFinancialAccounts from './locales/en/financialAccounts.json';
import enLoads from './locales/en/loads.json';
import enNotifications from './locales/en/notifications.json';
import enSavedLocations from './locales/en/savedLocations.json';
import enVerification from './locales/en/verification.json';
import enWallet from './locales/en/wallet.json';

export type SupportedLocale = 'ar' | 'en';
export const SHIPPER_LANG_STORAGE_KEY = 'hamoola.shipperweb.lang';
const LEGACY_LANG_STORAGE_KEY = 'hamoola_shipperweb_lang';

function resolveInitialLanguage(): SupportedLocale {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('lang');
    if (fromQuery === 'ar' || fromQuery === 'en') {
      return fromQuery;
    }
    const saved =
      window.localStorage.getItem(SHIPPER_LANG_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage/URL access errors.
  }
  return 'ar';
}

export function syncDocumentDirection(locale: SupportedLocale): void {
  if (typeof document === 'undefined') return;
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.title =
    locale === 'ar' ? arCommon.brand.pageTitle : enCommon.brand.pageTitle;
}

export const applyDocumentLocale = syncDocumentDirection;

const initialLocale = resolveInitialLanguage();
syncDocumentDirection(initialLocale);

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      auth: arAuth,
      verification: arVerification,
      loads: arLoads,
      savedLocations: arSavedLocations,
      notifications: arNotifications,
      execution: arExecution,
      wallet: arWallet,
      financialAccounts: arFinancialAccounts,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      verification: enVerification,
      loads: enLoads,
      savedLocations: enSavedLocations,
      notifications: enNotifications,
      execution: enExecution,
      wallet: enWallet,
      financialAccounts: enFinancialAccounts,
    },
  },
  lng: initialLocale,
  fallbackLng: 'ar',
  defaultNS: 'auth',
  ns: ['common', 'auth', 'verification', 'loads', 'savedLocations', 'notifications', 'execution', 'wallet', 'financialAccounts'],
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  syncDocumentDirection(normalized);
  try {
    window.localStorage.setItem(SHIPPER_LANG_STORAGE_KEY, normalized);
    window.localStorage.setItem(LEGACY_LANG_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage persistence errors cleanly.
  }
});

export default i18n;
