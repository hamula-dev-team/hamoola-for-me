import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loginPartnerApi } from '../api/identityAuthApi.ts';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useSequentialFormError } from '../validation/useSequentialFormError.ts';
import { usePartnerSession } from './partnerSession.ts';

export function SessionExpiredReauthModal() {
  const { t, i18n } = useTranslation('common');
  const { user, reauthRequired, applySession, signOut, dismissReauthModal } =
    usePartnerSession();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<'password'>();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  useEffect(() => {
    if (!reauthRequired) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissReauthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reauthRequired, dismissReauthModal]);

  if (!reauthRequired || !user) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      showError('password', 'validation.password.required');
      return;
    }

    setSubmitting(true);
    const res = await loginPartnerApi(user.countryCode, user.phoneNumber, password, locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      setPassword('');
      clearError();
      applySession(res.data);
      return;
    }

    showApiError('password', res.message, res.fallbackKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#38BDF8]">
            <AppIcon name="lock" size="md" />
          </div>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('session.reauthTitle')}
            </h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('session.reauthSubtitle')}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('session.reauthPasswordLabel')}
            </label>
            <input
              type="password"
              value={password}
              onFocus={() => dismissFieldError('password')}
              onChange={(e) => {
                dismissFieldError('password');
                setPassword(e.target.value);
              }}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120] dark:text-[#F1F5F9]"
            />
            {activeError?.field === 'password' && (
              <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
                {activeError.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={signOut}
              className="h-10 rounded-xl border border-[#E2E8F0] px-4 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#293548] dark:text-[#CBD5E1]"
            >
              {t('session.reauthSignOutBtn')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl bg-[#0F4C81] px-5 text-[13px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('session.reauthSubmitBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
