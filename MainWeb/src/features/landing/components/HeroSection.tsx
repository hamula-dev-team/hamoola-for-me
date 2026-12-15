import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

export function HeroSection() {
  const { t } = useTranslation('landing');

  return (
    <section
      id="hero"
      className="relative overflow-hidden pt-12 pb-8 sm:pt-16 sm:pb-10"
    >
      {/* Subtle Ambient Blue Glow & Delicate Fluid Curve Lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-24 start-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,_rgba(37,99,235,0.12)_0%,_rgba(239,246,255,0.45)_45%,_transparent_72%)] blur-2xl dark:bg-[radial-gradient(circle,_rgba(59,130,246,0.18)_0%,_rgba(30,58,138,0.18)_45%,_transparent_72%)]" />
        <div className="absolute top-28 start-4 h-72 w-72 rounded-full bg-[#E0EBFD]/55 blur-3xl dark:bg-[#1E3A8A]/25" />
        <div className="absolute top-20 end-4 h-72 w-72 rounded-full bg-[#EFF6FF]/80 blur-3xl dark:bg-[#1D4ED8]/15" />
        <svg
          className="absolute inset-x-0 top-12 h-72 w-full opacity-45 dark:opacity-20"
          viewBox="0 0 1440 320"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M-60 220 C240 120, 480 280, 760 190 C1040 100, 1260 250, 1500 160"
            stroke="#BFDBFE"
            strokeWidth="1.2"
          />
          <path
            d="M-60 255 C260 155, 500 305, 780 215 C1060 125, 1280 275, 1500 185"
            stroke="#DBEAFE"
            strokeWidth="1"
          />
        </svg>
      </div>

      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <div className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-1.5 text-[13px] font-semibold text-[#2563EB] shadow-2xs dark:border-[#1E40AF] dark:bg-[#172554]/60 dark:text-[#93C5FD]">
          <span>{t('screens.MainLandingScreen.hero.badge')}</span>
        </div>

        <h1 className="mx-auto mt-6 mb-4 max-w-3xl text-[30px] font-bold leading-tight tracking-tight text-[#0F172A] dark:text-[#F1F5F9] sm:text-[42px] lg:text-[48px]">
          {t('screens.MainLandingScreen.hero.headline')}
        </h1>

        <p className="mx-auto mb-8 max-w-2xl text-[15px] leading-relaxed text-[#475569] dark:text-[#CBD5E1] sm:text-[17.5px]">
          {t('screens.MainLandingScreen.hero.subheading')}
        </p>

        <a
          href="#routing-cards"
          className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-7 py-3 text-[14.5px] font-bold text-white shadow-md shadow-[#2563EB]/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1D4ED8]"
        >
          <span>{t('screens.MainLandingScreen.hero.ctaButton')}</span>
          <AppIcon name="arrowDown" size="sm" />
        </a>
      </div>
    </section>
  );
}
