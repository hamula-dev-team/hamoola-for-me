import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

type BlockReason = 'locked' | 'banned' | 'suspended' | 'revoked' | 'deleted';

const REASON_KEYS: Record<BlockReason, { title: string; body: string }> = {
  locked: {
    title: 'auth:screens.SecurityBlockScreen.lockedTitle',
    body: 'auth:screens.SecurityBlockScreen.lockedBody',
  },
  banned: {
    title: 'auth:screens.SecurityBlockScreen.bannedTitle',
    body: 'auth:screens.SecurityBlockScreen.bannedBody',
  },
  suspended: {
    title: 'auth:screens.SecurityBlockScreen.suspendedTitle',
    body: 'auth:screens.SecurityBlockScreen.suspendedBody',
  },
  revoked: {
    title: 'auth:screens.SecurityBlockScreen.revokedTitle',
    body: 'auth:screens.SecurityBlockScreen.revokedBody',
  },
  deleted: {
    title: 'auth:screens.SecurityBlockScreen.deletedTitle',
    body: 'auth:screens.SecurityBlockScreen.deletedBody',
  },
};

export function SecurityBlockPage() {
  const { t } = useTranslation(['auth', 'common']);
  const [searchParams] = useSearchParams();
  const raw = searchParams.get('reason') ?? 'locked';
  const reason: BlockReason =
    raw in REASON_KEYS ? (raw as BlockReason) : 'locked';
  const copy = REASON_KEYS[reason];

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-rose-900/50 dark:bg-[#131C31]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <AppIcon name="shield-alert" size="xl" />
        </div>

        <h2 className="mt-4 text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
          {t(copy.title)}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          {t(copy.body)}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {reason === 'locked' && (
            <Link
              to="/forgot-password"
              className="flex h-11 items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64]"
            >
              {t('auth:screens.SecurityBlockScreen.forgotPasswordBtn')}
            </Link>
          )}
          {reason === 'deleted' && (
            <Link
              to="/register"
              className="flex h-11 items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64]"
            >
              {t('auth:screens.SecurityBlockScreen.createNewAccountBtn')}
            </Link>
          )}
          <Link
            to="/login"
            className="flex h-11 items-center justify-center rounded-xl border border-[#E2E8F0] text-[14px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#293548] dark:text-[#F1F5F9]"
          >
            {t('auth:screens.SecurityBlockScreen.backToLoginBtn')}
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  );
}
