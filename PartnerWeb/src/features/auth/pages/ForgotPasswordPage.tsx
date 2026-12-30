import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  type CountryCatalogItem,
  fetchCountriesCatalogApi,
  fetchPublicAuthPolicyApi,
  resetForgotPasswordApi,
  startForgotPasswordApi,
  verifyForgotPasswordOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { resendPartnerOtpApi } from '../../../shared/api/identityAuthApi.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';

function hasStrongPasswordComplexity(value: string): boolean {
  return /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
}

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const initialPhone = searchParams.get('phone') ?? '';
  const initialCountry = searchParams.get('countryCode') ?? '+967';

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  const [countryCode, setCountryCode] = useState(initialCountry);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [otpLength, setOtpLength] = useState(6);
  const [passwordMinLength, setPasswordMinLength] = useState(8);
  const [otpCode, setOtpCode] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [setupToken, setSetupToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<'phone' | 'otp' | 'password' | 'confirmPassword'>();

  useEffect(() => {
    void fetchPublicAuthPolicyApi(locale).then((res) => {
      if (res.ok && res.data) {
        setOtpLength(res.data.otpLength);
        setPasswordMinLength(res.data.passwordMinLength);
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

  const handleStart = async (e: FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      showError('phone', 'validation.phone.required');
      return;
    }

    setSubmitting(true);
    const res = await startForgotPasswordApi(countryCode, phoneNumber.trim(), locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      clearError();
      setOtpCode('');
      setOtpLength(res.data.otpLength);
      setDevPreviewCode(res.data.devPreviewCode);
      setCooldown(res.data.resendCooldownSeconds || 60);
      setStep(1);
      return;
    }

    showApiError('phone', res.message, res.fallbackKey);
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (otpCode.length < otpLength) {
      showError('otp', 'validation.otp.required');
      return;
    }

    setSubmitting(true);
    const res = await verifyForgotPasswordOtpApi(
      countryCode,
      phoneNumber.trim(),
      otpCode,
      locale,
    );
    setSubmitting(false);

    if (res.ok && res.data) {
      clearError();
      setSetupToken(res.data.setupToken);
      setPasswordMinLength(res.data.passwordMinLength || passwordMinLength);
      setStep(2);
      return;
    }

    if (res.status === 429) {
      setOtpCode('');
    }
    showApiError('otp', res.message, res.fallbackKey);
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || submitting) return;
    const res = await resendPartnerOtpApi(
      countryCode,
      phoneNumber.trim(),
      'PASSWORD_RESET',
      locale,
    );
    if (res.ok && res.data) {
      clearError();
      setOtpCode('');
      setCooldown(res.data.resendCooldownSeconds || 60);
      setDevPreviewCode(res.data.devPreviewCode);
      return;
    }

    showApiError('otp', res.message, res.fallbackKey);
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      showError('password', 'validation.password.required');
      return;
    }
    if (password.length < passwordMinLength) {
      showApiError(
        'password',
        t('common:validation.password.minLength', { min: passwordMinLength }),
      );
      return;
    }
    if (!hasStrongPasswordComplexity(password)) {
      showError('password', 'validation.password.strength');
      return;
    }
    if (password !== confirmPassword) {
      showError('confirmPassword', 'validation.password.mismatch');
      return;
    }

    setSubmitting(true);
    const res = await resetForgotPasswordApi(setupToken, password, confirmPassword, locale);
    setSubmitting(false);

    if (res.ok) {
      showToast(t('auth:screens.ForgotPasswordScreen.resetSuccess'), 'success');
      navigate('/login', { replace: true });
      return;
    }

    showApiError('password', res.message, res.fallbackKey);
  };

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-sm sm:p-8">
        {step === 0 && (
          <form onSubmit={(e) => void handleStart(e)} className="space-y-4">
            <h2 className="text-[22px] font-extrabold text-ink">
              {t('auth:screens.ForgotPasswordScreen.title')}
            </h2>
            <p className="text-[13px] text-ink-muted">
              {t('auth:screens.ForgotPasswordScreen.subtitle')}
            </p>

            <CountryPhoneField
              label={t('auth:screens.ForgotPasswordScreen.phoneLabel')}
              placeholder="77xxxxxxx"
              countries={countries}
              countryCode={countryCode}
              phoneNumber={phoneNumber}
              language={locale}
              errorMessage={activeError?.field === 'phone' ? activeError.message : undefined}
              onCountryChange={setCountryCode}
              onPhoneChange={setPhoneNumber}
              onFocusField={() => dismissFieldError('phone')}
            />

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {t('auth:screens.ForgotPasswordScreen.sendOtpBtn')}
            </button>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-ink">
              {t('auth:screens.ForgotPasswordScreen.otpTitle')}
            </h2>
            <p className="text-[13px] text-ink-muted">
              {t('auth:screens.ForgotPasswordScreen.otpSubtitle', {
                count: otpLength,
                phone: `${countryCode} ${phoneNumber}`,
              })}
            </p>

            {devPreviewCode && (
              <div className="rounded-xl border border-info-border bg-info-soft px-3 py-2 text-[12px] font-bold text-info-strong">
                {t('auth:screens.RegisterScreen.devPreviewHint', { code: devPreviewCode })}
              </div>
            )}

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
              {t('auth:screens.ForgotPasswordScreen.verifyOtpBtn')}
            </button>

            <div className="flex items-center justify-between text-[13px]">
              <button
                type="button"
                disabled={cooldown > 0 || submitting}
                onClick={() => void handleResendOtp()}
                className="font-bold text-primary-text disabled:text-ink-faint"
              >
                {cooldown > 0
                  ? t('auth:screens.ForgotPasswordScreen.resendCountdown', { seconds: cooldown })
                  : t('auth:screens.ForgotPasswordScreen.resendOtpBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setOtpCode('');
                  setStep(0);
                }}
                className="font-bold text-ink-muted hover:text-ink"
              >
                {t('auth:screens.ForgotPasswordScreen.backToPhoneBtn')}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-ink">
              {t('auth:screens.ForgotPasswordScreen.resetTitle')}
            </h2>

            <PasswordSetupFields
              passwordLabel={t('auth:screens.ForgotPasswordScreen.newPasswordLabel')}
              confirmLabel={t('auth:screens.ForgotPasswordScreen.confirmPasswordLabel')}
              password={password}
              confirmPassword={confirmPassword}
              passwordError={activeError?.field === 'password' ? activeError.message : undefined}
              confirmError={
                activeError?.field === 'confirmPassword' ? activeError.message : undefined
              }
              onPasswordChange={setPassword}
              onConfirmChange={setConfirmPassword}
              onFocusPassword={() => dismissFieldError('password')}
              onFocusConfirm={() => dismissFieldError('confirmPassword')}
            />

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {t('auth:screens.ForgotPasswordScreen.resetBtn')}
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="text-[13px] font-bold text-primary-text hover:underline"
          >
            {t('auth:screens.ForgotPasswordScreen.backToLogin')}
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  );
}
