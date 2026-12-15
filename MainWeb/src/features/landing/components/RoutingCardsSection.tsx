import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  getPortalUrl,
  type TargetPortalKey,
} from '../../../shared/config/portalUrls.ts';

interface RoutingCardsSectionProps {
  onMissingPortalUrl: () => void;
}

export function RoutingCardsSection({
  onMissingPortalUrl,
}: RoutingCardsSectionProps) {
  const { t } = useTranslation('landing');

  const handleEnterPortal = (portal: TargetPortalKey) => {
    const url = getPortalUrl(portal, 'login');
    if (!url) {
      onMissingPortalUrl();
      return;
    }
    window.location.assign(url);
  };

  return (
    <section
      id="routing-cards"
      aria-label={t('screens.MainLandingScreen.routingCards.sectionAria')}
      className="relative pb-14 pt-2 sm:pb-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: Shippers (Highlighted active web portal gateway) */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#BFDBFE] bg-white p-6 text-center shadow-[0_8px_30px_rgba(37,99,235,0.08)] ring-1 ring-[#2563EB]/10 transition-all duration-300 hover:-translate-y-1 hover:border-[#93C5FD] hover:shadow-xl dark:border-[#1E40AF] dark:bg-[#131C31] dark:ring-[#3B82F6]/20 dark:hover:border-[#60A5FA]">
            <div>
              <h2 className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.MainLandingScreen.routingCards.shippers.title')}
              </h2>
              <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.MainLandingScreen.routingCards.shippers.subtitle')}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => handleEnterPortal('shipper')}
                className="group inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-[14px] font-bold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <span>
                  {t('screens.MainLandingScreen.routingCards.shippers.cta')}
                </span>
                <AppIcon
                  name="arrowForward"
                  size="sm"
                  className="transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
                />
              </button>
              <p className="mt-3 text-[12px] font-medium text-[#94A3B8] dark:text-[#94A3B8]">
                {t('screens.MainLandingScreen.routingCards.shippers.note')}
              </p>
            </div>
          </article>

          {/* Card 2: Transport Partners & Fleet Owners */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_4px_20px_rgba(37,99,235,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#BFDBFE] hover:shadow-lg dark:border-[#293548] dark:bg-[#131C31] dark:hover:border-[#3B82F6]">
            <div>
              <h2 className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.MainLandingScreen.routingCards.partners.title')}
              </h2>
              <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.MainLandingScreen.routingCards.partners.subtitle')}
              </p>
            </div>

            <div className="pb-6">
              <button
                type="button"
                onClick={() => handleEnterPortal('partner')}
                className="group inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-[14px] font-bold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <span>
                  {t('screens.MainLandingScreen.routingCards.partners.cta')}
                </span>
                <AppIcon
                  name="arrowForward"
                  size="sm"
                  className="transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
                />
              </button>
            </div>
          </article>

          {/* Card 3: Drivers (Informational guidance ONLY — strictly NO app links/redirects per 06-mainweb-architecture.md) */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_4px_20px_rgba(37,99,235,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#BFDBFE] hover:shadow-lg dark:border-[#293548] dark:bg-[#131C31] dark:hover:border-[#3B82F6] md:col-span-2 lg:col-span-1">
            <div>
              <h2 className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.MainLandingScreen.routingCards.drivers.title')}
              </h2>
              <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.MainLandingScreen.routingCards.drivers.subtitle')}
              </p>
            </div>

            <div>
              <div className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13.5px] font-bold text-[#2563EB] dark:border-[#1E40AF] dark:bg-[#172554]/60 dark:text-[#93C5FD]">
                <AppIcon name="smartphone" size="sm" />
                <span>
                  {t(
                    'screens.MainLandingScreen.routingCards.drivers.guidancePill',
                  )}
                </span>
              </div>
              <p className="mt-3 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {t(
                  'screens.MainLandingScreen.routingCards.drivers.guidanceNote',
                )}
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
