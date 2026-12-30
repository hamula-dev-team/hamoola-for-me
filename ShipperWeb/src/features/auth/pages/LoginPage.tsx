import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getOrCreateShipperDeviceId } from '../../../shared/api/httpClient.ts';
import {
  resendDeviceOtpApi,
  setPrimaryDeviceApi,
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
  SUPPORTED_COUNTRIES,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';

type LoginField = 'phone' | 'password' | 'deviceOtp';

export function LoginPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { loginWithPhone, establishSessionFromAuth } = useShipperSession();
  const [deviceOtpStep, setDeviceOtpStep] = useState(false);
  const [trustThisDevice, setTrustThisDevice] = useState(true);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifyingDeviceOtp, setVerifyingDeviceOtp] = useState(false);
  const [resendingDeviceOtp, setResendingDeviceOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const expiredToastShownRef = useRef(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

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
    SUPPORTED_COUNTRIES[0],
  );
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError } =
    useSequentialFormError<LoginField>();

  const resetSuccess = searchParams.get('reset') === 'success';

  const resolveErrorText = (field: LoginField): string | null => {
    if (activeError?.field !== field) return null;
    if (activeError.directMessage) return activeError.directMessage;
    if (activeError.messageKey) {
      return t(activeError.messageKey, { ns: 'common' });
    }
    return null;
  };

  const phoneErrorText = resolveErrorText('phone');
  const passwordErrorText = resolveErrorText('password');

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
          const challenge =
            result.meta && typeof result.meta === 'object'
              ? (result.meta as {
                  otpLength?: number;
                  resendCooldownSeconds?: number;
                  devPreviewCode?: string | null;
                })
              : null;
          showToast(result.errorMessage || t('screens.VerifyDeviceOtpScreen.subtitle'), 'info');
          setOtpDigits(Array.from({ length: challenge?.otpLength || 6 }, () => ''));
          setDevPreviewCode(challenge?.devPreviewCode ?? null);
          setResendCooldown(challenge?.resendCooldownSeconds || 60);
          setDeviceOtpStep(true);
          return;
        }
        const blockMap: Record<string, string> = {
          'Identity.Auth.Login.AccountLocked': 'locked',
          'Identity.Auth.Login.AccountBanned': 'banned',
          'Identity.Auth.Login.AccountSuspended': 'suspended',
          'Identity.Auth.Login.AccountRevoked': 'revoked',
          'Identity.Auth.Login.AccountDeleted': 'deleted',
        };
        const blockReason = result.errorCode ? blockMap[result.errorCode] : undefined;
        if (blockReason) {
          showToast(
            result.errorMessage || (result.errorKey ? t(result.errorKey, { ns: 'common' }) : t('errors.unknown', { ns: 'common' })),
            'error',
          );
          navigate(`/security-block?reason=${blockReason}`, { replace: true });
          return;
        }
        showApiError('password', result.errorMessage, result.errorKey);
        return;
      }

      let targetPath = '/dashboard';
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
        targetPath = candidate;
      }
      navigate(targetPath, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyDeviceOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (verifyingDeviceOtp) return;
    const code = otpDigits.join('');
    if (code.length < 6) {
      showError('deviceOtp', 'validation.otp.incomplete');
      return;
    }
    setVerifyingDeviceOtp(true);
    try {
      const res = await verifyDeviceOtpApi(
        selectedCountry.dialCode,
        phoneNumber,
        code,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        showToast(
          res.message || (res.fallbackKey ? t(res.fallbackKey, { ns: 'common' }) : t('errors.unknown', { ns: 'common' })),
          'error',
        );
        return;
      }
      establishSessionFromAuth(res.data);
      if (trustThisDevice && password) {
        try {
          const trustRes = await setPrimaryDeviceApi(
            password,
            getOrCreateShipperDeviceId(),
            i18n.language,
            res.data.accessToken,
          );
          if (trustRes.ok) {
            showToast(t('screens.VerifyDeviceOtpScreen.deviceTrustedToast'), 'success');
          }
        } catch {
          // Non-blocking: login already succeeded cleanly.
        }
      }
      navigate('/dashboard', { replace: true });
    } finally {
      setVerifyingDeviceOtp(false);
    }
  };

  const handleResendDeviceOtp = async () => {
    if (resendingDeviceOtp || resendCooldown > 0) return;
    setResendingDeviceOtp(true);
    try {
      const res = await resendDeviceOtpApi(
        selectedCountry.dialCode,
        phoneNumber,
        i18n.language,
      );
      if (res.ok && res.data) {
        setResendCooldown(res.data.resendCooldownSeconds || 60);
        if (res.data.devPreviewCode) {
          setDevPreviewCode(res.data.devPreviewCode);
        }
        showToast(t('screens.VerifyDeviceOtpScreen.resendSuccessToast'), 'success');
      } else {
        showToast(
          res.message || (res.fallbackKey ? t(res.fallbackKey, { ns: 'common' }) : t('errors.unknown', { ns: 'common' })),
          'error',
        );
      }
    } finally {
      setResendingDeviceOtp(false);
    }
  };

  if (deviceOtpStep) {
    const formattedPhone = `${selectedCountry.dialCode} ${phoneNumber.trim()}`;
    return (
      <AuthSplitShell>
        <div className="space-y-6">
          <header className="space-y-1.5 text-start">
            <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.VerifyDeviceOtpScreen.title')}
            </h1>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.VerifyDeviceOtpScreen.subtitleWithPhone', {
                phone: formattedPhone,
              })}
            </p>
          </header>

          {devPreviewCode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-border bg-info-bg px-3.5 py-2.5 text-start">
              <div className="space-y-0.5 text-[12.5px]">
                <p className="font-bold text-info-strong">
                  {t('screens.VerifyDeviceOtpScreen.devPreviewLabel')}
                </p>
                <p dir="ltr" className="font-mono text-[16px] font-extrabold tracking-[0.2em] text-ink tabular-nums">
                  {devPreviewCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const chars = devPreviewCode.slice(0, 6).split('');
                  setOtpDigits(Array.from({ length: 6 }, (_, i) => chars[i] ?? ''));
                  clearError();
                }}
                className="min-h-[34px] cursor-pointer rounded-lg border border-info-border bg-surface px-3 text-[12px] font-bold text-info-strong hover:bg-surface-hover"
              >
                {t('screens.VerifyDeviceOtpScreen.fillDevCodeButton')}
              </button>
            </div>
          )}

          <form onSubmit={handleVerifyDeviceOtp} noValidate className="space-y-5">
            <div data-field-id="deviceOtp">
              <OtpBoxesInput
                digits={otpDigits}
                hasError={activeError?.field === 'deviceOtp'}
                onChangeDigits={setOtpDigits}
                onInteract={clearError}
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line-subtle bg-surface-subtle p-3 text-start">
              <input
                id="shipper-trust-device"
                name="trustThisDevice"
                type="checkbox"
                checked={trustThisDevice}
                onChange={(e) => setTrustThisDevice(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span className="space-y-0.5 text-[12.5px]">
                <span className="block font-bold text-ink">
                  {t('screens.VerifyDeviceOtpScreen.trustDeviceLabel')}
                </span>
                <span className="block text-[11.5px] text-ink-muted">
                  {t('screens.VerifyDeviceOtpScreen.trustDeviceHint')}
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={verifyingDeviceOtp}
              className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white transition-colors hover:bg-[#0D3F6B] disabled:opacity-60"
            >
              {verifyingDeviceOtp
                ? t('screens.VerifyDeviceOtpScreen.submittingButton')
                : t('screens.VerifyDeviceOtpScreen.submitButton')}
            </button>

            <div className="flex items-center justify-between gap-2 text-[13px]">
              <button
                type="button"
                disabled={resendingDeviceOtp || resendCooldown > 0}
                onClick={() => void handleResendDeviceOtp()}
                className="cursor-pointer font-bold text-[#0F4C81] hover:underline disabled:cursor-not-allowed disabled:text-[#94A3B8] dark:text-[#60A5FA]"
              >
                {resendCooldown > 0
                  ? t('screens.VerifyDeviceOtpScreen.resendCountdown', {
                      seconds: resendCooldown,
                    })
                  : t('screens.VerifyDeviceOtpScreen.resendButton')}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearError();
                  setDevPreviewCode(null);
                  setDeviceOtpStep(false);
                }}
                className="cursor-pointer font-bold text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
              >
                {t('screens.VerifyDeviceOtpScreen.backToLogin')}
              </button>
            </div>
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
                name="password"
                autoComplete="current-password"
                dir="ltr"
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
