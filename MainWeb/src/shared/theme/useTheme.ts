import { useCallback, useEffect, useState } from 'react';

export type WebThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'hamoola_web_theme';
const THEME_EVENT = 'hamoola:theme-changed';

export function resolveInitialTheme(): WebThemeMode {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('theme');
    if (fromQuery === 'dark' || fromQuery === 'light') {
      return fromQuery;
    }
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage/media query access errors.
  }
  return 'light';
}

export function getActiveWebTheme(): WebThemeMode {
  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  ) {
    return 'dark';
  }
  return 'light';
}

export function applyWebTheme(theme: WebThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.dataset.theme = theme;
}

const initialTheme = resolveInitialTheme();
applyWebTheme(initialTheme);

export function useTheme() {
  const [theme, setTheme] = useState<WebThemeMode>(() => resolveInitialTheme());

  useEffect(() => {
    const syncTheme = () => {
      setTheme(getActiveWebTheme());
    };
    window.addEventListener(THEME_EVENT, syncTheme);
    return () => window.removeEventListener(THEME_EVENT, syncTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: WebThemeMode =
      getActiveWebTheme() === 'dark' ? 'light' : 'dark';
    applyWebTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
    setTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    toggleTheme,
  };
}
