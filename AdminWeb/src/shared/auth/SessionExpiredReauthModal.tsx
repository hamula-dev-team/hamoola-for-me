import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';

interface SessionExpiredReauthModalProps {
  isOpen: boolean;
  email: string;
  onReauthenticate: (
    password: string,
    language: string,
  ) => Promise<{ ok: boolean; message?: string; fallbackKey?: string }>;
  onSignOut: () => void;
}

/**
 * Context-preserving quick re-authentication modal triggered only when the user's session
 * expires mid-work inside an active drawer or form, keeping all background edits intact.
 */
export function SessionExpiredReauthModal({
  isOpen,
  email,
  onReauthenticate,
  onSignOut,
}: SessionExpiredReauthModalProps) {
  const { t, i18n } = useTranslation('common');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) {
    return null;
  }

  const isAr = !i18n.language.toLowerCase().startsWith('en');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!password.trim()) {
      setErrorText(t('session.reauth.passwordRequired'));
      return;
    }

    setErrorText(null);
    setIsSubmitting(true);
    try {
      const res = await onReauthenticate(password, i18n.language);
      if (res.ok) {
        setPassword('');
        setErrorText(null);
        return;
      }
      setErrorText(res.message || (res.fallbackKey ? t(res.fallbackKey) : t('errors.unknown')));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-reauth-title"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[3px]"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-[440px] rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#293548] dark:bg-[#131C31]"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] dark:border-[#818CF8]/30 dark:bg-[#1E293B] dark:text-[#818CF8]">
            <AppIcon name="lock" size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="admin-reauth-title"
              className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              {t('session.reauth.title')}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              {t('session.reauth.subtitle')}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
              {t('session.reauth.emailLabel')}
            </label>
            <div className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-[#334155] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#CBD5E1]">
              <AppIcon name="mail" size="sm" className="shrink-0 text-[#94A3B8]" />
              <span dir="ltr" className="truncate">
                {email}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-reauth-password"
              className="mb-1.5 block text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              {t('session.reauth.passwordLabel')}
            </label>
            <div className="relative flex items-center">
              <input
                id="admin-reauth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                autoFocus
                onFocus={() => setErrorText(null)}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('session.reauth.passwordPlaceholder')}
                className="w-full rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 ps-3.5 pe-11 text-[14px] text-[#0F172A] outline-none transition-colors focus:border-[#4338CA] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={t(
                  showPassword
                    ? 'session.reauth.hidePasswordAria'
                    : 'session.reauth.showPasswordAria',
                )}
                className="absolute end-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
              </button>
            </div>
          </div>

          {errorText && (
            <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#DC2626] dark:border-[#F87171]/35 dark:bg-[#7F1D1D]/25 dark:text-[#FCA5A5]">
              {errorText}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSignOut}
              disabled={isSubmitting}
              className="cursor-pointer rounded-[12px] border border-[#CBD5E1] px-4 py-2.5 text-[13px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 dark:border-[#293548] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
            >
              {t('session.reauth.signOutButton')}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-[#4338CA] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-60"
            >
              {t('session.reauth.confirmButton')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
