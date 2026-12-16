import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

export function ForgotPasswordPage() {
  const { t } = useTranslation('auth');

  return (
    <AuthSplitShell>
      <div className="space-y-6 text-start">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-[12px] font-bold text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]">
          <AppIcon name="shieldAlert" size="xs" />
          <span>{t('screens.ForgotPasswordScreen.unavailableBadge')}</span>
        </div>

        <header className="space-y-2">
          <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.ForgotPasswordScreen.unavailableTitle')}
          </h1>
          <p className="text-[14px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
            {t('screens.ForgotPasswordScreen.unavailableBody')}
          </p>
        </header>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] dark:border-[#293548] dark:bg-[#1E293B]">
          <div className="flex items-center gap-2 font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            <AppIcon
              name="clock"
              size="sm"
              className="text-[#0F4C81] dark:text-[#60A5FA]"
            />
            <span>{t('screens.ForgotPasswordScreen.supportHoursLabel')}</span>
          </div>
          <p className="mt-1 font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.ForgotPasswordScreen.supportHoursValue')}
          </p>
        </div>

        <Link
          to="/login"
          className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
        >
          <span>{t('screens.ForgotPasswordScreen.backToLogin')}</span>
          <AppIcon
            name="arrowForward"
            size="sm"
            className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
          />
        </Link>
      </div>
    </AuthSplitShell>
  );
}
