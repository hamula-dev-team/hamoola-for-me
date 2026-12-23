import { useTranslation } from 'react-i18next';
import {
  PARTNER_LANG_STORAGE_KEY,
  syncDocumentDirection,
  type SupportedLocale,
} from '../i18n/index.ts';

export function LanguageSwitcherPill() {
  const { i18n, t } = useTranslation('common');
  const current = (i18n.language === 'en' ? 'en' : 'ar') as SupportedLocale;

  const handleToggle = () => {
    const next: SupportedLocale = current === 'ar' ? 'en' : 'ar';
    void i18n.changeLanguage(next).then(() => {
      try {
        window.localStorage.setItem(PARTNER_LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors cleanly.
      }
      syncDocumentDirection(next);
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={t('language.toggleAriaLabel')}
      className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-line-subtle bg-surface px-3 py-1.5 text-[12.5px] font-bold text-ink-secondary transition-colors hover:border-primary hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {t('language.toggleLabel')}
    </button>
  );
}
