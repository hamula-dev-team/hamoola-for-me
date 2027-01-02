import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  fetchPublicAuthPolicyApi,
  resendDeviceOtpApi,
  verifyDeviceOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  SHIPPER_EXPIRED_NOTICE_KEY,
  SHIPPER_RETURN_TO_STORAGE_KEY,
} from '../../../shared/session/sessionManager.ts';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  formatPhoneDisplay,
  normalizePhoneDigits,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { useCountriesCatalog } from '../hooks/useCountriesCatalog.ts';
import {
  resolveSecurityBlockRedirect,
  shouldClearOtpOnError,
} from '../utils/authHelpers.ts';

type LoginField = 'phone' | 'password' | 'deviceOtp';

const DEFAULT_OTP_LENGTH = 6;
const DEFAULT_RESEND_SECONDS = 60;

function readDeviceOtpPreviewCode(meta: unknown): string | null {
  if (!meta || typeof meta !== 'object') return null;
  const code = (meta as { devPreviewCode?: unknown }).devPreviewCode;
  return typeof code === 'string' && code.trim() ? code.trim() : null;
}

function readDeviceOtpChallenge(meta: unknown): {
  otpLength: number | null;
  otpExpiresInSeconds: number | null;
  resendCooldownSeconds: number | null;
  devPreviewCode: string | null;
} {
  if (!meta || typeof meta !== 'object') {
    return { otpLength: null, otpExpiresInSeconds: null, resendCooldownSeconds: null, devPreviewCode: null };
  }
  const payload = meta as Record<string, unknown>;
  const readPositiveInteger = (value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
  return {
    otpLength: readPositiveInteger(payload.otpLength),
    otpExpiresInSeconds: readPositiveInteger(payload.otpExpiresInSeconds),
    resendCooldownSeconds: readPositiveInteger(payload.resendCooldownSeconds),
    devPreviewCode: readDeviceOtpPreviewCode(meta),
  };
}

export function LoginPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { loginWithPhone, establishSessionFromAuth } = useShipperSession();
  const countries = useCountriesCatalog(i18n.language);

  const [deviceOtpStep, setDeviceOtpStep] = useState(false);
  const [otpLength, setOtpLength] = useState(DEFAULT_OTP_LENGTH);
  const [otpDigits, setOtpDigits] = useState<string[]>(
    Array.from({ length: DEFAULT_OTP_LENGTH }, () => ''),
  );
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_RESEND_SECONDS);
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(0);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [verifyingDeviceOtp, setVerifyingDeviceOtp] = useState(false);
  const expiredToastShownRef = useRef(false);

  useEffect(() => {
    let active = true;
    void fetchPublicAuthPolicyApi(i18n.language).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const nextOtpLen = Math.max(4, res.data.otpLength || DEFAULT_OTP_LENGTH);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
    });
    return () => {
      active = false;
    };
  }, [i18n.language]);

  useEffect(() => {
    if (!deviceOtpStep || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deviceOtpStep, secondsLeft]);

  useEffect(() => {
    if (!deviceOtpStep || otpExpiresInSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setDevPreviewCode(null);
      setOtpDigits(Array.from({ length: otpLength }, () => ''));
      setOtpExpiresInSeconds(0);
    }, otpExpiresInSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [deviceOtpStep, otpExpiresInSeconds, otpLength]);

  useEffect(() => {
    if (expiredToastShownRef.current) return;
    let flagSet = false;
    try {
      flagSet = window.sessionStorage.getItem(SHIPPER_EXPIRED_NOTICE_KEY) === '1';
      window.sessionStorage.removeItem(SHIPPER_EXPIRED_NOTICE_KEY);
    } catch {
      flagSet = false;
    }
    if (flagSet || searchParams.get('reason') === 'session_expired') {
      expiredToastShownRef.current = true;
      showToast(t('session.expiredRedirectNotice', { ns: 'common' }), 'warning');
      if (searchParams.has('reason')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('reason');
        setSearchParams(nextParams, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, showToast, t]);

  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    countries[0],
  );
  useEffect(() => {
    setSelectedCountry((prev) => {
      const matched = countries.find((c) => c.isoCode === prev.isoCode);
      return matched ?? countries[0];
    });
  }, [countries]);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const developmentPassword = import.meta.env.DEV
    ? import.meta.env.VITE_DEV_SHARED_PASSWORD ?? ''
    : '';
  const [showDevelopmentAccounts, setShowDevelopmentAccounts] = useState(false);
  const [selectedDevelopmentAccount, setSelectedDevelopmentAccount] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError } =
    useSequentialFormError<LoginField>();

  const resetSuccess = searchParams.get('reset') === 'success';

  const resolveReturnTarget = useCallback((): string => {
    const queryReturn = searchParams.get('returnTo');
    let storedReturn: string | null = null;
    try {
      storedReturn = window.sessionStorage.getItem(SHIPPER_RETURN_TO_STORAGE_KEY);
      window.sessionStorage.removeItem(SHIPPER_RETURN_TO_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    const candidate = queryReturn || storedReturn;
    if (candidate && candidate.startsWith('/') && !candidate.startsWith('/login')) {
      return candidate;
    }
    return '/dashboard';
  }, [searchParams]);

  const resolveErrorText = (field: LoginField): string | null => {
    if (activeError?.field !== field) return null;
    if (activeError.directMessage) return activeError.directMessage;
    if (activeError.messageKey) {
      return t(activeError.messageKey, { ns: 'common', count: otpLength });
    }
    return null;
  };

  const phoneErrorText = resolveErrorText('phone');
  const passwordErrorText = resolveErrorText('password');
  const deviceOtpErrorText = resolveErrorText('deviceOtp');
  const formattedCountdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const phoneErrorKey = validatePhoneNumber(
      phoneNumber,
      selectedCountry.dialCode,
      selectedCountry.minLength,
      selectedCountry.maxLength,
    );
    if (phoneErrorKey) {
      showError('phone', phoneErrorKey);
      return;
    }

    if (!password) {
      showError('password', 'validation.password.required');
      return;
    }

    clearError();
    setIsSubmitting(true);
    try {
      const result = await loginWithPhone(
        selectedCountry.dialCode,
        phoneNumber,
        password,
      );
      if (!result.ok) {
        if (result.errorCode === 'Identity.Auth.Login.DeviceOtpRequired') {
          showToast(result.errorMessage || t('screens.VerifyDeviceOtpScreen.subtitle'), 'info');
          const challenge = readDeviceOtpChallenge(result.meta);
          const nextLength = challenge.otpLength ?? otpLength;
          const nextPreviewCode = import.meta.env.DEV ? challenge.devPreviewCode : null;
          setOtpLength(nextLength);
          setSecondsLeft(challenge.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS);
          setOtpExpiresInSeconds(challenge.otpExpiresInSeconds ?? 0);
          setDevPreviewCode(nextPreviewCode);
          setOtpDigits(nextPreviewCode ? nextPreviewCode.split('').slice(0, nextLength) : Array.from({ length: nextLength }, () => ''));
          setDeviceOtpStep(true);
          return;
        }
        const blockRedirect = resolveSecurityBlockRedirect(
          result.errorCode,
          result.errorMessage,
        );
        if (blockRedirect) {
          showToast(
            result.errorMessage || (result.errorKey ? t(result.errorKey, { ns: 'common' }) : t('errors.unknown', { ns: 'common' })),
            'error',
          );
          navigate(blockRedirect, { replace: true });
          return;
        }
        showApiError('password', result.errorMessage, result.errorKey);
        return;
      }

      navigate(resolveReturnTarget(), { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendDeviceOtp = async () => {
    if (isResendingOtp || verifyingDeviceOtp) return;
    clearError();
    setIsResendingOtp(true);
    try {
      const res = await resendDeviceOtpApi(
        selectedCountry.dialCode,
        normalizePhoneDigits(phoneNumber),
        i18n.language,
      );
      if (!res.ok || !res.data) {
        showApiError('deviceOtp', res.message, res.fallbackKey);
        return;
      }
      const nextOtpLen = Math.max(4, res.data.otpLength || otpLength);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setSecondsLeft(
        Math.max(0, res.data.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS),
      );
      const nextPreviewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setOtpExpiresInSeconds(Math.max(0, res.data.otpExpiresInSeconds ?? 0));
      setDevPreviewCode(nextPreviewCode);
      setOtpDigits(nextPreviewCode ? nextPreviewCode.split('').slice(0, nextOtpLen) : Array.from({ length: nextOtpLen }, () => ''));
    } finally {
      setIsResendingOtp(false);
    }
  };

  const handleVerifyDeviceOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (verifyingDeviceOtp) return;
    const code = otpDigits.join('');
    if (code.length < otpLength) {
      showError('deviceOtp', 'validation.otp.incompleteDynamic');
      return;
    }
    clearError();
    setVerifyingDeviceOtp(true);
    try {
      const res = await verifyDeviceOtpApi(
        selectedCountry.dialCode,
        normalizePhoneDigits(phoneNumber),
        code,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        if (shouldClearOtpOnError(res.code, res.status)) {
          setOtpDigits(Array.from({ length: otpLength }, () => ''));
        }
        showApiError('deviceOtp', res.message, res.fallbackKey);
        return;
      }
      setDevPreviewCode(null);
      setOtpDigits(Array.from({ length: otpLength }, () => ''));
      setOtpExpiresInSeconds(0);
      establishSessionFromAuth(res.data);
      navigate(resolveReturnTarget(), { replace: true });
    } finally {
      setVerifyingDeviceOtp(false);
    }
  };

  if (deviceOtpStep) {
    return (
      <AuthSplitShell>
        <div className="space-y-6">
          <header className="space-y-1.5 text-start">
            <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.VerifyDeviceOtpScreen.title')}
            </h1>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.VerifyDeviceOtpScreen.subtitle')}
            </p>
          </header>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 dark:border-[#1E40AF] dark:bg-[#172554]/50">
            <span
              dir="ltr"
              className="text-[15px] font-bold tracking-wide text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
            >
              {formatPhoneDisplay(selectedCountry.dialCode, phoneNumber)}
            </span>
          </div>

          {import.meta.env.DEV && devPreviewCode && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-center text-[12px] font-bold text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]"
            >
              <p>{t('screens.LoginScreen.devPreviewAutoFilled')}</p>
              <p dir="ltr" className="mt-1 font-mono text-base tracking-[0.3em] tabular-nums">
                {devPreviewCode}
              </p>
            </div>
          )}

          <form onSubmit={handleVerifyDeviceOtp} noValidate className="space-y-5">
            <div data-field-id="deviceOtp" className="space-y-2 text-center">
              <OtpBoxesInput
                digits={otpDigits}
                length={otpLength}
                hasError={Boolean(deviceOtpErrorText)}
                onChangeDigits={setOtpDigits}
                onInteract={clearError}
              />
              {deviceOtpErrorText && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {deviceOtpErrorText}
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="clock" size="xs" />
              {secondsLeft > 0 ? (
                <span className="tabular-nums">
                  {t('screens.RegisterScreen.step2.resendCountdown', {
                    time: formattedCountdown,
                  })}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isResendingOtp || verifyingDeviceOtp}
                  onClick={() => void handleResendDeviceOtp()}
                  className="cursor-pointer font-bold text-[#0F4C81] hover:underline disabled:opacity-50 dark:text-[#60A5FA]"
                >
                  {isResendingOtp
                    ? t('screens.RegisterScreen.step2.resendingAction')
                    : t('screens.RegisterScreen.step2.resendAction')}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyingDeviceOtp}
              className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white transition-colors hover:bg-[#0D3F6B] disabled:opacity-60"
            >
              {verifyingDeviceOtp
                ? t('screens.VerifyDeviceOtpScreen.submittingButton')
                : t('screens.VerifyDeviceOtpScreen.submitButton')}
            </button>

            <button
              type="button"
              onClick={() => {
                clearError();
                setDevPreviewCode(null);
                setOtpExpiresInSeconds(0);
                setDeviceOtpStep(false);
              }}
              className="flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-[#CBD5E1] text-[13px] font-bold text-[#0F172A] dark:border-[#334155] dark:text-[#F1F5F9]"
            >
              {t('screens.VerifyDeviceOtpScreen.backToLogin')}
            </button>
          </form>
        </div>
      </AuthSplitShell>
    );
  }

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <header className="space-y-1.5 text-start">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.LoginScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.LoginScreen.subtitle')}
          </p>
        </header>

        {import.meta.env.DEV && (
          <section className="rounded-xl border border-info-border bg-info-soft/60">
            <button
              type="button"
              aria-expanded={showDevelopmentAccounts}
              onClick={() => setShowDevelopmentAccounts((open) => !open)}
              className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 text-start text-[13px] font-bold text-info-strong"
            >
              <span>{t('screens.LoginScreen.developmentAccounts')}</span>
              <AppIcon name="chevronDown" size="xs" className={showDevelopmentAccounts ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
            {showDevelopmentAccounts && (
              <div className="space-y-1 border-t border-info-border px-3.5 py-3">
                {[
                  { key: 'developmentIndividualShipper', phone: '783707104', sharedPasswordReady: false },
                  { key: 'developmentBusinessShipper', phone: '771000001', sharedPasswordReady: true },
                ].map((account) => (
                  <button
                    key={account.key}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(countries.find((country) => country.dialCode === '+967') ?? countries[0]);
                      setPhoneNumber(account.phone);
                      setPassword(account.sharedPasswordReady ? developmentPassword : '');
                      setSelectedDevelopmentAccount(account.key);
                      clearError();
                    }}
                    className="flex min-h-12 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-2.5 text-start hover:bg-surface"
                  >
                    <span className="text-[13px] font-bold text-ink">
                      {t(`screens.LoginScreen.${account.key}`)}
                    </span>
                    <span dir="ltr" className="text-[12px] font-semibold text-ink-muted">
                      +967 {account.phone}
                    </span>
                  </button>
                ))}
                {!developmentPassword && (
                  <p className="px-2.5 pt-2 text-[12px] text-ink-muted">
                    {t('screens.LoginScreen.developmentPasswordNotConfigured')}
                  </p>
                )}
                {selectedDevelopmentAccount === 'developmentIndividualShipper' && (
                  <p className="px-2.5 pt-2 text-[12px] text-ink-muted">
                    {t('screens.LoginScreen.developmentIndividualPasswordNotSynced')}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {resetSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-3.5 py-2.5 text-[13px] font-bold text-[#15803D] dark:border-[#22C55E]/35 dark:bg-[#14532D]/40 dark:text-[#86EFAC]">
            <AppIcon name="checkCircle" size="sm" className="shrink-0" />
            <span>{t('screens.ForgotPasswordScreen.resetSuccessBanner')}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div data-field-id="phone">
            <CountryPhoneField
              id="login-phone"
              label={t('screens.LoginScreen.phoneLabel')}
              selectedCountry={selectedCountry}
              phoneValue={phoneNumber}
              errorText={phoneErrorText}
              onSelectCountry={(country) => {
                clearError();
                setSelectedCountry(country);
              }}
              onChangePhone={(digits) => {
                clearError();
                setPhoneNumber(digits);
              }}
              onFocusPhone={clearError}
              autoComplete="username"
            />
          </div>

          <div data-field-id="password" className="space-y-1.5 text-start">
            <label
              htmlFor="login-password"
              className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              {t('screens.LoginScreen.passwordLabel')}
            </label>
            <div
              className={[
                'flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]',
                passwordErrorText
                  ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
                  : 'border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus-within:border-[#60A5FA]',
              ].join(' ')}
            >
              <input
                id="login-password"
                dir="ltr"
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setPassword(e.target.value);
                }}
                placeholder={t('screens.LoginScreen.passwordPlaceholder')}
                className="hamoola-ltr-input h-12 w-full bg-transparent px-2.5 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={t(
                  showPassword
                    ? 'screens.LoginScreen.hidePasswordAria'
                    : 'screens.LoginScreen.showPasswordAria',
                )}
                className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#293548]"
              >
                <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
              </button>
            </div>

            {passwordErrorText && (
              <p
                role="alert"
                className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
              >
                {passwordErrorText}
              </p>
            )}

            <div className="flex justify-end pt-0.5">
              <Link
                to={
                  phoneNumber.trim()
                    ? `/forgot-password?phone=${encodeURIComponent(
                        `${selectedCountry.dialCode}${phoneNumber.replace(/\D/g, '')}`,
                      )}`
                    : '/forgot-password'
                }
                className="text-[13px] font-semibold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
              >
                {t('screens.LoginScreen.forgotPasswordLink')}
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
          >
            <span>{t('screens.LoginScreen.submitButton')}</span>
            <AppIcon
              name="arrowForward"
              size="sm"
              className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
            />
          </button>
        </form>

        <p className="text-center text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          {t('screens.LoginScreen.noAccountPrefix')}{' '}
          <Link
            to="/register"
            className="font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
          >
            {t('screens.LoginScreen.createAccountLink')}
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
