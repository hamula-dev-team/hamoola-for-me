import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useEscapeLayer, useFocusRestore } from '../keyboard/useEscapeLayer.ts';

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

  useEscapeLayer({ active: isOpen, canDismiss: false, onDismiss: onSignOut });
  useFocusRestore(isOpen);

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
      className="fixed inset-0 z-[95] flex items-center justify-center bg-scrim p-4 backdrop-blur-[3px]"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-[440px] rounded-[16px] border border-line-subtle bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-primary-border bg-primary-soft text-primary-text">
            <AppIcon name="lock" size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="admin-reauth-title"
              className="text-[16px] font-bold text-ink"
            >
              {t('session.reauth.title')}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
              {t('session.reauth.subtitle')}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-ink-secondary">
              {t('session.reauth.emailLabel')}
            </label>
            <div className="flex items-center gap-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13.5px] font-semibold text-ink-body">
              <AppIcon name="mail" size="sm" className="shrink-0 text-ink-faint" />
              <span dir="ltr" className="truncate">
                {email}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-reauth-password"
              className="mb-1.5 block text-[12px] font-bold text-ink"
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
                className="w-full rounded-[12px] border border-line bg-surface py-2.5 ps-3.5 pe-11 text-[14px] text-ink outline-none transition-colors focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={t(
                  showPassword
                    ? 'session.reauth.hidePasswordAria'
                    : 'session.reauth.showPasswordAria',
                )}
                className="absolute end-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-hover hover:text-ink"
              >
                <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
              </button>
            </div>
          </div>

          {errorText && (
            <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[12.5px] font-semibold text-danger-strong">
              {errorText}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSignOut}
              disabled={isSubmitting}
              className="cursor-pointer rounded-[12px] border border-line px-4 py-2.5 text-[13px] font-bold text-ink-secondary transition-colors hover:bg-surface-hover disabled:opacity-50"
            >
              {t('session.reauth.signOutButton')}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-5 py-2.5 text-[13.5px] font-bold text-on-accent transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {t('session.reauth.confirmButton')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
