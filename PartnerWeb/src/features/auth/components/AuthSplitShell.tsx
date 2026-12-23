import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

const THEME_STORAGE_KEY = 'hamoola_partnerweb_theme';

function resolveInitialDark(): boolean {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

export function AuthSplitShell({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const [dark, setDark] = useState<boolean>(resolveInitialDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const toggleLanguage = () => {
    const next = i18n.language.toLowerCase().startsWith('en') ? 'ar' : 'en';
    void i18n.changeLanguage(next);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 lg:grid-cols-12">
        <aside className="hidden flex-col justify-between bg-[#0F4C81] p-10 text-white lg:col-span-5 lg:flex dark:bg-[#131C31]">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <AppIcon name="truck" size="lg" />
              </div>
              <div>
                <div className="text-[20px] font-black">{t('common:brand.name')}</div>
                <div className="text-[12px] text-sky-100">{t('common:brand.portalName')}</div>
              </div>
            </div>

            <div className="mt-14 space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-[12px] font-bold">
                <AppIcon name="shield-check" size="xs" />
                {t('auth:screens.AuthShell.badge')}
              </span>
              <h1 className="text-[28px] leading-snug font-extrabold">
                {t('auth:screens.AuthShell.headline')}
              </h1>
              <p className="text-[14px] leading-relaxed text-sky-100">
                {t('auth:screens.AuthShell.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12px] text-sky-100/80">
            <AppIcon name="building" size="sm" />
            <span>PARTNER_WEB • TRANSPORT_PARTNER</span>
          </div>
        </aside>

        <main className="flex flex-col justify-between p-5 sm:p-8 lg:col-span-7 lg:p-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C81] text-white">
                <AppIcon name="truck" size="md" />
              </div>
              <span className="text-[16px] font-black">{t('common:brand.portalName')}</span>
            </div>

            <div className="ms-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[12px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#293548] dark:bg-[#131C31] dark:text-[#F1F5F9]"
              >
                <AppIcon name="globe" size="xs" />
                <span>{t('common:actions.toggleLanguage')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDark((prev) => !prev)}
                aria-label={t('common:actions.toggleTheme')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#293548] dark:bg-[#131C31] dark:text-[#F1F5F9]"
              >
                <AppIcon name={dark ? 'sun' : 'moon'} size="sm" />
              </button>
            </div>
          </div>

          <div className="mx-auto my-auto w-full max-w-md py-6">{children}</div>

          <div className="text-center text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            {t('common:brand.name')} — {t('common:brand.portalName')}
          </div>
        </main>
      </div>
    </div>
  );
}
