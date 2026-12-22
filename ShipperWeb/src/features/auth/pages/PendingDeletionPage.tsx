import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { cancelAccountDeletionApi } from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

export function PendingDeletionPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { refreshSession, signOut } = useShipperSession();
  const { showToast } = useToast();
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelDeletion = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    try {
      const res = await cancelAccountDeletionApi(i18n.language);
      if (res.ok) {
        showToast(res.message || t('common:actions.saved'), 'success');
        await refreshSession();
        navigate('/dashboard', { replace: true });
      } else {
        showToast(
          res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
          'error',
        );
      }
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSignOut = () => {
    signOut();
    navigate('/login', { replace: true });
  };

  return (
    <AuthSplitShell>
      <div className="space-y-6 text-start">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center rounded-full bg-[#FFEDD5] px-3.5 py-1.5 text-[12px] font-bold text-[#C2410C]">
            {t('auth:screens.PendingDeletionScreen.badge')}
          </span>
        </div>

        <header className="space-y-2">
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('auth:screens.PendingDeletionScreen.title')}
          </h1>
          <p className="text-[14px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.PendingDeletionScreen.subtitle')}
          </p>
        </header>

        <div className="flex flex-col gap-3 pt-2">
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => void handleCancelDeletion()}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#0D3F6B] disabled:opacity-60"
          >
            <AppIcon name="checkCircle" size="sm" />
            <span>
              {isCancelling
                ? t('auth:screens.PendingDeletionScreen.cancellingBtn')
                : t('auth:screens.PendingDeletionScreen.cancelDeletionBtn')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[14px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          >
            <AppIcon name="logout" size="sm" />
            <span>{t('auth:screens.PendingDeletionScreen.signOutBtn')}</span>
          </button>
        </div>
      </div>
    </AuthSplitShell>
  );
}
