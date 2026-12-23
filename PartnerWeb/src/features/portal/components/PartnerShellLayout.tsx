import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConnectivityBanner } from '../../../shared/connectivity/ConnectivityBanner.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';

const THEME_STORAGE_KEY = 'hamoola_partnerweb_theme';

function resolveInitialDark(): boolean {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

export function PartnerShellLayout({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = usePartnerSession();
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

  const navItems = [
    {
      to: '/dashboard',
      label: t('portal:screens.PartnerShell.navDashboard'),
      icon: 'layout-dashboard' as const,
    },
    {
      to: '/verify-partner',
      label: t('portal:screens.PartnerShell.navVerification'),
      icon: 'shield-check' as const,
    },
    {
      to: '/marketplace/loads',
      label: t('common:nav.items.marketplaceLoads'),
      icon: 'search' as const,
    },
    {
      to: '/marketplace/my-bids',
      label: t('common:nav.items.myBids'),
      icon: 'coins' as const,
    },
    {
      to: '/account/security',
      label: t('portal:screens.PartnerShell.navSecurity'),
      icon: 'shield-check' as const,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <ConnectivityBanner />

      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        <aside className="flex w-full flex-col justify-between border-b border-[#E2E8F0] bg-white p-4 lg:w-64 lg:border-e lg:border-b-0 dark:border-[#293548] dark:bg-[#131C31]">
          <div>
            <div className="flex items-center gap-3 px-2 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F4C81] text-white">
                <AppIcon name="truck" size="md" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[16px] font-black">{t('common:brand.name')}</div>
                <div className="truncate text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('common:brand.portalName')}
                </div>
              </div>
            </div>

            {user?.customerCode && (
              <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] dark:border-[#293548] dark:bg-[#0B1120]">
                <span className="text-[#64748B] dark:text-[#94A3B8]">
                  {t('portal:screens.PartnerShell.customerCodeLabel')}:{' '}
                </span>
                <span dir="ltr" className="font-extrabold text-[#0F4C81] dark:text-[#38BDF8]">
                  {user.customerCode}
                </span>
              </div>
            )}

            <nav className="mt-5 flex flex-row gap-2 overflow-x-auto lg:flex-col">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#38BDF8]'
                        : 'text-[#475569] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]'
                    }`}
                  >
                    <AppIcon name={item.icon} size="sm" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-4 hidden flex-col gap-2 border-t border-[#E2E8F0] pt-4 lg:flex dark:border-[#293548]">
            <button
              type="button"
              onClick={() => {
                signOut();
                navigate('/login', { replace: true });
              }}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-[13px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <AppIcon name="log-out" size="sm" directional />
              <span>{t('common:actions.logout')}</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6 dark:border-[#293548] dark:bg-[#131C31]">
            <div className="text-[14px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {user?.fullName || `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 text-[12px] font-bold dark:border-[#293548]"
              >
                <AppIcon name="globe" size="xs" />
                <span>{t('common:actions.toggleLanguage')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDark((prev) => !prev)}
                aria-label={t('common:actions.toggleTheme')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#293548]"
              >
                <AppIcon name={dark ? 'sun' : 'moon'} size="sm" />
              </button>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  navigate('/login', { replace: true });
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-[12px] font-bold text-rose-700 lg:hidden dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <AppIcon name="log-out" size="xs" directional />
                <span>{t('common:actions.logout')}</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
