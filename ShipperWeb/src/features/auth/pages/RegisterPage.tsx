import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  type ActiveTermsPayload,
  fetchActiveShipperTermsApi,
  fetchPublicAuthPolicyApi,
  resendRegistrationOtpApi,
  setRegistrationPasswordApi,
  startRegistrationApi,
  verifyRegistrationOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  formatPhoneDisplay,
  normalizePhoneDigits,
  validateConfirmPassword,
  validateIdentityName,
  validatePassword,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { AuthStepProgress } from '../components/AuthStepProgress.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';
import { TermsModal } from '../components/TermsModal.tsx';
import { useCountriesCatalog } from '../hooks/useCountriesCatalog.ts';
import { shouldClearOtpOnError } from '../utils/authHelpers.ts';

type RegisterField =
  | 'firstName'
  | 'secondName'
  | 'thirdName'
  | 'lastName'
  | 'phone'
  | 'terms'
  | 'otp'
  | 'password'
  | 'confirmPassword';

const DEFAULT_OTP_LENGTH = 6;
const DEFAULT_RESEND_SECONDS = 60;

function mapStartRegistrationErrorField(code?: string): RegisterField {
  switch (code) {
    case 'Identity.Registration.Start.InvalidNames':
      return 'firstName';
    case 'Identity.Registration.Start.InvalidTerms':
      return 'terms';
    default:
      return 'phone';
  }
}

export function RegisterPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { establishSessionFromAuth } = useShipperSession();
  const countries = useCountriesCatalog(i18n.language);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Terms state
  const [activeTerms, setActiveTerms] = useState<ActiveTermsPayload | null>(null);
  const [termsLoading, setTermsLoading] = useState<boolean>(true);
  const [termsLoadError, setTermsLoadError] = useState<string | null>(null);

  // Step 1 state
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [thirdName, setThirdName] = useState('');
  const [lastName, setLastName] = useState('');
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
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  // Step 2 state
  const [otpLength, setOtpLength] = useState(DEFAULT_OTP_LENGTH);
  const [otpDigits, setOtpDigits] = useState<string[]>(
    Array.from({ length: DEFAULT_OTP_LENGTH }, () => ''),
  );
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_RESEND_SECONDS);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(0);
  const [isResendingOtp, setIsResendingOtp] = useState(false);

  // Step 3 state
  const [setupToken, setSetupToken] = useState<string | null>(null);
  const [passwordMinLength, setPasswordMinLength] = useState<number>(8);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError } =
    useSequentialFormError<RegisterField>();

  const resolveErrorText = useCallback(
    (field: RegisterField): string | null => {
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

  const loadActiveTerms = useCallback(async () => {
    setTermsLoading(true);
    setTermsLoadError(null);
    const res = await fetchActiveShipperTermsApi(i18n.language);
    if (res.ok && res.data) {
      setActiveTerms(res.data);
      setTermsLoadError(null);
      setTermsLoading(false);
      return res.data;
    }

    const errMsg =
      res.message ||
      (res.fallbackKey ? t(res.fallbackKey, { ns: 'common' }) : null);
    setTermsLoadError(errMsg);
    setTermsLoading(false);
    return null;
  }, [i18n.language, t]);

  useEffect(() => {
    let active = true;
    void fetchPublicAuthPolicyApi(i18n.language).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const nextOtpLen = Math.max(4, res.data.otpLength || DEFAULT_OTP_LENGTH);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setPasswordMinLength(Math.max(6, res.data.passwordMinLength || 8));
    });
    void fetchActiveShipperTermsApi(i18n.language).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setActiveTerms(res.data);
        setTermsLoadError(null);
      } else {
        setTermsLoadError(
          res.message ||
            (res.fallbackKey ? t(res.fallbackKey, { ns: 'common' }) : null),
        );
      }
      setTermsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [i18n.language, t]);

  useEffect(() => {
    if (step !== 2 || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  useEffect(() => {
    if (step !== 2 || otpExpiresInSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setDevPreviewCode(null);
      setOtpDigits(Array.from({ length: otpLength }, () => ''));
      setOtpExpiresInSeconds(0);
    }, otpExpiresInSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [step, otpExpiresInSeconds, otpLength]);

  const formattedCountdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  const handleStep1Submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nameChecks: Array<[RegisterField, string]> = [
      ['firstName', firstName],
      ['secondName', secondName],
      ['thirdName', thirdName],
      ['lastName', lastName],
    ];
    for (const [field, value] of nameChecks) {
      const errKey = validateIdentityName(value);
      if (errKey) {
        showError(field, errKey);
        return;
      }
    }

    const phoneErrKey = validatePhoneNumber(
      phoneNumber,
      selectedCountry.dialCode,
      selectedCountry.minLength,
      selectedCountry.maxLength,
    );
    if (phoneErrKey) {
      showError('phone', phoneErrKey);
      return;
    }

    if (!termsAccepted) {
      showError('terms', 'validation.terms.required');
      return;
    }

    clearError();
    setIsSubmitting(true);

    try {
      let terms = activeTerms;
      if (!terms) {
        terms = await loadActiveTerms();
      }
      if (!terms) {
        showApiError(
          'terms',
          termsLoadError ?? undefined,
          'errors.unknown',
        );
        return;
      }

      const normalizedDigits = normalizePhoneDigits(phoneNumber);
      const res = await startRegistrationApi(
        {
          firstName: firstName.trim(),
          secondName: secondName.trim(),
          thirdName: thirdName.trim(),
          lastName: lastName.trim(),
          countryCode: selectedCountry.dialCode,
          phoneNumber: normalizedDigits,
          termsVersionId: terms.id,
          preferredLanguage: i18n.language.toLowerCase().startsWith('en')
            ? 'en'
            : 'ar',
        },
        i18n.language,
      );

      if (!res.ok || !res.data) {
        showApiError(
          mapStartRegistrationErrorField(res.code),
          res.message,
          res.fallbackKey,
        );
        return;
      }

      const nextOtpLen = Math.max(4, res.data.otpLength || DEFAULT_OTP_LENGTH);
      setOtpLength(nextOtpLen);
      setOtpDigits(Array.from({ length: nextOtpLen }, () => ''));
      setSecondsLeft(
        Math.max(0, res.data.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS),
      );
      const previewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setDevPreviewCode(previewCode);
      setOtpExpiresInSeconds(Math.max(0, res.data.otpExpiresInSeconds ?? 0));
      setOtpDigits(previewCode ? previewCode.split('').slice(0, nextOtpLen) : Array.from({ length: nextOtpLen }, () => ''));
      setSetupToken(null);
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
      const res = await resendRegistrationOtpApi(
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
      const previewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setOtpDigits(previewCode ? previewCode.split('').slice(0, nextOtpLen) : Array.from({ length: nextOtpLen }, () => ''));
      setSecondsLeft(
        Math.max(0, res.data.resendCooldownSeconds ?? DEFAULT_RESEND_SECONDS),
      );
      setDevPreviewCode(previewCode);
      setOtpExpiresInSeconds(Math.max(0, res.data.otpExpiresInSeconds ?? 0));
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
      const res = await verifyRegistrationOtpApi(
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

      setDevPreviewCode(null);
      setOtpExpiresInSeconds(0);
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
      const res = await setRegistrationPasswordApi(
        setupToken,
        password,
        confirmPassword,
        i18n.language,
      );

      if (!res.ok || !res.data) {
        showApiError('password', res.message, res.fallbackKey);
        return;
      }

      establishSessionFromAuth(res.data);
      navigate('/dashboard', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderNameField = (
    field: 'firstName' | 'secondName' | 'thirdName' | 'lastName',
    value: string,
    onChange: (val: string) => void,
  ) => {
    const labelKey = `screens.RegisterScreen.step1.${field}Label`;
    const placeholderKey = `screens.RegisterScreen.step1.${field}Placeholder`;
    const errorText = resolveErrorText(field);

    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`reg-${field}`}
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t(labelKey)}
        </label>
        <input
          id={`reg-${field}`}
          type="text"
          value={value}
          onFocus={clearError}
          onChange={(e) => {
            clearError();
            onChange(e.target.value);
          }}
          placeholder={t(placeholderKey)}
          className={[
            'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]',
            errorText
              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
              : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
          ].join(' ')}
        />
        {errorText && (
          <p
            role="alert"
            className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
          >
            {errorText}
          </p>
        )}
      </div>
    );
  };

  const termsErrorText = resolveErrorText('terms');
  const otpErrorText = resolveErrorText('otp');

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <AuthStepProgress currentStep={step} />

        {step === 1 && (
          <form onSubmit={handleStep1Submit} noValidate className="space-y-4">
            <header className="space-y-1 text-start">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.RegisterScreen.step1.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.RegisterScreen.step1.subtitle')}
              </p>
            </header>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {renderNameField('firstName', firstName, setFirstName)}
              {renderNameField('secondName', secondName, setSecondName)}
              {renderNameField('thirdName', thirdName, setThirdName)}
              {renderNameField('lastName', lastName, setLastName)}
            </div>

            <div data-field-id="phone">
              <CountryPhoneField
                id="reg-phone"
                label={t('screens.RegisterScreen.step1.phoneLabel')}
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

            <div data-field-id="terms" className="space-y-1 text-start">
              <div className="flex items-start gap-2.5">
                <input
                  id="reg-terms"
                  type="checkbox"
                  checked={termsAccepted}
                  onFocus={clearError}
                  onChange={(e) => {
                    clearError();
                    setTermsAccepted(e.target.checked);
                  }}
                  className="mt-1 h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#0F4C81] dark:border-[#334155] dark:accent-[#3B82F6]"
                />
                <label
                  htmlFor="reg-terms"
                  className="cursor-pointer text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]"
                >
                  {t('screens.RegisterScreen.step1.termsPrefix')}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeTerms && !termsLoading) {
                        void loadActiveTerms();
                      }
                      setTermsModalOpen(true);
                    }}
                    className="cursor-pointer font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
                  >
                    {t('screens.RegisterScreen.step1.termsLink')}
                  </button>
                </label>
              </div>
              {termsErrorText && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {termsErrorText}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>
                {isSubmitting
                  ? t('screens.RegisterScreen.step1.submittingButton')
                  : t('screens.RegisterScreen.step1.submitButton')}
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
                {t('screens.RegisterScreen.step2.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.RegisterScreen.step2.subtitle', {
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
                  setOtpExpiresInSeconds(0);
                  setOtpDigits(Array.from({ length: otpLength }, () => ''));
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
                {t('screens.LoginScreen.devPreviewAutoFilled')}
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
                  : t('screens.RegisterScreen.step2.submitButton')}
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
                {t('screens.RegisterScreen.step3.title')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.RegisterScreen.step3.subtitle')}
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
                  ? t('screens.RegisterScreen.step3.submittingButton')
                  : t('screens.RegisterScreen.step3.submitButton')}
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
          {t(`screens.RegisterScreen.step${step}.haveAccountPrefix`)}{' '}
          <Link
            to="/login"
            className="font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
          >
            {t(`screens.RegisterScreen.step${step}.loginLink`)}
          </Link>
        </p>
      </div>

      <TermsModal
        open={termsModalOpen}
        terms={activeTerms}
        loading={termsLoading}
        errorText={termsLoadError}
        onRetry={() => void loadActiveTerms()}
        onClose={() => setTermsModalOpen(false)}
        onAccept={() => {
          clearError();
          setTermsAccepted(true);
        }}
      />
    </AuthSplitShell>
  );
}
