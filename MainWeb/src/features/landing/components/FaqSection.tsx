import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

type FaqKey =
  | 'shipperAccess'
  | 'partnerOnboarding'
  | 'driverPath'
  | 'verificationStandards';

const FAQ_KEYS: FaqKey[] = [
  'shipperAccess',
  'partnerOnboarding',
  'driverPath',
  'verificationStandards',
];

export function FaqSection() {
  const { t } = useTranslation('landing');
  const [openKey, setOpenKey] = useState<FaqKey | null>('shipperAccess');

  return (
    <section
      id="faq"
      className="border-t border-slate-100 bg-white py-14 dark:border-[#293548] dark:bg-[#0F172A] sm:py-16"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9] sm:text-[28px]">
            {t('screens.MainLandingScreen.faq.title')}
          </h2>
          <p className="mt-2 text-[14px] text-[#64748B] dark:text-[#94A3B8] sm:text-[15px]">
            {t('screens.MainLandingScreen.faq.subtitle')}
          </p>
        </div>

        <div className="mt-8 space-y-3">
          {FAQ_KEYS.map((key) => {
            const isOpen = openKey === key;
            return (
              <div
                key={key}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? 'border-[#BFDBFE] bg-[#F8FAFC] dark:border-[#3B82F6]/50 dark:bg-[#131C31]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] dark:border-[#293548] dark:bg-[#131C31]/70 dark:hover:border-[#334155]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenKey(isOpen ? null : key)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start"
                >
                  <span className="text-[14.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] sm:text-[15.5px]">
                    {t(`screens.MainLandingScreen.faq.items.${key}.question`)}
                  </span>
                  <AppIcon
                    name="chevronDown"
                    size="sm"
                    className={`shrink-0 text-[#2563EB] transition-transform duration-200 dark:text-[#60A5FA] ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#E2E8F0]/70 px-5 py-3.5 text-start text-[13.5px] leading-relaxed text-[#475569] dark:border-[#293548] dark:text-[#CBD5E1]">
                    {t(`screens.MainLandingScreen.faq.items.${key}.answer`)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
