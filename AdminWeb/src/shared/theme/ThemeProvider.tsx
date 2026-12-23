import { type ReactNode, useEffect, useState } from 'react';
import {
  AdminThemeContext,
  THEME_STORAGE_KEY,
  type AdminThemeMode,
} from './themeContext.ts';

const LEGACY_WEB_THEME_KEY = 'hamoola_web_theme';
const THEME_EVENT = 'hamoola:theme-changed';

function readInitialTheme(): AdminThemeMode {
  try {
    const saved =
      window.localStorage.getItem(THEME_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_WEB_THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage read failures and keep Light Mode default.
  }
  return 'light';
}

function applyThemeToDocument(mode: AdminThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  document.documentElement.style.colorScheme = mode;
}

/** Central theme controller enforcing Light Mode default with dual data-theme / .dark synchronization. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AdminThemeMode>(() => {
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(LEGACY_WEB_THEME_KEY, theme);
    } catch {
      // Ignore storage persistence errors cleanly.
    }
  }, [theme]);

  useEffect(() => {
    const syncFromDom = () => {
      const next: AdminThemeMode = document.documentElement.classList.contains('dark')
        ? 'dark'
        : 'light';
      setThemeState((prev) => (prev === next ? prev : next));
    };
    window.addEventListener(THEME_EVENT, syncFromDom);
    return () => window.removeEventListener(THEME_EVENT, syncFromDom);
  }, []);

  const broadcast = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(THEME_EVENT));
    }
  };

  const setTheme = (next: AdminThemeMode) => {
    applyThemeToDocument(next);
    setThemeState(next);
    broadcast();
  };

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next: AdminThemeMode = prev === 'light' ? 'dark' : 'light';
      applyThemeToDocument(next);
      queueMicrotask(broadcast);
      return next;
    });
  };

  return (
    <AdminThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </AdminThemeContext.Provider>
  );
}
