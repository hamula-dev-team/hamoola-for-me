import { useTranslation } from 'react-i18next';
import type { SupportedLocale } from '../i18n/index.ts';

/** Pill-shaped language switcher toggling between Arabic (RTL) and English (LTR). */
export function LanguageSwitcherPill() {
  const { i18n, t } = useTranslation('common');

  const handleToggle = () => {
    const nextLocale: SupportedLocale = i18n.language.startsWith('ar')
      ? 'en'
      : 'ar';
    void i18n.changeLanguage(nextLocale);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={t('language.toggleAriaLabel')}
      className="admin-btn-press inline-flex cursor-pointer items-center justify-center rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-semibold text-ink shadow-xs hover:border-primary/60 hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {t('language.toggleLabel')}
    </button>
  );
}
