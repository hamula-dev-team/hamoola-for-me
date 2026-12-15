import { useTranslation } from 'react-i18next';
import {
  AppIcon,
  type AppIconName,
} from '../../../shared/components/icons/AppIcon.tsx';

interface FeatureItemConfig {
  key: 'directMatching' | 'seamlessDigital' | 'transparency' | 'flexibility';
  icon: AppIconName;
}

const FEATURE_ITEMS: FeatureItemConfig[] = [
  { key: 'directMatching', icon: 'exchangeArrows' },
  { key: 'seamlessDigital', icon: 'desktopScreen' },
  { key: 'transparency', icon: 'transparencyNodes' },
  { key: 'flexibility', icon: 'packageBox' },
];

export function FeaturesSection() {
  const { t } = useTranslation('landing');

  return (
    <section id="features" className="py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9] sm:text-[30px]">
            {t('screens.MainLandingScreen.features.title')}
          </h2>
          <p className="mt-2.5 text-[14.5px] text-[#64748B] dark:text-[#94A3B8] sm:text-[16px]">
            {t('screens.MainLandingScreen.features.subtitle')}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-slate-100 bg-white p-6 text-center shadow-[0_4px_20px_rgba(37,99,235,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg dark:border-[#293548] dark:bg-[#131C31] dark:hover:border-[#3B82F6]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#172554] dark:text-[#60A5FA]">
                <AppIcon name={item.icon} size="lg" />
              </div>

              <h3 className="mt-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t(`screens.MainLandingScreen.features.items.${item.key}.title`)}
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {t(
                  `screens.MainLandingScreen.features.items.${item.key}.description`,
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
