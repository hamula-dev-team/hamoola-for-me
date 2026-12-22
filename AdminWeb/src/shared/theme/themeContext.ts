import { createContext, useContext } from 'react';

export type AdminThemeMode = 'light' | 'dark';

export interface AdminThemeContextValue {
  theme: AdminThemeMode;
  isDark: boolean;
  setTheme: (next: AdminThemeMode) => void;
  toggleTheme: () => void;
}

export const THEME_STORAGE_KEY = 'hamoola.admin.theme';

export const AdminThemeContext = createContext<AdminThemeContextValue | null>(
  null,
);

/** Access the central AdminWeb Light/Dark theme state (Light mode default). */
export function useAdminTheme(): AdminThemeContextValue {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) {
    throw new Error('useAdminTheme must be used within ThemeProvider');
  }
  return ctx;
}
