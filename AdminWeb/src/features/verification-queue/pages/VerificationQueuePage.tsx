import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { LanguageSwitcherPill } from '../../../shared/components/LanguageSwitcherPill.tsx';

/** Placeholder Verification Queue page (/verification-queue) ready for KYC/KYB center. */
export function VerificationQueuePage() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full bg-[#F1F5F9] px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto flex max-w-5xl flex-col">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AppIcon name="hamoulaLogo" size="lg" />
            <span className="text-[18px] font-bold text-[#0F172A]">
              {t('brand.name')}
            </span>
          </div>
          <LanguageSwitcherPill />
        </header>

        <main className="mt-12 flex justify-center">
          <section className="w-full max-w-lg rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center shadow-sm sm:p-8">
            <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-3.5 py-1 text-[12px] font-semibold text-[#D97706]">
              {t('screens.VerificationQueueScreen.statusBadge')}
            </span>

            <h1 className="mt-4 text-[22px] font-bold text-[#0F172A]">
              {t('screens.VerificationQueueScreen.title')}
            </h1>
            <p className="mt-2 text-[14px] text-[#64748B]">
              {t('screens.VerificationQueueScreen.subtitle')}
            </p>

            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="mt-6 inline-flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-5 text-[14.5px] font-bold text-[#0F172A] transition-colors hover:border-[#4338CA] hover:text-[#4338CA]"
            >
              {t('screens.VerificationQueueScreen.signOutButton')}
            </button>
          </section>
        </main>
      </div>
    </div>
  );
}
