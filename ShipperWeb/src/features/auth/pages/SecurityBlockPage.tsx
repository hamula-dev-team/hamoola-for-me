import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

type BlockReasonKey =
  | 'locked'
  | 'banned'
  | 'suspended'
  | 'revoked'
  | 'deleted'
  | 'pending_deletion';

function normalizeReason(raw: string | null): BlockReasonKey {
  switch (raw) {
    case 'locked':
    case 'banned':
    case 'suspended':
    case 'revoked':
    case 'deleted':
    case 'pending_deletion':
      return raw;
    default:
      return 'locked';
  }
}

export function SecurityBlockPage() {
  const { t } = useTranslation('auth');
  const [searchParams] = useSearchParams();
  const reason = normalizeReason(searchParams.get('reason'));
  const initialMinutes = Math.max(
    0,
    Number.parseInt(searchParams.get('minutes') ?? '0', 10) || 0,
  );
  const [remainingSeconds, setRemainingSeconds] = useState(initialMinutes * 60);

  useEffect(() => {
    if (reason !== 'locked' || remainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [reason, remainingSeconds]);

  const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));

  return (
    <AuthSplitShell>
      <div className="space-y-6 text-start">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#EA580C] dark:bg-[#431407] dark:text-[#FB923C]">
          <AppIcon name="shieldAlert" size="lg" />
        </div>

        <header className="space-y-2">
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t(`screens.SecurityBlockScreen.${reason}.title`)}
          </h1>
          <p className="text-[14px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            {t(`screens.SecurityBlockScreen.${reason}.subtitle`)}
          </p>
        </header>

        {reason === 'locked' && remainingSeconds > 0 && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] font-bold text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]">
            {t('screens.SecurityBlockScreen.locked.countdownLabel', {
              minutes: remainingMinutes,
            })}
          </div>
        )}

        <div className="flex flex-col gap-3 pt-2">
          {reason === 'locked' && (
            <Link
              to="/forgot-password"
              className="flex h-12 items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white transition-colors hover:bg-[#0D3F6B]"
            >
              {t('screens.SecurityBlockScreen.forgotPasswordLink')}
            </Link>
          )}

          {reason === 'deleted' && (
            <Link
              to="/register"
              className="flex h-12 items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white transition-colors hover:bg-[#0D3F6B]"
            >
              {t('screens.SecurityBlockScreen.createNewAccountBtn')}
            </Link>
          )}

          <Link
            to="/login"
            className="flex h-12 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[14px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          >
            {t('screens.SecurityBlockScreen.backToLogin')}
          </Link>
        </div>

        <div className="space-y-2 border-t border-[#E2E8F0] pt-4 dark:border-[#293548]">
          <p className="text-[12px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.SecurityBlockScreen.supportTitle')}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="tel:8000000"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12.5px] font-bold text-[#0F4C81] hover:border-[#0F4C81] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#60A5FA]"
            >
              <AppIcon name="phone" size="xs" />
              <span>{t('screens.SecurityBlockScreen.tollFreeLabel')}</span>
            </a>
            <a
              href="https://wa.me/967770000000"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12.5px] font-bold text-[#15803D] hover:border-[#15803D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#4ADE80]"
            >
              <AppIcon name="messageCircle" size="xs" />
              <span>{t('screens.SecurityBlockScreen.whatsappLabel')}</span>
            </a>
          </div>
        </div>
      </div>
    </AuthSplitShell>
  );
}
