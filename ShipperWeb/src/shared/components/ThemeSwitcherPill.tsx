import { useTranslation } from 'react-i18next';
import { useShipperTheme } from '../theme/themeContext.ts';
import { AppIcon } from './icons/AppIcon.tsx';

export function ThemeSwitcherPill() {
  const { isDark, toggleTheme } = useShipperTheme();
  const { t } = useTranslation('common');

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t('theme.toggleAriaLabel')}
      className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-line-subtle bg-surface px-3 py-1.5 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-primary hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <AppIcon name={isDark ? 'sun' : 'moon'} size="xs" />
      <span>{isDark ? t('theme.lightLabel') : t('theme.darkLabel')}</span>
    </button>
  );
}
