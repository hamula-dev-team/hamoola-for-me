import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { cancelAccountDeletionApi } from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

export function PendingDeletionPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { refreshSession, signOut } = usePartnerSession();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const handleCancelDeletion = async () => {
    setSubmitting(true);
    const res = await cancelAccountDeletionApi(locale);
    setSubmitting(false);

    if (res.ok) {
      showToast(t('auth:screens.PendingDeletionScreen.cancelSuccess'), 'success');
      await refreshSession();
      navigate('/dashboard', { replace: true });
      return;
    }

    showToast(
      res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
      'error',
    );
  };

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-amber-900/50 dark:bg-[#131C31]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[12px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          <AppIcon name="alert-triangle" size="xs" />
          {t('auth:screens.PendingDeletionScreen.badge')}
        </span>

        <h2 className="mt-4 text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
          {t('auth:screens.PendingDeletionScreen.title')}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          {t('auth:screens.PendingDeletionScreen.subtitle')}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleCancelDeletion()}
            className="h-11 rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
          >
            {t('auth:screens.PendingDeletionScreen.cancelDeletionBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              navigate('/login', { replace: true });
            }}
            className="h-11 rounded-xl border border-[#E2E8F0] text-[14px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#293548] dark:text-[#F1F5F9]"
          >
            {t('auth:screens.PendingDeletionScreen.logoutBtn')}
          </button>
        </div>
      </div>
    </AuthSplitShell>
  );
}
