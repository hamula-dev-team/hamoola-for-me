import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  ADMIN_EXPIRED_NOTICE_KEY,
  ADMIN_RETURN_TO_STORAGE_KEY,
} from '../../../shared/auth/sessionManager.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { LanguageSwitcherPill } from '../../../shared/components/LanguageSwitcherPill.tsx';
import { ThemeToggleIconButton } from '../../../shared/components/ThemeToggleIconButton.tsx';
import {
  type AdminLoginField,
  type AdminLoginValidationError,
  validateAdminLoginSequential,
} from '../schemas/loginValidation.ts';

/** Employee Login screen for Hamoula AdminWeb (/login). */
export function AdminLoginPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { loginWithCredentials } = useAdminStore();
  const noticeShownRef = useRef(false);

  useEffect(() => {
    if (noticeShownRef.current) return;
    let flagSet = false;
    try {
      flagSet = window.sessionStorage.getItem(ADMIN_EXPIRED_NOTICE_KEY) === '1';
      window.sessionStorage.removeItem(ADMIN_EXPIRED_NOTICE_KEY);
    } catch {
      flagSet = false;
    }
    if (flagSet || searchParams.get('reason') === 'session_expired') {
      noticeShownRef.current = true;
      showToast(t('common:session.expiredRedirectNotice'), 'warning');
      if (searchParams.has('reason')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('reason');
        setSearchParams(nextParams, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, showToast, t]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showDevelopmentAccounts, setShowDevelopmentAccounts] = useState(false);
  const developmentPassword = import.meta.env.DEV
    ? import.meta.env.VITE_DEV_SHARED_PASSWORD ?? ''
    : '';
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeError, setActiveError] =
    useState<AdminLoginValidationError | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const emailWrapperRef = useRef<HTMLDivElement>(null);
  const passwordWrapperRef = useRef<HTMLDivElement>(null);

  const clearFieldErrorOnFocus = (field: AdminLoginField) => {
    setActiveError((prev) => (prev?.field === field ? null : prev));
    setServerError(null);
  };

  const scrollFieldIntoView = (field: AdminLoginField) => {
    const target =
      field === 'email' ? emailWrapperRef.current : passwordWrapperRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError(null);
    const validationError = validateAdminLoginSequential({ email, password });
    if (validationError) {
      setActiveError(validationError);
      scrollFieldIntoView(validationError.field);
      return;
    }

    setActiveError(null);
    setIsSubmitting(true);
    try {
      const result = await loginWithCredentials(email, password, i18n.language);
      if (result.ok) {
        let targetPath = '/dashboard';
        const queryReturn = searchParams.get('returnTo');
        let storedReturn: string | null = null;
        try {
          storedReturn = window.sessionStorage.getItem(ADMIN_RETURN_TO_STORAGE_KEY);
          window.sessionStorage.removeItem(ADMIN_RETURN_TO_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
        const candidate = queryReturn || storedReturn;
        if (candidate && candidate.startsWith('/') && !candidate.startsWith('/login')) {
          targetPath = candidate;
        }
        navigate(targetPath, { replace: true });
        return;
      }

      const resolvedMessage =
        result.message ||
        (result.fallbackKey
          ? t(result.fallbackKey)
          : t('auth:screens.AdminLoginScreen.errors.authFailed'));
      setServerError(resolvedMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const emailHasError = activeError?.field === 'email';
  const passwordHasError = activeError?.field === 'password';

  return (
    <div className="min-h-screen w-full bg-canvas px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-5xl flex-col sm:min-h-[calc(100vh-4rem)]">
        {/* Top Header Bar: end-aligned theme toggle icon & language switcher pill */}
        <header className="flex w-full items-center justify-end gap-2.5">
          <ThemeToggleIconButton />
          <LanguageSwitcherPill />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-6 sm:py-10">
          {/* Centered Brand Block */}
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <AppIcon name="hamoulaLogo" size="xl" />
              <span className="text-[26px] font-bold leading-tight text-ink">
                {t('common:brand.name')}
              </span>
            </div>
            <span className="mt-1 text-[13px] font-medium text-ink-muted">
              {t('common:brand.subtitle')}
            </span>
          </div>

          {/* Centered Login Card (max-width 440px) */}
          <section className="w-full max-w-[440px] rounded-[6px] border border-line-subtle bg-surface p-6 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-[22px] font-bold leading-snug text-ink sm:text-[24px]">
                {t('auth:screens.AdminLoginScreen.title')}
              </h1>
              <p className="mt-1.5 text-[14px] font-normal text-ink-muted">
                {t('auth:screens.AdminLoginScreen.subtitle')}
              </p>
            </div>

            {import.meta.env.DEV && (
              <section className="mb-4 rounded-xl border border-line-subtle bg-notice-soft">
                <button
                  type="button"
                  aria-expanded={showDevelopmentAccounts}
                  onClick={() => setShowDevelopmentAccounts((open) => !open)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 text-start text-[13px] font-bold text-ink"
                >
                  <span>{t('auth:screens.AdminLoginScreen.developmentAccounts')}</span>
                  <AppIcon name="chevronDown" size="sm" className={showDevelopmentAccounts ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
                {showDevelopmentAccounts && (
                  <div className="border-t border-line-subtle px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail('admin@hamoula.com');
                        setPassword(developmentPassword);
                        setActiveError(null);
                        setServerError(null);
                      }}
                      className="flex min-h-12 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-2.5 text-start hover:bg-surface"
                    >
                      <span className="text-[13px] font-bold text-ink">
                        {t('auth:screens.AdminLoginScreen.developmentAdministrator')}
                      </span>
                      <span dir="ltr" className="text-[12px] font-semibold text-ink-muted">
                        admin@hamoula.com
                      </span>
                    </button>
                    {!developmentPassword && (
                      <p className="px-2.5 pt-2 text-[12px] text-ink-muted">
                        {t('auth:screens.AdminLoginScreen.developmentPasswordNotConfigured')}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              {/* Corporate Email Field */}
              <div ref={emailWrapperRef} className="text-start">
                <label
                  htmlFor="admin-login-email"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  {t('auth:screens.AdminLoginScreen.emailLabel')}
                </label>
                <div className="group relative">
                  <span
                    className={[
                      'pointer-events-none absolute inset-y-0 start-3.5 flex items-center transition-colors',
                      emailHasError
                        ? 'text-danger group-focus-within:text-primary'
                        : 'text-ink-muted group-focus-within:text-primary',
                    ].join(' ')}
                  >
                    <AppIcon name="mail" size="md" />
                  </span>
                  <input
                    id="admin-login-email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => clearFieldErrorOnFocus('email')}
                    aria-invalid={emailHasError}
                    aria-describedby={
                      emailHasError ? 'admin-login-email-error' : undefined
                    }
                    placeholder={t(
                      'auth:screens.AdminLoginScreen.emailPlaceholder',
                    )}
                    className={[
                      'admin-input ps-11 pe-4 text-[14.5px] font-medium rtl:text-end',
                      emailHasError ? 'admin-input--error' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                </div>
                {emailHasError && activeError && (
                  <p
                    id="admin-login-email-error"
                    role="alert"
                    className="mt-1.5 text-[12px] font-medium text-danger"
                  >
                    {t(activeError.messageKey)}
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div ref={passwordWrapperRef} className="text-start">
                <label
                  htmlFor="admin-login-password"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  {t('auth:screens.AdminLoginScreen.passwordLabel')}
                </label>
                <div className="group relative">
                  <span
                    className={[
                      'pointer-events-none absolute inset-y-0 start-3.5 flex items-center transition-colors',
                      passwordHasError
                        ? 'text-danger group-focus-within:text-primary'
                        : 'text-ink-muted group-focus-within:text-primary',
                    ].join(' ')}
                  >
                    <AppIcon name="lock" size="md" />
                  </span>
                  <input
                    id="admin-login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => clearFieldErrorOnFocus('password')}
                    aria-invalid={passwordHasError}
                    aria-describedby={
                      passwordHasError
                        ? 'admin-login-password-error'
                        : undefined
                    }
                    placeholder={t(
                      'auth:screens.AdminLoginScreen.passwordPlaceholder',
                    )}
                    className={[
                      'admin-input ps-11 pe-11 text-[14.5px] font-medium rtl:text-end',
                      passwordHasError ? 'admin-input--error' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? t(
                            'auth:screens.AdminLoginScreen.hidePasswordAriaLabel',
                          )
                        : t(
                            'auth:screens.AdminLoginScreen.showPasswordAriaLabel',
                          )
                    }
                    className="absolute inset-y-0 end-2 flex cursor-pointer items-center justify-center rounded-lg px-2 text-ink-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <AppIcon
                      name={showPassword ? 'eyeOff' : 'eye'}
                      size="md"
                    />
                  </button>
                </div>
                {passwordHasError && activeError && (
                  <p
                    id="admin-login-password-error"
                    role="alert"
                    className="mt-1.5 text-[12px] font-medium text-danger"
                  >
                    {t(activeError.messageKey)}
                  </p>
                )}
              </div>

              {/* Server Authentication Error (max 1 active alert across screen) */}
              {!activeError && serverError && (
                <div
                  role="alert"
                  className="rounded-[6px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-start text-[12.5px] font-semibold text-danger-strong"
                >
                  {serverError}
                </div>
              )}

              {/* Primary CTA Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-[52px] w-full cursor-pointer items-center justify-center rounded-[6px] bg-primary px-5 text-[15.5px] font-bold text-on-accent transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting
                    ? t('auth:screens.AdminLoginScreen.submittingButton')
                    : t('auth:screens.AdminLoginScreen.submitButton')}
                </button>
              </div>
            </form>

            {/* Bottom Security Audit Notice */}
            <div className="mt-5 flex items-start gap-2.5 rounded-[6px] border border-notice-border bg-notice-soft p-3.5 text-start">
              <span className="mt-0.5 shrink-0 text-warning-hover">
                <AppIcon name="shieldWarning" size="sm" />
              </span>
              <p className="text-[12px] font-medium leading-relaxed text-notice-strong">
                {t('auth:screens.AdminLoginScreen.auditNotice')}
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
