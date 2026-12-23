import { useCallback, useContext, useEffect, useState } from 'react';
import {
  SHIPPER_THEME_STORAGE_KEY,
  ShipperThemeContext,
  type ShipperThemeMode,
} from './themeContext.ts';

export type WebThemeMode = ShipperThemeMode;

const THEME_EVENT = 'hamoola:theme-changed';

export function resolveInitialTheme(): WebThemeMode {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('theme');
    if (fromQuery === 'dark' || fromQuery === 'light') {
      return fromQuery;
    }
    const saved = window.localStorage.getItem(SHIPPER_THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'light';
}

export function applyWebTheme(theme: WebThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function useTheme() {
  const providerCtx = useContext(ShipperThemeContext);
  const [fallbackTheme, setFallbackTheme] = useState<WebThemeMode>(() =>
    resolveInitialTheme(),
  );

  useEffect(() => {
    if (providerCtx) return;
    const syncTheme = () => {
      const current: WebThemeMode =
        document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      setFallbackTheme(current);
    };
    window.addEventListener(THEME_EVENT, syncTheme);
    return () => window.removeEventListener(THEME_EVENT, syncTheme);
  }, [providerCtx]);

  const fallbackToggle = useCallback(() => {
    const next: WebThemeMode =
      document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    applyWebTheme(next);
    try {
      window.localStorage.setItem(SHIPPER_THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
    setFallbackTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  if (providerCtx) {
    return {
      theme: providerCtx.theme,
      isDark: providerCtx.isDark,
      toggleTheme: providerCtx.toggleTheme,
    };
  }

  return {
    theme: fallbackTheme,
    isDark: fallbackTheme === 'dark',
    toggleTheme: fallbackToggle,
  };
}
