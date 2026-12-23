import { useTranslation } from 'react-i18next';
import { useAdminTheme } from '../theme/themeContext.ts';
import { AppIcon } from './icons/AppIcon.tsx';

/** Pill-shaped Light/Dark theme switcher powered by central ThemeProvider (Light default). */
export function ThemeSwitcherPill() {
  const { t } = useTranslation('common');
  const { isDark, toggleTheme } = useAdminTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t('theme.toggleAriaLabel')}
      aria-pressed={isDark}
      className="admin-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px] font-semibold text-ink shadow-xs hover:border-primary/60 hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <AppIcon name={isDark ? 'sun' : 'moon'} size="xs" />
      <span>{isDark ? t('theme.lightLabel') : t('theme.darkLabel')}</span>
    </button>
  );
}
