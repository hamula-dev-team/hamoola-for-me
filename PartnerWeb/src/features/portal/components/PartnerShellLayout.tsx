import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ThemeToggleIconButton } from '../../../shared/components/ThemeToggleIconButton.tsx';
import {
  AppIcon,
  type AppIconName,
} from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';

interface PartnerShellLayoutProps {
  children: ReactNode;
}

export function PartnerShellLayout({ children }: PartnerShellLayoutProps) {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = usePartnerSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAr = !i18n.language.startsWith('en');

  const fullDisplayName = [
    user?.firstName,
    user?.secondName,
    user?.thirdName,
    user?.lastName,
  ]
    .filter(Boolean)
    .join(' ');

  // Strictly 5 navigation items matching approved workspace mockups
  const navItems: Array<{ to: string; label: string; icon: AppIconName }> = [
    { to: '/home', label: t('nav.home', { ns: 'common' }), icon: 'home' },
    {
      to: '/vehicles',
      label: t('nav.vehicles', { ns: 'common' }),
      icon: 'truck',
    },
    {
      to: '/drivers',
      label: t('nav.drivers', { ns: 'common' }),
      icon: 'users',
    },
    {
      to: '/fleet/assignments',
      label: t('nav.assignments', { ns: 'common' }),
      icon: 'clipboardCheck',
    },
    {
      to: '/profile/documents',
      label: t('nav.documents', { ns: 'common' }),
      icon: 'fileText',
    },
  ];

  const handleSignOut = () => {
    signOut();
    navigate('/login', { replace: true });
  };

  const renderStatusBanner = () => {
    if (!user) return null;

    if (user.verificationStatus === 'UNVERIFIED') {
      return (
        <Link
          to="/verification"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EA580C] bg-[#EA580C]/15 px-5 py-3 text-[13.5px] font-semibold text-[#9A3412] transition-colors hover:bg-[#EA580C]/20 dark:text-[#FDBA74]"
        >
          <div className="flex items-center gap-2.5">
            <AppIcon
              name="alertTriangle"
              size="sm"
              className="shrink-0 text-[#EA580C]"
            />
            <span>{t('screens.PartnerShell.banners.unverifiedText')}</span>
          </div>
          <span className="rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-[12px] font-bold text-white">
            {t('screens.PartnerShell.banners.unverifiedAction')}
          </span>
        </Link>
      );
    }

    if (user.verificationStatus === 'UNDER_REVIEW') {
      return (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#0F766E] bg-[#0F766E]/15 px-5 py-3 text-[13.5px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
          <AppIcon name="clock" size="sm" className="shrink-0" />
          <span>{t('screens.PartnerShell.banners.pendingText')}</span>
        </div>
      );
    }

    if (user.verificationStatus === 'REJECTED') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-3 text-[13.5px] font-semibold text-[#DC2626] dark:border-[#EF4444]/40 dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]">
          <div className="flex items-center gap-2.5">
            <AppIcon name="shieldAlert" size="sm" className="shrink-0" />
            <span>
              {t('screens.PartnerShell.banners.rejectedText', {
                reason: user.rejectionReason ?? '',
              })}
            </span>
          </div>
          <Link
            to="/verification"
            className="rounded-lg border border-[#FCA5A5] bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#DC2626] dark:border-[#EF4444]/40 dark:bg-[#1E293B] dark:text-[#FCA5A5]"
          >
            {t('screens.PartnerShell.banners.rejectedAction')}
          </Link>
        </div>
      );
    }

    const hasDocWarning =
      user.company.licenseStatus === 'EXPIRED' ||
      user.company.licenseStatus === 'REJECTED' ||
      user.vehicles.some((v) => v.status === 'EXPIRED' || v.status === 'REJECTED');

    if (location.pathname === '/profile/documents' && hasDocWarning) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 dark:border-[#293548] dark:bg-[#131C31]">
          <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.PartnerShell.banners.docsSummaryText', {
              validCount: 3,
              warningCount: 1,
            })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 py-1.5 text-[12px] font-semibold text-white">
            <AppIcon name="alertTriangle" size="xs" />
            <span>{t('screens.PartnerShell.banners.docsWarningPill')}</span>
          </span>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0F766E] bg-[#0F766E]/15 px-5 py-3">
        <div className="flex items-center gap-2.5 text-[13.5px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
          <AppIcon
            name="checkCircle"
            size="sm"
            className="shrink-0 text-[#16A34A] dark:text-[#22C55E]"
          />
          <span>{t('screens.PartnerShell.banners.verifiedText')}</span>
        </div>
        <Link
          to="/vehicles"
          className="rounded-lg bg-[#0F766E] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#0D655E]"
        >
          {t('screens.PartnerShell.banners.addVehicleCta')}
        </Link>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white p-4 dark:bg-[#131C31]">
      <div className="space-y-6">
        {/* Sidebar Header: Brand + Icon-only Theme Button */}
        <div className="flex items-center justify-between gap-2 px-1 py-1">
          <Link to="/home" className="flex items-center gap-2.5">
            <AppIcon name="partnerTruckBrand" customSize={32} />
            <div className="text-start">
              <span className="block text-[17px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9]">
                {t('brand.name', { ns: 'common' })}
              </span>
              <span className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('brand.portalTitle', { ns: 'common' })}
              </span>
            </div>
          </Link>
          <ThemeToggleIconButton className="h-8 w-8" />
        </div>

        {/* 5-Item Navigation */}
        <nav className="space-y-1.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-xl px-4 py-3 text-[14px] transition-colors',
                  isActive
                    ? 'bg-[#0F766E] font-semibold text-white shadow-xs'
                    : 'text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60 dark:hover:text-[#F1F5F9]',
                ].join(' ')
              }
            >
              <AppIcon name={item.icon} size="sm" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-[#293548]">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F766E]/15 text-[#0F766E] dark:text-[#2DD4BF]">
              <AppIcon name="userCircle" size="md" />
            </span>
            <div className="min-w-0 text-start">
              <p className="truncate text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {fullDisplayName || t('screens.HomeScreen.defaultCompanyFallback')}
              </p>
              <p className="truncate text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.PartnerShell.roleTitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void i18n.changeLanguage(isAr ? 'en' : 'ar')}
            aria-label={t('topBar.switchLanguageAria', { ns: 'common' })}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] text-[#64748B] hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:text-[#94A3B8] dark:hover:border-[#2DD4BF]"
          >
            <AppIcon name="globe" size="xs" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] py-2.5 text-[13px] font-semibold text-[#0F172A] transition-colors hover:border-[#EF4444]/60 hover:text-[#DC2626] dark:border-[#293548] dark:text-[#F1F5F9] dark:hover:border-[#EF4444]/60 dark:hover:text-[#FCA5A5]"
        >
          <AppIcon name="logout" size="sm" />
          <span>{t('nav.signOut', { ns: 'common' })}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <aside className="hidden w-64 shrink-0 border-e border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#131C31] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-[#0F172A]/45 dark:bg-black/65 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-68 border-e border-[#E2E8F0] bg-white shadow-xl dark:border-[#293548] dark:bg-[#131C31]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 dark:border-[#293548] dark:bg-[#131C31] lg:hidden">
          <Link to="/home" className="flex items-center gap-2">
            <AppIcon name="partnerTruckBrand" customSize={28} />
            <span className="text-[15.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('brand.topBarTitle', { ns: 'common' })}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggleIconButton />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('nav.openMenu', { ns: 'common' })}
              className="cursor-pointer rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
            >
              <AppIcon name="menu" size="sm" />
            </button>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {renderStatusBanner()}
          {children}
        </main>
      </div>
    </div>
  );
}
