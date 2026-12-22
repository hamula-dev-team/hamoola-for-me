import { type ReactNode, useEffect, useState } from 'react';
import {
  SHIPPER_THEME_STORAGE_KEY,
  ShipperThemeContext,
  type ShipperThemeMode,
} from './themeContext.ts';

function readInitialTheme(): ShipperThemeMode {
  try {
    const saved = window.localStorage.getItem(SHIPPER_THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage read errors; keep Light Mode default.
  }
  return 'light';
}

function applyThemeToDocument(mode: ShipperThemeMode): void {
  document.documentElement.dataset.theme = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  document.documentElement.style.colorScheme = mode;
}

/** Central theme provider initializing Light Mode default with persistent Dark Mode toggle. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ShipperThemeMode>(() => {
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(SHIPPER_THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage persistence failures cleanly.
    }
  }, [theme]);

  const setTheme = (next: ShipperThemeMode) => setThemeState(next);
  const toggleTheme = () =>
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));

  return (
    <ShipperThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ShipperThemeContext.Provider>
  );
}
