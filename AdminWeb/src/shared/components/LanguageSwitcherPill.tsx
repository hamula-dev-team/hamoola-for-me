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
      className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-semibold text-[#0F172A] shadow-xs transition-colors hover:border-[#4338CA] hover:text-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
    >
      {t('language.toggleLabel')}
    </button>
  );
}
