import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import arExecution from './locales/ar/execution.json';
import arFinancialAccounts from './locales/ar/financialAccounts.json';
import arMarketplace from './locales/ar/marketplace.json';
import arNotifications from './locales/ar/notifications.json';
import arOutboundLoads from './locales/ar/outboundLoads.json';
import arPortal from './locales/ar/portal.json';
import arWallet from './locales/ar/wallet.json';
import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';
import enExecution from './locales/en/execution.json';
import enFinancialAccounts from './locales/en/financialAccounts.json';
import enMarketplace from './locales/en/marketplace.json';
import enNotifications from './locales/en/notifications.json';
import enOutboundLoads from './locales/en/outboundLoads.json';
import enPortal from './locales/en/portal.json';
import enWallet from './locales/en/wallet.json';

export type SupportedLocale = 'ar' | 'en';
export const PARTNER_LANG_STORAGE_KEY = 'hamoola.partnerweb.lang';
const LEGACY_LOCALE_STORAGE_KEY = 'hamoola_partnerweb_locale';

function readInitialLocale(): SupportedLocale {
  try {
    const saved =
      window.localStorage.getItem(PARTNER_LANG_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') {
      return saved;
    }
  } catch {
    // Ignore storage read errors; keep Arabic default.
  }
  return 'ar';
}

export function syncDocumentDirection(lang: string): void {
  if (typeof document === 'undefined') {
    return;
  }
  const normalized: SupportedLocale = lang.toLowerCase().startsWith('en')
    ? 'en'
    : 'ar';
  document.documentElement.lang = normalized;
  document.documentElement.dir = normalized === 'ar' ? 'rtl' : 'ltr';
  document.title =
    normalized === 'ar' ? arCommon.brand.pageTitle : enCommon.brand.pageTitle;
}

const initialLocale = readInitialLocale();
syncDocumentDirection(initialLocale);

void i18n.use(initReactI18next).init({
  resources: {
    ar: {
      common: arCommon,
      auth: arAuth,
      portal: arPortal,
      marketplace: arMarketplace,
      notifications: arNotifications,
      outboundLoads: arOutboundLoads,
      execution: arExecution,
      wallet: arWallet,
      financialAccounts: arFinancialAccounts,
    },
    en: {
      common: enCommon,
      auth: enAuth,
      portal: enPortal,
      marketplace: enMarketplace,
      notifications: enNotifications,
      outboundLoads: enOutboundLoads,
      execution: enExecution,
      wallet: enWallet,
      financialAccounts: enFinancialAccounts,
    },
  },
  lng: initialLocale,
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: ['common', 'auth', 'portal', 'marketplace', 'notifications', 'outboundLoads', 'execution', 'wallet', 'financialAccounts'],
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  const normalized: SupportedLocale = lng.startsWith('en') ? 'en' : 'ar';
  syncDocumentDirection(normalized);
  try {
    window.localStorage.setItem(PARTNER_LANG_STORAGE_KEY, normalized);
    window.localStorage.setItem(LEGACY_LOCALE_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage persistence errors cleanly.
  }
});

export default i18n;
