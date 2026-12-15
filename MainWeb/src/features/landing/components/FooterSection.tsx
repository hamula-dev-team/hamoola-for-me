import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  getPortalUrl,
  type TargetPortalKey,
} from '../../../shared/config/portalUrls.ts';
import type { PublicModalTopic } from './InfoModal.tsx';

interface FooterSectionProps {
  onOpenModal: (topic: PublicModalTopic) => void;
  onMissingPortalUrl: () => void;
}

export function FooterSection({
  onOpenModal,
  onMissingPortalUrl,
}: FooterSectionProps) {
  const { t } = useTranslation(['landing', 'common']);

  const handlePortalClick = (portal: TargetPortalKey) => {
    const url = getPortalUrl(portal, 'login');
    if (!url) {
      onMissingPortalUrl();
      return;
    }
    window.location.assign(url);
  };

  return (
    <footer className="bg-[#0F172A] text-[#94A3B8]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Block */}
          <div className="text-start">
            <div className="flex items-center gap-2.5">
              <AppIcon name="hamoolaBrand" customSize={34} />
              <span className="text-[18px] font-bold text-white">
                {t('brand.name', { ns: 'common' })}
              </span>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#94A3B8]">
              {t('brand.tagline', { ns: 'common' })}
            </p>
          </div>

          {/* Column 1: Policies */}
          <div className="text-start">
            <h3 className="text-[14px] font-bold text-white">
              {t('screens.MainLandingScreen.footer.policiesHeading')}
            </h3>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('policy_shipper')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.shipperTerms')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('policy_partner')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.partnerTerms')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('policy_driver')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.driverTerms')}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: Web Portals */}
          <div className="text-start">
            <h3 className="text-[14px] font-bold text-white">
              {t('screens.MainLandingScreen.footer.portalsHeading')}
            </h3>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>
                <button
                  type="button"
                  onClick={() => handlePortalClick('shipper')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.shipperPortal')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handlePortalClick('partner')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.partnerPortal')}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="text-start">
            <h3 className="text-[14px] font-bold text-white">
              {t('screens.MainLandingScreen.footer.supportHeading')}
            </h3>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>
                <a
                  href="#faq"
                  className="inline-block transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.faq')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('contact')}
                  className="cursor-pointer transition-colors hover:text-white"
                >
                  {t('screens.MainLandingScreen.footer.contactUs')}
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 py-5 text-center text-[12px] text-slate-400">
        {t('screens.MainLandingScreen.footer.copyright')}
      </div>
    </footer>
  );
}
