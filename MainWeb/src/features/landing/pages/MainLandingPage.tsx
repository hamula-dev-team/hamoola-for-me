import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { FaqSection } from '../components/FaqSection.tsx';
import { FeaturesSection } from '../components/FeaturesSection.tsx';
import { FooterSection } from '../components/FooterSection.tsx';
import { HeaderNav } from '../components/HeaderNav.tsx';
import { HeroSection } from '../components/HeroSection.tsx';
import { InfoModal, type PublicModalTopic } from '../components/InfoModal.tsx';
import { RoutingCardsSection } from '../components/RoutingCardsSection.tsx';

export function MainLandingPage() {
  const { t } = useTranslation('common');
  const [modalTopic, setModalTopic] = useState<PublicModalTopic | null>(null);
  const [envAlertVisible, setEnvAlertVisible] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <HeaderNav onMissingPortalUrl={() => setEnvAlertVisible(true)} />

      {envAlertVisible && (
        <div
          role="alert"
          className="mx-auto mt-4 flex w-full max-w-4xl items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-900 dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]"
        >
          <span>{t('errors.portalUrlMissing')}</span>
          <button
            type="button"
            onClick={() => setEnvAlertVisible(false)}
            aria-label={t('actions.close')}
            className="cursor-pointer rounded-md p-1 hover:bg-amber-100 dark:hover:bg-[#334155]"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </div>
      )}

      <main className="flex-1">
        <HeroSection />
        <RoutingCardsSection
          onMissingPortalUrl={() => setEnvAlertVisible(true)}
        />
        <FeaturesSection />
        <FaqSection />
      </main>

      <FooterSection
        onOpenModal={(topic) => setModalTopic(topic)}
        onMissingPortalUrl={() => setEnvAlertVisible(true)}
      />

      <InfoModal topic={modalTopic} onClose={() => setModalTopic(null)} />
    </div>
  );
}
