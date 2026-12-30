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
      <div className="rounded-2xl border border-warning-border bg-surface p-6 text-center shadow-sm sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-[12px] font-bold text-warning-strong">
          <AppIcon name="alert-triangle" size="xs" />
          {t('auth:screens.PendingDeletionScreen.badge')}
        </span>

        <h2 className="mt-4 text-[20px] font-extrabold text-ink">
          {t('auth:screens.PendingDeletionScreen.title')}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
          {t('auth:screens.PendingDeletionScreen.subtitle')}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleCancelDeletion()}
            className="h-11 rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            {t('auth:screens.PendingDeletionScreen.cancelDeletionBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              navigate('/login', { replace: true });
            }}
            className="h-11 rounded-xl border border-line-subtle text-[14px] font-bold text-ink hover:bg-surface-hover"
          >
            {t('auth:screens.PendingDeletionScreen.logoutBtn')}
          </button>
        </div>
      </div>
    </AuthSplitShell>
  );
}
