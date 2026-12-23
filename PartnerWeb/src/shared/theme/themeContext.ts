import { createContext, useContext } from 'react';

export type PartnerThemeMode = 'light' | 'dark';
export const PARTNER_THEME_STORAGE_KEY = 'hamoola.partnerweb.theme';

export interface PartnerThemeContextValue {
  theme: PartnerThemeMode;
  isDark: boolean;
  setTheme: (next: PartnerThemeMode) => void;
  toggleTheme: () => void;
}

export const PartnerThemeContext =
  createContext<PartnerThemeContextValue | null>(null);

export function usePartnerTheme(): PartnerThemeContextValue {
  const ctx = useContext(PartnerThemeContext);
  if (!ctx) {
    throw new Error('usePartnerTheme must be used within ThemeProvider.');
  }
  return ctx;
}
