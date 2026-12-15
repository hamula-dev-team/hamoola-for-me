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
        isDark ? 'topBar.switchToLightAria' : 'topBar.switchToDarkAria',
      )}
      className={[
        'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:bg-[#1E293B]/60 dark:text-[#FBBF24] dark:hover:border-[#2DD4BF] dark:hover:text-[#FDE68A]',
        className,
      ].join(' ')}
    >
      <AppIcon name={isDark ? 'sun' : 'moon'} size="sm" />
    </button>
  );
}
