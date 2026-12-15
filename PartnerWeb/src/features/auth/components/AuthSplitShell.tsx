import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ThemeToggleIconButton } from '../../../shared/components/ThemeToggleIconButton.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { getMainWebUrl } from '../../../shared/config/portalConfig.ts';

interface AuthSplitShellProps {
  children: ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  const { t, i18n } = useTranslation(['partnerAuth', 'common']);
  const [supportOpen, setSupportOpen] = useState(false);

  const isAr = !i18n.language.startsWith('en');
  const mainWebUrl = getMainWebUrl();

  const toggleLanguage = () => {
    void i18n.changeLanguage(isAr ? 'en' : 'ar');
  };

  const bullets = [
    t('screens.AuthBrandPanel.bullets.fleetManagement'),
    t('screens.AuthBrandPanel.bullets.directShipments'),
    t('screens.AuthBrandPanel.bullets.instantCustody'),
    t('screens.AuthBrandPanel.bullets.unifiedKyb'),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Full-Width Top Utility Bar */}
      <header className="w-full border-b border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#131C31]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2.5">
            <AppIcon name="partnerTruckBrand" customSize={32} />
            <span className="text-[15.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('brand.topBarTitle', { ns: 'common' })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
            {mainWebUrl && (
              <a
                href={mainWebUrl}
                className="hidden transition-colors hover:text-[#0F766E] dark:hover:text-[#2DD4BF] sm:inline"
              >
                {t('topBar.aboutPlatform', { ns: 'common' })}
              </a>
            )}
            <span
              aria-hidden="true"
              className="hidden text-[#CBD5E1] dark:text-[#475569] sm:inline"
            >
              •
            </span>
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="hidden cursor-pointer transition-colors hover:text-[#0F766E] dark:hover:text-[#2DD4BF] sm:inline"
            >
              {t('topBar.supportHelp', { ns: 'common' })}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('topBar.switchLanguageAria', { ns: 'common' })}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:bg-[#1E293B]/60 dark:text-[#F1F5F9] dark:hover:border-[#2DD4BF] dark:hover:text-[#2DD4BF]"
            >
              <AppIcon name="globe" size="xs" />
              <span>{t('topBar.languageLabel', { ns: 'common' })}</span>
            </button>
            <ThemeToggleIconButton />
          </div>
        </div>
      </header>

      {/* Split 50 / 50 Grid */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Start Panel (50%): Deep Petroleum Green Fleet Welcome Panel */}
        <aside className="relative flex flex-col justify-center overflow-hidden bg-[#0F766E] px-6 py-10 text-white sm:px-12 lg:col-span-6 lg:px-14 lg:py-14">
          {/* Low-opacity isometric heavy trucks & transport route lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 460 440"
            fill="none"
            className="pointer-events-none absolute -top-6 end-2 h-[410px] w-[410px] opacity-[0.14]"
          >
            <g
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Route arcs & nodes */}
              <path d="M40 360 C130 290, 210 190, 390 120" strokeDasharray="6 6" />
              <circle cx="95" cy="322" r="5" />
              <circle cx="235" cy="210" r="5" />
              <circle cx="390" cy="120" r="5" />
              {/* Isometric Heavy Truck Silhouette 1 */}
              <path d="M120 88h92v56h-92V88Z" />
              <path d="M212 104h34l18 22v18h-52v-40Z" />
              <circle cx="148" cy="154" r="10" />
              <circle cx="236" cy="154" r="10" />
              {/* Isometric Tractor + Trailer 2 */}
              <path d="M220 265h116v52H220v-52Z" />
              <path d="M342 280h32l14 19v18h-46v-37Z" />
              <circle cx="246" cy="327" r="9" />
              <circle cx="272" cy="327" r="9" />
              <circle cx="364" cy="327" r="9" />
            </g>
          </svg>

          <div className="relative z-10 mx-auto w-full max-w-lg text-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[13px] font-bold text-white backdrop-blur-xs">
              <AppIcon name="truck" size="sm" color="#FFFFFF" />
              <span>{t('brand.name', { ns: 'common' })}</span>
              <span className="text-white/55">
                {t('screens.AuthBrandPanel.badgeSeparator')}
              </span>
              <span className="text-white/95">
                {t('brand.portalTitle', { ns: 'common' })}
              </span>
            </div>

            <h1 className="mt-6 text-[28px] font-bold leading-tight text-white sm:text-[34px]">
              {t('screens.AuthBrandPanel.title')}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#E2E8F0]">
              {t('screens.AuthBrandPanel.subtitle')}
            </p>

            <ul className="mt-8 space-y-3.5">
              {bullets.map((text) => (
                <li key={text} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-xs">
                    <AppIcon name="check" size="xs" />
                  </span>
                  <span className="text-[14px] font-medium text-white/95">
                    {text}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-9 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-center text-[13.5px] font-medium leading-relaxed text-white backdrop-blur-xs">
              {t('screens.AuthBrandPanel.carrierOnlyNotice')}
            </div>
          </div>
        </aside>

        {/* End Panel (50%): Form Canvas */}
        <main className="flex items-center justify-center bg-[#F8FAFC] px-4 py-10 dark:bg-[#0B1120] sm:px-8 lg:col-span-6 lg:p-12">
          <div className="w-full max-w-[480px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl dark:border-[#293548] dark:bg-[#131C31] dark:shadow-2xl sm:p-8">
            {children}
          </div>
        </main>
      </div>

      {/* Support Modal */}
      {supportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px] dark:bg-black/65"
          role="dialog"
          aria-modal="true"
          onClick={() => setSupportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-start shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-[#293548]">
              <div>
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('supportModal.title', { ns: 'common' })}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('supportModal.subtitle', { ns: 'common' })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                aria-label={t('actions.close', { ns: 'common' })}
                className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-[13.5px]">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#293548] dark:bg-[#1E293B]">
                <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('supportModal.hoursLabel', { ns: 'common' })}
                </div>
                <div className="mt-1 font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('supportModal.hoursValue', { ns: 'common' })}
                </div>
              </div>
              <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1]">
                {t('supportModal.note', { ns: 'common' })}
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="cursor-pointer rounded-xl bg-[#0F766E] px-5 py-2 text-[13px] font-bold text-white hover:bg-[#0D655E]"
              >
                {t('actions.close', { ns: 'common' })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
