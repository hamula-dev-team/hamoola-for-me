import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ThemeToggleIconButton } from '../../../shared/components/ThemeToggleIconButton.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { getMainWebUrl } from '../../../shared/config/portalConfig.ts';

interface AuthSplitShellProps {
  children: ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const [supportOpen, setSupportOpen] = useState(false);

  const isAr = !i18n.language.startsWith('en');
  const mainWebUrl = getMainWebUrl();

  const toggleLanguage = () => {
    void i18n.changeLanguage(isAr ? 'en' : 'ar');
  };

  const bullets = [
    t('screens.AuthBrandPanel.bullets.manageShipments'),
    t('screens.AuthBrandPanel.bullets.directCarriers'),
    t('screens.AuthBrandPanel.bullets.waybills'),
    t('screens.AuthBrandPanel.bullets.transparentPricing'),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Minimal Top Utility Bar (Full Width) */}
      <header className="w-full border-b border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#111827]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <AppIcon
              name="shipperCubeBrand"
              customSize={30}
              className="text-[#0F4C81] dark:text-[#60A5FA]"
            />
            <span className="text-[15.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('brand.topBarTitle', { ns: 'common' })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
            {mainWebUrl && (
              <a
                href={mainWebUrl}
                className="transition-colors hover:text-[#0F4C81] dark:hover:text-[#60A5FA]"
              >
                {t('topBar.aboutPlatform', { ns: 'common' })}
              </a>
            )}
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="cursor-pointer transition-colors hover:text-[#0F4C81] dark:hover:text-[#60A5FA]"
            >
              {t('topBar.supportHelp', { ns: 'common' })}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('topBar.switchLanguageAria', { ns: 'common' })}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-[12.5px] font-bold text-[#0F172A] hover:border-[#0F4C81] hover:text-[#0F4C81] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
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
        {/* Start Panel (50% on desktop): Brand Welcome Panel */}
        <aside className="relative flex flex-col justify-center overflow-hidden bg-[#0F4C81] px-6 py-10 text-white dark:bg-[#0A2540] sm:px-12 lg:col-span-6 lg:px-14 lg:py-14">
          {/* Subtle isometric cargo-box line art matching ShipperWeb mockup */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 420"
            fill="none"
            className="pointer-events-none absolute -top-10 end-4 h-[380px] w-[380px] opacity-[0.12]"
          >
            <g stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M160 40L240 85V175L160 220L80 175V85L160 40Z" />
              <path d="M80 85L160 130L240 85M160 130V220" />
              <path d="M275 110L345 150V230L275 270L205 230V150L275 110Z" />
              <path d="M205 150L275 190L345 150M275 190V270" />
              <path d="M145 245L205 280V348L145 383L85 348V280L145 245Z" />
              <path d="M85 280L145 315L205 280M145 315V383" />
              <path d="M40 20L360 360" strokeDasharray="5 5" />
            </g>
          </svg>

          <div className="relative z-10 mx-auto w-full max-w-lg text-start">
            <div className="inline-flex items-center gap-2 text-[14px] font-bold text-white/95">
              <AppIcon
                name="shipperCubeBrand"
                customSize={26}
                color="#FFFFFF"
              />
              <span>{t('brand.name', { ns: 'common' })}</span>
              <span className="text-white/50">
                {t('screens.AuthBrandPanel.badgeSeparator')}
              </span>
              <span className="text-white/90">
                {t('brand.portalTitle', { ns: 'common' })}
              </span>
            </div>

            <h1 className="mt-6 text-[28px] font-bold leading-snug text-white sm:text-[34px]">
              {t('screens.AuthBrandPanel.title')}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-white/85">
              {t('screens.AuthBrandPanel.subtitle')}
            </p>

            <ul className="mt-8 space-y-3.5">
              {bullets.map((text) => (
                <li key={text} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F172A]">
                    <AppIcon name="check" size="xs" />
                  </span>
                  <span className="text-[14px] font-medium text-white/95">
                    {text}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-9 rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-[13.5px] font-medium leading-relaxed text-white backdrop-blur-xs">
              {t('screens.AuthBrandPanel.unifiedSyncNote')}
            </div>
          </div>
        </aside>

        {/* End Panel (50% on desktop): Form Canvas */}
        <main className="flex items-center justify-center bg-[#F8FAFC] px-4 py-10 dark:bg-[#0B1120] sm:px-8 lg:col-span-6">
          <div className="w-full max-w-[480px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-[#293548] dark:bg-[#131C31] dark:shadow-none sm:p-8">
            {children}
          </div>
        </main>
      </div>

      {/* Support Modal */}
      {supportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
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

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href="tel:8000000"
                  className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-colors hover:border-[#0F4C81] dark:border-[#293548] dark:bg-[#1E293B] dark:hover:border-[#60A5FA]"
                >
                  <AppIcon
                    name="phone"
                    size="sm"
                    className="shrink-0 text-[#0F4C81] dark:text-[#60A5FA]"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t('supportModal.tollFreeLabel', { ns: 'common' })}
                    </div>
                    <div dir="ltr" className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                      {t('supportModal.tollFreeValue', { ns: 'common' })}
                    </div>
                  </div>
                </a>

                <a
                  href="https://wa.me/967770000000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-colors hover:border-[#15803D] dark:border-[#293548] dark:bg-[#1E293B] dark:hover:border-[#4ADE80]"
                >
                  <AppIcon
                    name="messageCircle"
                    size="sm"
                    className="shrink-0 text-[#15803D] dark:text-[#4ADE80]"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t('supportModal.whatsappLabel', { ns: 'common' })}
                    </div>
                    <div dir="ltr" className="truncate font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                      {t('supportModal.whatsappValue', { ns: 'common' })}
                    </div>
                  </div>
                </a>
              </div>

              <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1]">
                {t('supportModal.note', { ns: 'common' })}
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="cursor-pointer rounded-xl bg-[#0F4C81] px-5 py-2 text-[13px] font-bold text-white hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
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
