import { createContext, useContext } from 'react';

export type ShipperThemeMode = 'light' | 'dark';
export const SHIPPER_THEME_STORAGE_KEY = 'hamoola.shipperweb.theme';

export interface ShipperThemeContextValue {
  theme: ShipperThemeMode;
  isDark: boolean;
  setTheme: (next: ShipperThemeMode) => void;
  toggleTheme: () => void;
}

export const ShipperThemeContext = createContext<ShipperThemeContextValue | null>(
  null,
);

export function useShipperTheme(): ShipperThemeContextValue {
  const ctx = useContext(ShipperThemeContext);
  if (!ctx) {
    throw new Error('useShipperTheme must be used within ThemeProvider.');
  }
  return ctx;
}
