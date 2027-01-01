import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  type CountryCatalogItem,
  fetchCountriesCatalogApi,
  fetchPublicAuthPolicyApi,
  loginPartnerApi,
  resendPartnerOtpApi,
  verifyDeviceOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';

const REMEMBERED_PHONE_KEY = 'hamoola_partnerweb_remembered_phone';

const BLOCK_REASON_MAP: Record<string, string> = {
  'Identity.Auth.Login.AccountLocked': 'locked',
  'Identity.Auth.Login.AccountBanned': 'banned',
  'Identity.Auth.Login.AccountSuspended': 'suspended',
  'Identity.Auth.Login.AccountRevoked': 'revoked',
  'Identity.Auth.Login.AccountDeleted': 'deleted',
  'Identity.Auth.Login.AccountPendingDeletion': 'pending_deletion',
};

function readRememberedPhone(): { countryCode: string; phoneNumber: string } | null {
  try {
    const raw = window.localStorage.getItem(REMEMBERED_PHONE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { countryCode?: string; phoneNumber?: string };
    if (parsed.countryCode && parsed.phoneNumber) {
      return { countryCode: parsed.countryCode, phoneNumber: parsed.phoneNumber };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveRememberedPhone(countryCode: string, phoneNumber: string): void {
  try {
    window.localStorage.setItem(
      REMEMBERED_PHONE_KEY,
      JSON.stringify({ countryCode, phoneNumber }),
    );
  } catch {
    // ignore storage errors
  }
}

export function LoginPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { applySession } = usePartnerSession();
  const { showToast } = useToast();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const remembered = readRememberedPhone();
  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  const [countryCode, setCountryCode] = useState(remembered?.countryCode ?? '+967');
  const [phoneNumber, setPhoneNumber] = useState(remembered?.phoneNumber ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [deviceOtpMode, setDeviceOtpMode] = useState(false);
  const [otpLength, setOtpLength] = useState(6);
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);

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
      saveRememberedPhone(countryCode, phoneNumber.trim());
      applySession(res.data);
      navigateAfterLogin();
      return;
    }

    if (res.code === 'Identity.Auth.Login.DeviceOtpRequired') {
      saveRememberedPhone(countryCode, phoneNumber.trim());
      clearError();
      setOtpCode('');
      setCooldown(60);
      setDeviceOtpMode(true);
      if (res.message) {
        showToast(res.message, 'info');
      }
      return;
    }

    const blockReason = res.code ? BLOCK_REASON_MAP[res.code] : undefined;
    if (blockReason) {
      const minutesMatch = res.message?.match(/\d+/);
      const minutesParam =
        blockReason === 'locked' && minutesMatch
          ? `&minutes=${encodeURIComponent(minutesMatch[0])}`
          : '';
      navigate(`/security-block?reason=${blockReason}${minutesParam}`, { replace: true });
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
    setSubmitting(false);

    if (res.ok && res.data) {
      applySession(res.data);
      navigateAfterLogin();
      return;
    }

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
        showToast(
          t('auth:screens.RegisterScreen.devPreviewHint', { code: res.data.devPreviewCode }),
          'info',
        );
      }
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
        <div className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-sm sm:p-8">
          <h2 className="text-[22px] font-extrabold text-ink">
            {t('auth:screens.LoginScreen.deviceOtpTitle')}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
            {t('auth:screens.LoginScreen.deviceOtpSubtitle', {
              count: otpLength,
              phone: `${countryCode} ${phoneNumber}`,
            })}
          </p>

          <form onSubmit={(e) => void handleDeviceOtpSubmit(e)} className="mt-6 space-y-5">
            <OtpBoxesInput
              length={otpLength}
              value={otpCode}
              errorMessage={activeError?.field === 'otp' ? activeError.message : undefined}
              onChange={setOtpCode}
              onFocusField={() => dismissFieldError('otp')}
            />

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {t('auth:screens.LoginScreen.deviceOtpSubmitBtn')}
            </button>

            <div className="flex items-center justify-between text-[13px]">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={() => void handleResendDeviceOtp()}
                className="font-bold text-primary-text disabled:text-ink-faint"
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
                className="font-bold text-ink-muted hover:text-ink"
              >
                {t('auth:screens.LoginScreen.deviceOtpBackBtn')}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-sm sm:p-8">
          <h2 className="text-[22px] font-extrabold text-ink">
            {t('auth:screens.LoginScreen.title')}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {t('auth:screens.LoginScreen.subtitle')}
          </p>

          {sessionExpiredReason && (
            <div className="mt-4 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] font-bold text-warning-strong">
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
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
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
                  className={`hamoola-ltr-input h-11 w-full rounded-xl border bg-surface pe-11 ps-3.5 text-[14px] text-ink outline-none focus:border-primary ${
                    activeError?.field === 'password'
                      ? 'border-danger'
                      : 'border-line'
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
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-ink-muted"
                >
                  <AppIcon name={showPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'password' && (
                <p className="mt-1.5 text-[12px] font-bold text-danger-strong">
                  {activeError.message}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Link
                to={
                  phoneNumber.trim()
                    ? `/forgot-password?phone=${encodeURIComponent(phoneNumber.trim())}&countryCode=${encodeURIComponent(countryCode)}`
                    : '/forgot-password'
                }
                className="text-[12px] font-bold text-primary-text hover:underline"
              >
                {t('auth:screens.LoginScreen.forgotPasswordLink')}
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting
                ? t('auth:screens.LoginScreen.submittingBtn')
                : t('auth:screens.LoginScreen.submitBtn')}
            </button>
          </form>

          <p className="mt-6 text-center text-[13px] text-ink-muted">
            {t('auth:screens.LoginScreen.noAccountPrompt')}{' '}
            <Link
              to="/register"
              className="font-bold text-primary-text hover:underline"
            >
              {t('auth:screens.LoginScreen.registerLink')}
            </Link>
          </p>
        </div>
      )}
    </AuthSplitShell>
  );
}
