import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { LanguageSwitcherPill } from '../../../shared/components/LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from '../../../shared/components/ThemeSwitcherPill.tsx';
import {
  type AdminLoginField,
  type AdminLoginValidationError,
  validateAdminLoginSequential,
} from '../schemas/loginValidation.ts';

/** Employee Login screen for Hamoula AdminWeb (/login). */
export function AdminLoginPage() {
  const { t } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [activeError, setActiveError] =
    useState<AdminLoginValidationError | null>(null);

  const emailWrapperRef = useRef<HTMLDivElement>(null);
  const passwordWrapperRef = useRef<HTMLDivElement>(null);

  const clearFieldErrorOnFocus = (field: AdminLoginField) => {
    setActiveError((prev) => (prev?.field === field ? null : prev));
  };

  const scrollFieldIntoView = (field: AdminLoginField) => {
    const target =
      field === 'email' ? emailWrapperRef.current : passwordWrapperRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationError = validateAdminLoginSequential({ email, password });
    if (validationError) {
      setActiveError(validationError);
      scrollFieldIntoView(validationError.field);
      return;
    }

    setActiveError(null);
    navigate('/verification-queue');
  };

  const emailHasError = activeError?.field === 'email';
  const passwordHasError = activeError?.field === 'password';

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-canvas px-4 py-5 sm:px-6 sm:py-8">
      {/* Subtle geometric logistics grid + Sovereign Indigo & Copper radial glow (operational-safe, non-distracting) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-32 start-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-[0.07] blur-3xl"
          style={{
            background:
              'radial-gradient(circle, var(--admin-primary) 0%, var(--admin-copper-accent) 55%, transparent 75%)',
          }}
        />
        <svg
          className="h-full w-full opacity-[0.035]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="hamoola-corridor-grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <circle cx="0" cy="0" r="1.5" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hamoola-corridor-grid)" />
        </svg>
      </div>

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-5xl flex-col sm:min-h-[calc(100vh-4rem)]">
        {/* Top Header Bar: end-aligned theme & language switcher pills */}
        <header className="flex w-full items-center justify-end gap-2">
          <ThemeSwitcherPill />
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
          <section className="admin-surface-card relative w-full max-w-[440px] overflow-hidden rounded-[18px] border border-line-subtle bg-surface p-6 shadow-md sm:p-8">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-copper-accent via-primary to-primary-deep"
            />
            <div className="mb-6 text-center">
              <h1 className="text-[22px] font-bold leading-snug text-ink sm:text-[24px]">
                {t('auth:screens.AdminLoginScreen.title')}
              </h1>
              <p className="mt-1.5 text-[14px] font-normal text-ink-muted">
                {t('auth:screens.AdminLoginScreen.subtitle')}
              </p>
            </div>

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
                        ? 'text-danger group-focus-within:text-primary-text'
                        : 'text-ink-muted group-focus-within:text-primary-text',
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
                      'admin-input ltr:ps-11 ltr:pe-4 rtl:pe-11 rtl:ps-4 text-[14.5px] font-medium rtl:text-end',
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
                        ? 'text-danger group-focus-within:text-primary-text'
                        : 'text-ink-muted group-focus-within:text-primary-text',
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
                    className="absolute inset-y-0 end-2 flex cursor-pointer items-center justify-center rounded-lg px-2 text-ink-muted transition-colors hover:text-primary-text focus-visible:outline-2 focus-visible:outline-primary"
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

              {/* Primary CTA Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="admin-btn-press flex h-[52px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[15.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t('auth:screens.AdminLoginScreen.submitButton')}
                </button>
              </div>
            </form>

            {/* Quiet Security Footer Note */}
            <div className="mt-5 flex items-center justify-center gap-2 border-t border-line-subtle pt-4 text-center text-ink-muted">
              <AppIcon name="shieldCheck" size="xs" />
              <p className="text-[12px] font-medium">
                {t('auth:screens.AdminLoginScreen.auditNotice')}
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
