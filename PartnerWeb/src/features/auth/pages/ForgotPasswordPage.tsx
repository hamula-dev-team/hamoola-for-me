import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  type CountryCatalogItem,
  fetchCountriesCatalogApi,
  fetchPublicAuthPolicyApi,
  resetForgotPasswordApi,
  startForgotPasswordApi,
  verifyForgotPasswordOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  const [countryCode, setCountryCode] = useState('+967');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpLength, setOtpLength] = useState(6);
  const [passwordMinLength, setPasswordMinLength] = useState(8);
  const [otpCode, setOtpCode] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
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
      setOtpLength(res.data.otpLength);
      setDevPreviewCode(res.data.devPreviewCode);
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
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8 dark:border-[#293548] dark:bg-[#131C31]">
        {step === 0 && (
          <form onSubmit={(e) => void handleStart(e)} className="space-y-4">
            <h2 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.ForgotPasswordScreen.title')}
            </h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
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
              className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('auth:screens.ForgotPasswordScreen.sendOtpBtn')}
            </button>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.ForgotPasswordScreen.otpTitle')}
            </h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.ForgotPasswordScreen.otpSubtitle', {
                count: otpLength,
                phone: `${countryCode} ${phoneNumber}`,
              })}
            </p>

            {devPreviewCode && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[12px] font-bold text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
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
              className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('auth:screens.ForgotPasswordScreen.verifyOtpBtn')}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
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
              className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('auth:screens.ForgotPasswordScreen.resetBtn')}
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#38BDF8]"
          >
            {t('auth:screens.ForgotPasswordScreen.backToLogin')}
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  );
}
