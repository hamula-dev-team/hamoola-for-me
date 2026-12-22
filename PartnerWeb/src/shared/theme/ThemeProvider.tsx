import { type ReactNode, useEffect, useState } from 'react';
import {
  PARTNER_THEME_STORAGE_KEY,
  PartnerThemeContext,
  type PartnerThemeMode,
} from './themeContext.ts';

function readInitialTheme(): PartnerThemeMode {
  try {
    const saved = window.localStorage.getItem(PARTNER_THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage read errors; keep Light Mode default.
  }
  return 'light';
}

function applyThemeToDocument(mode: PartnerThemeMode): void {
  document.documentElement.dataset.theme = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  document.documentElement.style.colorScheme = mode;
}

/** Central theme provider initializing Light Mode default with persistent Dark Mode toggle. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<PartnerThemeMode>(() => {
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(PARTNER_THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage persistence failures cleanly.
    }
  }, [theme]);

  const setTheme = (next: PartnerThemeMode) => setThemeState(next);
  const toggleTheme = () =>
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));

  return (
    <PartnerThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </PartnerThemeContext.Provider>
  );
}
