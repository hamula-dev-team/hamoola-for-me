import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  fetchPublicAuthPolicyApi,
  resendForgotPasswordOtpApi,
  resetForgotPasswordApi,
  startForgotPasswordApi,
  verifyForgotPasswordOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  formatPhoneDisplay,
  normalizePhoneDigits,
  validateConfirmPassword,
  validatePassword,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { AuthStepProgress } from '../components/AuthStepProgress.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';
import { useCountriesCatalog } from '../hooks/useCountriesCatalog.ts';
import {
  resolveSecurityBlockRedirect,
  shouldClearOtpOnError,
} from '../utils/authHelpers.ts';

type ForgotField = 'phone' | 'otp' | 'password' | 'confirmPassword';

const DEFAULT_OTP_LENGTH = 6;
const DEFAULT_RESEND_SECONDS = 60;

function parseInitialPhone(
  rawParam: string | null,
  countries: CountryOption[],
): {
  country: CountryOption;
  digits: string;
} {
  const cleaned = (rawParam ?? '').trim();
  if (!cleaned) {
    return { country: countries[0], digits: '' };
  }
  for (const country of countries) {
    if (cleaned.startsWith(country.dialCode)) {
      return {
        country,
        digits: cleaned.slice(country.dialCode.length).replace(/\D/g, ''),
      };
    }
  }
  return {
    country: countries[0],
    digits: cleaned.replace(/\D/g, ''),
  };
}

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const countries = useCountriesCatalog(i18n.language);

  const initialPhone = parseInitialPhone(searchParams.get('phone'), countries);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    initialPhone.country,
  );
  const [phoneNumber, setPhoneNumber] = useState(initialPhone.digits);

  useEffect(() => {
    const parsed = parseInitialPhone(searchParams.get('phone'), countries);
    setSelectedCountry((prev) => {
      const matched = countries.find((c) => c.isoCode === prev.isoCode);
      return matched ?? parsed.country;
    });
  }, [countries, searchParams]);

  // Step 2 state
  const [otpLength, setOtpLength] = useState(DEFAULT_OTP_LENGTH);
  const [otpDigits, setOtpDigits] = useState<string[]>(
    Array.from({ length: DEFAULT_OTP_LENGTH }, () => ''),
  );
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_RESEND_SECONDS);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [isResendingOtp, setIsResendingOtp] = useState(false);

  // Step 3 state
  const [setupToken, setSetupToken] = useState<string | null>(null);
  const [passwordMinLength, setPasswordMinLength] = useState<number>(8);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError } =
    useSequentialFormError<ForgotField>();

  const resolveErrorText = useCallback(
    (field: ForgotField): string | null => {
      if (activeError?.field !== field) return null;
      if (activeError.directMessage) return activeError.directMessage;
      if (activeError.messageKey) {
        return t(activeError.messageKey, {
          ns: 'common',
          count: otpLength,
          min: passwordMinLength,
        });
      }
      return null;
    },
    [activeError, otpLength, passwordMinLength, t],
  );

  useEffect(() => {
    let active = true;
    void fetchPublicAuthPolicyApi(i18n.language).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const nextOtpLen = Math.max(4, res.data.otpLength || DEFAULT_OTP_LENGTH);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setPasswordMinLength(Math.max(6, res.data.passwordMinLength || 8));
    });
    return () => {
      active = false;
    };
  }, [i18n.language]);

  useEffect(() => {
    if (step !== 2 || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const formattedCountdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  const handleStep1Submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const phoneErr = validatePhoneNumber(
      phoneNumber,
      selectedCountry.dialCode,
      selectedCountry.minLength,
      selectedCountry.maxLength,
    );
    if (phoneErr) {
      showError('phone', phoneErr);
      return;
    }

    clearError();
    setIsSubmitting(true);
    try {
      const normalizedDigits = normalizePhoneDigits(phoneNumber);
      const res = await startForgotPasswordApi(
        selectedCountry.dialCode,
        normalizedDigits,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        const blockRedirect = resolveSecurityBlockRedirect(
          res.code,
          res.message,
        );
        if (blockRedirect) {
          navigate(blockRedirect, { replace: true });
          return;
        }
        showApiError('phone', res.message, res.fallbackKey);
        return;
      }

      const nextOtpLen = Math.max(4, res.data.otpLength || DEFAULT_OTP_LENGTH);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setSecondsLeft(
        Math.max(0, res.data.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS),
      );
      setDevPreviewCode(res.data.devPreviewCode ?? null);
      setStep(2);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (isResendingOtp || isSubmitting) return;
    clearError();
    setIsResendingOtp(true);
    try {
      const res = await resendForgotPasswordOtpApi(
        selectedCountry.dialCode,
        normalizePhoneDigits(phoneNumber),
        i18n.language,
      );
      if (!res.ok || !res.data) {
        showApiError('otp', res.message, res.fallbackKey);
        return;
      }

      const nextOtpLen = Math.max(4, res.data.otpLength || otpLength);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setSecondsLeft(
        Math.max(0, res.data.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS),
      );
      setDevPreviewCode(res.data.devPreviewCode ?? null);
    } finally {
      setIsResendingOtp(false);
    }
  };

  const handleStep2Submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const joined = otpDigits.join('');
    if (joined.length < otpLength) {
      showError('otp', 'validation.otp.incompleteDynamic');
      return;
    }

    clearError();
    setIsSubmitting(true);
    try {
      const res = await verifyForgotPasswordOtpApi(
        selectedCountry.dialCode,
        normalizePhoneDigits(phoneNumber),
        joined,
        i18n.language,
      );
      if (!res.ok || !res.data?.setupToken) {
        if (shouldClearOtpOnError(res.code, res.status)) {
          setOtpDigits(Array.from({ length: otpLength }, () => ''));
        }
        showApiError('otp', res.message, res.fallbackKey);
        return;
      }

      if (res.data.passwordMinLength && res.data.passwordMinLength >= 6) {
        setPasswordMinLength(res.data.passwordMinLength);
      }
      setSetupToken(res.data.setupToken);
      setStep(3);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStep3Submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const passErr = validatePassword(password, passwordMinLength);
    if (passErr) {
      showError('password', passErr);
      return;
    }

    const confirmErr = validateConfirmPassword(password, confirmPassword);
    if (confirmErr) {
      showError('confirmPassword', confirmErr);
      return;
    }

    if (!setupToken) {
      showError('password', 'errors.http.unauthorized');
      return;
    }

    clearError();
    setIsSubmitting(true);
    try {
      const res = await resetForgotPasswordApi(
        setupToken,
        password,
        confirmPassword,
        i18n.language,
      );
      if (!res.ok) {
        showApiError('password', res.message, res.fallbackKey);
        return;
      }

      navigate('/login?reset=success', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const otpErrorText = resolveErrorText('otp');

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <AuthStepProgress
          currentStep={step}
          stepLabels={[
            t('screens.ForgotPasswordScreen.steps.step1'),
            t('screens.ForgotPasswordScreen.steps.step2'),
            t('screens.ForgotPasswordScreen.steps.step3'),
          ]}
        />

        {step === 1 && (
          <form onSubmit={handleStep1Submit} noValidate className="space-y-5">
            <header className="space-y-1.5 text-start">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.step1.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.step1.subtitle')}
              </p>
            </header>

            <div data-field-id="phone">
              <CountryPhoneField
                id="forgot-phone"
                label={t('screens.ForgotPasswordScreen.step1.phoneLabel')}
                selectedCountry={selectedCountry}
                phoneValue={phoneNumber}
                errorText={resolveErrorText('phone')}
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>
                {isSubmitting
                  ? t('screens.ForgotPasswordScreen.step1.submittingButton')
                  : t('screens.ForgotPasswordScreen.step1.submitButton')}
              </span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleStep2Submit} noValidate className="space-y-5">
            <header className="space-y-1 text-center">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.step2.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.step2.subtitle', {
                  count: otpLength,
                })}
              </p>
            </header>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 dark:border-[#1E40AF] dark:bg-[#172554]/50">
              <span
                dir="ltr"
                className="text-[15px] font-bold tracking-wide text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
              >
                {formatPhoneDisplay(selectedCountry.dialCode, phoneNumber)}
              </span>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  clearError();
                  setDevPreviewCode(null);
                  setStep(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-bold text-[#0F4C81] hover:bg-white/70 disabled:opacity-50 dark:text-[#60A5FA] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name="pencil" size="xs" />
                <span>{t('screens.RegisterScreen.step2.editPhoneButton')}</span>
              </button>
            </div>

            {devPreviewCode && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-center text-[12px] font-bold text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]">
                {t('screens.RegisterScreen.step2.devPreviewHint', {
                  code: devPreviewCode,
                })}
              </div>
            )}

            <div data-field-id="otp" className="space-y-2 text-center">
              <OtpBoxesInput
                digits={otpDigits}
                length={otpLength}
                hasError={Boolean(otpErrorText)}
                onChangeDigits={setOtpDigits}
                onInteract={clearError}
              />
              {otpErrorText && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {otpErrorText}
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
                  disabled={isResendingOtp || isSubmitting}
                  onClick={() => void handleResendOtp()}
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
              disabled={isSubmitting}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>
                {isSubmitting
                  ? t('screens.RegisterScreen.step2.submittingButton')
                  : t('screens.ForgotPasswordScreen.step2.submitButton')}
              </span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleStep3Submit} noValidate className="space-y-5">
            <header className="space-y-1 text-center">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.step3.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.step3.subtitle')}
              </p>
            </header>

            <PasswordSetupFields
              password={password}
              confirmPassword={confirmPassword}
              minLength={passwordMinLength}
              passwordErrorText={resolveErrorText('password')}
              confirmErrorText={resolveErrorText('confirmPassword')}
              onChangePassword={setPassword}
              onChangeConfirmPassword={setConfirmPassword}
              onInteract={clearError}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>
                {isSubmitting
                  ? t('screens.ForgotPasswordScreen.step3.submittingButton')
                  : t('screens.ForgotPasswordScreen.step3.submitButton')}
              </span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>
        )}

        <p className="text-center text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          <Link
            to="/login"
            className="font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
          >
            {t('screens.ForgotPasswordScreen.backToLogin')}
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
