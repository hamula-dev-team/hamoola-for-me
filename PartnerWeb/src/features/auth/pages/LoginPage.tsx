import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getOrCreatePartnerDeviceId } from '../../../shared/api/httpClient.ts';
import {
  type CountryCatalogItem,
  fetchCountriesCatalogApi,
  fetchPublicAuthPolicyApi,
  loginPartnerApi,
  resendPartnerOtpApi,
  setPrimaryDeviceApi,
  verifyDeviceOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';

const BLOCK_REASON_MAP: Record<string, string> = {
  'Identity.Auth.Login.AccountLocked': 'locked',
  'Identity.Auth.Login.AccountBanned': 'banned',
  'Identity.Auth.Login.AccountSuspended': 'suspended',
  'Identity.Auth.Login.AccountRevoked': 'revoked',
  'Identity.Auth.Login.AccountDeleted': 'deleted',
};

export function LoginPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { applySession } = usePartnerSession();
  const { showToast } = useToast();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  const [countryCode, setCountryCode] = useState('+967');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [deviceOtpMode, setDeviceOtpMode] = useState(false);
  const [trustThisDevice, setTrustThisDevice] = useState(true);
  const [otpLength, setOtpLength] = useState(6);
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);

  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<'phone' | 'password' | 'otp'>();

  const sessionExpiredReason = searchParams.get('reason') === 'session_expired';
  const returnTo = searchParams.get('returnTo');

  useEffect(() => {
    void fetchPublicAuthPolicyApi(locale).then((res) => {
      if (res.ok && res.data?.otpLength) {
        setOtpLength(res.data.otpLength);
      }
    });
    void fetchCountriesCatalogApi(locale).then((res) => {
      if (res.ok && res.data && res.data.length > 0) {
        setCountries(res.data);
        setCountryCode((prev) =>
          res.data!.some((c) => c.dialCode === prev) ? prev : res.data![0].dialCode,
        );
      }
    });
  }, [locale]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const navigateAfterLogin = () => {
    const safeTarget =
      returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && returnTo !== '/login'
        ? returnTo
        : '/dashboard';
    navigate(safeTarget, { replace: true });
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      showError('phone', 'validation.phone.required');
      return;
    }
    if (!password) {
      showError('password', 'validation.password.required');
      return;
    }

    setSubmitting(true);
    const res = await loginPartnerApi(countryCode, phoneNumber.trim(), password, locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      applySession(res.data);
      navigateAfterLogin();
      return;
    }

    if (res.code === 'Identity.Auth.Login.DeviceOtpRequired') {
      const challenge =
        res.meta && typeof res.meta === 'object'
          ? (res.meta as {
              otpLength?: number;
              resendCooldownSeconds?: number;
              devPreviewCode?: string | null;
            })
          : null;
      clearError();
      setOtpCode('');
      if (challenge?.otpLength) {
        setOtpLength(challenge.otpLength);
      }
      setDevPreviewCode(challenge?.devPreviewCode ?? null);
      setCooldown(challenge?.resendCooldownSeconds || 60);
      setDeviceOtpMode(true);
      if (res.message) {
        showToast(res.message, 'info');
      }
      return;
    }

    const blockReason = res.code ? BLOCK_REASON_MAP[res.code] : undefined;
    if (blockReason) {
      navigate(`/security-block?reason=${blockReason}`, { replace: true });
      return;
    }

    showToast(
      res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
      'error',
    );
  };

  const handleDeviceOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (otpCode.length < otpLength) {
      showError('otp', 'validation.otp.required');
      return;
    }

    setSubmitting(true);
    const res = await verifyDeviceOtpApi(countryCode, phoneNumber.trim(), otpCode, locale);

    if (res.ok && res.data) {
      applySession(res.data);
      if (trustThisDevice && password) {
        try {
          const trustRes = await setPrimaryDeviceApi(
            password,
            getOrCreatePartnerDeviceId(),
            locale,
            res.data.accessToken,
          );
          if (trustRes.ok) {
            showToast(t('auth:screens.LoginScreen.deviceTrustedToast'), 'success');
          }
        } catch {
          // Non-blocking: login already succeeded cleanly.
        }
      }
      setSubmitting(false);
      navigateAfterLogin();
      return;
    }

    setSubmitting(false);
    showApiError('otp', res.message, res.fallbackKey);
  };

  const handleResendDeviceOtp = async () => {
    if (cooldown > 0) return;
    const res = await resendPartnerOtpApi(
      countryCode,
      phoneNumber.trim(),
      'DEVICE_VERIFICATION',
      locale,
    );
    if (res.ok && res.data) {
      setCooldown(res.data.resendCooldownSeconds || 60);
      if (res.data.devPreviewCode) {
        setDevPreviewCode(res.data.devPreviewCode);
      }
      showToast(t('auth:screens.LoginScreen.resendSuccessToast'), 'success');
    } else {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
  };

  return (
    <AuthSplitShell>
      {deviceOtpMode ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8 dark:border-[#293548] dark:bg-[#131C31]">
          <h2 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('auth:screens.LoginScreen.deviceOtpTitle')}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.LoginScreen.deviceOtpSubtitle', {
              count: otpLength,
              phone: `${countryCode} ${phoneNumber}`,
            })}
          </p>

          {devPreviewCode && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-border bg-info-bg px-3.5 py-2.5 text-start">
              <div className="space-y-0.5 text-[12.5px]">
                <p className="font-bold text-info-strong">
                  {t('auth:screens.LoginScreen.devPreviewLabel')}
                </p>
                <p dir="ltr" className="font-mono text-[16px] font-extrabold tracking-[0.2em] text-ink tabular-nums">
                  {devPreviewCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOtpCode(devPreviewCode.slice(0, otpLength));
                  dismissFieldError('otp');
                }}
                className="min-h-[34px] cursor-pointer rounded-lg border border-info-border bg-surface px-3 text-[12px] font-bold text-info-strong hover:bg-surface-hover"
              >
                {t('auth:screens.LoginScreen.fillDevCodeButton')}
              </button>
            </div>
          )}

          <form onSubmit={(e) => void handleDeviceOtpSubmit(e)} className="mt-6 space-y-5">
            <OtpBoxesInput
              length={otpLength}
              value={otpCode}
              errorMessage={activeError?.field === 'otp' ? activeError.message : undefined}
              onChange={setOtpCode}
              onFocusField={() => dismissFieldError('otp')}
            />

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line-subtle bg-surface-subtle p-3 text-start">
              <input
                id="partner-trust-device"
                type="checkbox"
                checked={trustThisDevice}
                onChange={(e) => setTrustThisDevice(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span className="space-y-0.5 text-[12.5px]">
                <span className="block font-bold text-ink">
                  {t('auth:screens.LoginScreen.trustDeviceLabel')}
                </span>
                <span className="block text-[11.5px] text-ink-muted">
                  {t('auth:screens.LoginScreen.trustDeviceHint')}
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('auth:screens.LoginScreen.deviceOtpSubmitBtn')}
            </button>

            <div className="flex items-center justify-between text-[13px]">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={() => void handleResendDeviceOtp()}
                className="font-bold text-[#0F4C81] disabled:text-[#94A3B8] dark:text-[#38BDF8]"
              >
                {cooldown > 0
                  ? t('auth:screens.LoginScreen.resendCountdown', { seconds: cooldown })
                  : t('auth:screens.LoginScreen.resendOtpBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setDeviceOtpMode(false);
                }}
                className="font-bold text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]"
              >
                {t('auth:screens.LoginScreen.deviceOtpBackBtn')}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8 dark:border-[#293548] dark:bg-[#131C31]">
          <h2 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('auth:screens.LoginScreen.title')}
          </h2>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.LoginScreen.subtitle')}
          </p>

          {sessionExpiredReason && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              {t('auth:screens.LoginScreen.sessionExpiredNotice')}
            </div>
          )}

          <form onSubmit={(e) => void handleLoginSubmit(e)} className="mt-6 space-y-4">
            <CountryPhoneField
              label={t('auth:screens.LoginScreen.phoneLabel')}
              placeholder={t('auth:screens.LoginScreen.phonePlaceholder')}
              countries={countries}
              countryCode={countryCode}
              phoneNumber={phoneNumber}
              language={locale}
              errorMessage={activeError?.field === 'phone' ? activeError.message : undefined}
              onCountryChange={setCountryCode}
              onPhoneChange={setPhoneNumber}
              onFocusField={() => dismissFieldError('phone')}
            />

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.LoginScreen.passwordLabel')}
              </label>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('auth:screens.LoginScreen.passwordPlaceholder')}
                  value={password}
                  onFocus={() => dismissFieldError('password')}
                  onChange={(e) => {
                    dismissFieldError('password');
                    setPassword(e.target.value);
                  }}
                  className={`hamoola-ltr-input h-11 w-full rounded-xl border bg-white pe-11 ps-3.5 text-[14px] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
                    activeError?.field === 'password'
                      ? 'border-rose-500'
                      : 'border-[#CBD5E1] dark:border-[#334155]'
                  }`}
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? t('auth:screens.LoginScreen.hidePassword')
                      : t('auth:screens.LoginScreen.showPassword')
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[#64748B]"
                >
                  <AppIcon name={showPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'password' && (
                <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
                  {activeError.message}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-[12px] font-bold text-[#0F4C81] hover:underline dark:text-[#38BDF8]"
              >
                {t('auth:screens.LoginScreen.forgotPasswordLink')}
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {submitting
                ? t('auth:screens.LoginScreen.submittingBtn')
                : t('auth:screens.LoginScreen.submitBtn')}
            </button>
          </form>

          <p className="mt-6 text-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.LoginScreen.noAccountPrompt')}{' '}
            <Link
              to="/register"
              className="font-bold text-[#0F4C81] hover:underline dark:text-[#38BDF8]"
            >
              {t('auth:screens.LoginScreen.registerLink')}
            </Link>
          </p>
        </div>
      )}
    </AuthSplitShell>
  );
}
