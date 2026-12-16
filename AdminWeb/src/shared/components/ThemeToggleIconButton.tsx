import { useTranslation } from 'react-i18next';
import { AppIcon } from './icons/AppIcon.tsx';
import { useTheme } from '../theme/useTheme.ts';

interface ThemeToggleIconButtonProps {
  className?: string;
}

export function ThemeToggleIconButton({
  className = '',
}: ThemeToggleIconButtonProps) {
  const { t } = useTranslation('common');
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t(
        isDark ? 'theme.switchToLightAria' : 'theme.switchToDarkAria',
      )}
      className={[
        'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] shadow-xs transition-colors hover:border-[#4338CA] hover:text-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FBBF24] dark:hover:border-[#818CF8] dark:hover:text-[#FDE68A]',
        className,
      ].join(' ')}
    >
      <AppIcon name={isDark ? 'sun' : 'moon'} size="sm" />
    </button>
  );
}
