import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  getPortalUrl,
  type PortalIntent,
  type TargetPortalKey,
} from '../../../shared/config/portalUrls.ts';

interface HeaderNavProps {
  onMissingPortalUrl: () => void;
}

export function HeaderNav({ onMissingPortalUrl }: HeaderNavProps) {
  const { t, i18n } = useTranslation(['landing', 'common']);
  const [openMenu, setOpenMenu] = useState<'login' | 'register' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const isAr = !i18n.language.startsWith('en');

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const toggleLanguage = () => {
    void i18n.changeLanguage(isAr ? 'en' : 'ar');
  };

  const handlePortalNavigate = (
    portal: TargetPortalKey,
    intent: PortalIntent,
  ) => {
    const url = getPortalUrl(portal, intent);
    setOpenMenu(null);
    setMobileMenuOpen(false);
    if (!url) {
      onMissingPortalUrl();
      return;
    }
    window.location.assign(url);
  };

  const navLinks = [
    { href: '#hero', label: t('nav.about', { ns: 'common' }) },
    { href: '#features', label: t('nav.features', { ns: 'common' }) },
    { href: '#routing-cards', label: t('nav.choosePortal', { ns: 'common' }) },
    { href: '#faq', label: t('nav.faq', { ns: 'common' }) },
  ];

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full border-b border-slate-100 bg-white/90 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Start: Brand Logo + Wordmark */}
        <a
          href="#hero"
          className="flex shrink-0 items-center gap-2.5 focus:outline-none"
        >
          <AppIcon name="hamoolaBrand" customSize={36} />
          <div className="flex flex-col text-start">
            <span className="text-[19px] font-bold leading-tight text-[#0F172A]">
              {t('brand.name', { ns: 'common' })}
            </span>
            <span className="text-[11px] font-medium leading-tight text-[#64748B]">
              {t('brand.tagline', { ns: 'common' })}
            </span>
          </div>
        </a>

        {/* Center: Navigation Links */}
        <nav
          aria-label={t('nav.choosePortal', { ns: 'common' })}
          className="hidden items-center gap-7 lg:flex"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[14px] font-semibold text-[#475569] transition-colors hover:text-[#2563EB]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* End: Language Switcher + Login Dropdown + Register CTA */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('actions.switchLanguageAria', { ns: 'common' })}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-semibold text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <AppIcon name="globe" size="sm" />
            <span>{t('actions.languageLabel', { ns: 'common' })}</span>
          </button>

          {/* Login Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'login'}
              onClick={() =>
                setOpenMenu((curr) => (curr === 'login' ? null : 'login'))
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13.5px] font-bold text-[#0F172A] transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <span>{t('actions.signIn', { ns: 'common' })}</span>
              <AppIcon
                name="chevronDown"
                size="xs"
                className={`transition-transform duration-200 ${
                  openMenu === 'login' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'login' && (
              <div className="absolute end-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => handlePortalNavigate('shipper', 'login')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-start text-[13.5px] font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>{t('actions.shipperPortal', { ns: 'common' })}</span>
                  <AppIcon
                    name="arrowForward"
                    size="xs"
                    className="rtl:rotate-180"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handlePortalNavigate('partner', 'login')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-start text-[13.5px] font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>{t('actions.partnerPortal', { ns: 'common' })}</span>
                  <AppIcon
                    name="arrowForward"
                    size="xs"
                    className="rtl:rotate-180"
                  />
                </button>
              </div>
            )}
          </div>

          {/* Primary Get Started Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'register'}
              onClick={() =>
                setOpenMenu((curr) => (curr === 'register' ? null : 'register'))
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-[#1D4ED8]"
            >
              <span>{t('actions.getStarted', { ns: 'common' })}</span>
            </button>

            {openMenu === 'register' && (
              <div className="absolute end-0 mt-2 w-64 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => handlePortalNavigate('shipper', 'register')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-start text-[13.5px] font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>{t('actions.shipperRegister', { ns: 'common' })}</span>
                  <AppIcon
                    name="arrowForward"
                    size="xs"
                    className="rtl:rotate-180"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handlePortalNavigate('partner', 'register')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-start text-[13.5px] font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>{t('actions.partnerRegister', { ns: 'common' })}</span>
                  <AppIcon
                    name="arrowForward"
                    size="xs"
                    className="rtl:rotate-180"
                  />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('actions.switchLanguageAria', { ns: 'common' })}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-[#475569] hover:bg-slate-100"
          >
            <AppIcon name="globe" size="sm" />
            <span>{t('actions.languageLabel', { ns: 'common' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen
                ? t('nav.closeMenu', { ns: 'common' })
                : t('nav.openMenu', { ns: 'common' })
            }
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#0F172A]"
          >
            <AppIcon name={mobileMenuOpen ? 'close' : 'menu'} size="md" />
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-[14px] font-semibold text-[#475569] hover:bg-slate-50 hover:text-[#2563EB]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handlePortalNavigate('shipper', 'login')}
              className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-[13.5px] font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              {t('actions.shipperPortal', { ns: 'common' })}
            </button>
            <button
              type="button"
              onClick={() => handlePortalNavigate('partner', 'login')}
              className="cursor-pointer rounded-lg bg-[#2563EB] px-4 py-2.5 text-[13.5px] font-bold text-white hover:bg-[#1D4ED8]"
            >
              {t('actions.partnerPortal', { ns: 'common' })}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
