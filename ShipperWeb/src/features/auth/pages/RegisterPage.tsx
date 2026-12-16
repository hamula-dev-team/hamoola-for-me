import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  formatPhoneDisplay,
  SUPPORTED_COUNTRIES,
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

const RESEND_SECONDS = 45;

export function RegisterPage() {
  const { t } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { completeRegistration } = useShipperSession();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 state
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [thirdName, setThirdName] = useState('');
  const [lastName, setLastName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    SUPPORTED_COUNTRIES[0],
  );
  const [phoneNumber, setPhoneNumber] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  // Step 2 state
  const [otpDigits, setOtpDigits] = useState<string[]>([
    '',
    '',
    '',
    '',
    '',
    '',
  ]);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  // Step 3 state
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { activeError, showError, clearError } =
    useSequentialFormError<RegisterField>();

  useEffect(() => {
    if (step !== 2 || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const formattedCountdown = `00:${String(secondsLeft).padStart(2, '0')}`;

  const handleStep1Submit = (event: FormEvent) => {
    event.preventDefault();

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
    setSecondsLeft(RESEND_SECONDS);
    setStep(2);
  };

  const handleStep2Submit = (event: FormEvent) => {
    event.preventDefault();
    const joined = otpDigits.join('');
    if (joined.length < 6) {
      showError('otp', 'validation.otp.incomplete');
      return;
    }

    clearError();
    setStep(3);
  };

  const handleStep3Submit = (event: FormEvent) => {
    event.preventDefault();

    const passErr = validatePassword(password);
    if (passErr) {
      showError('password', passErr);
      return;
    }

    const confirmErr = validateConfirmPassword(password, confirmPassword);
    if (confirmErr) {
      showError('confirmPassword', confirmErr);
      return;
    }

    clearError();
    completeRegistration({
      firstName,
      secondName,
      thirdName,
      lastName,
      countryCode: selectedCountry.dialCode,
      phoneNumber,
      password,
    });
    navigate('/dashboard', { replace: true });
  };

  const renderNameField = (
    field: 'firstName' | 'secondName' | 'thirdName' | 'lastName',
    value: string,
    onChange: (val: string) => void,
  ) => {
    const labelKey = `screens.RegisterScreen.step1.${field}Label`;
    const placeholderKey = `screens.RegisterScreen.step1.${field}Placeholder`;
    const isError = activeError?.field === field;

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
            isError
              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
              : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
          ].join(' ')}
        />
        {isError && (
          <p
            role="alert"
            className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
          >
            {t(activeError.messageKey, { ns: 'common' })}
          </p>
        )}
      </div>
    );
  };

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
                errorText={
                  activeError?.field === 'phone'
                    ? t(activeError.messageKey, { ns: 'common' })
                    : null
                }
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
                    onClick={() => setTermsModalOpen(true)}
                    className="cursor-pointer font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
                  >
                    {t('screens.RegisterScreen.step1.termsLink')}
                  </button>
                </label>
              </div>
              {activeError?.field === 'terms' && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {t(activeError.messageKey, { ns: 'common' })}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>{t('screens.RegisterScreen.step1.submitButton')}</span>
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
                {t('screens.RegisterScreen.step2.subtitle')}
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
                onClick={() => {
                  clearError();
                  setStep(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-bold text-[#0F4C81] hover:bg-white/70 dark:text-[#60A5FA] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name="pencil" size="xs" />
                <span>{t('screens.RegisterScreen.step2.editPhoneButton')}</span>
              </button>
            </div>

            <div data-field-id="otp" className="space-y-2 text-center">
              <OtpBoxesInput
                digits={otpDigits}
                hasError={activeError?.field === 'otp'}
                onChangeDigits={setOtpDigits}
                onInteract={clearError}
              />
              {activeError?.field === 'otp' && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {t(activeError.messageKey, { ns: 'common' })}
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
                  onClick={() => {
                    clearError();
                    setOtpDigits(['', '', '', '', '', '']);
                    setSecondsLeft(RESEND_SECONDS);
                  }}
                  className="cursor-pointer font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
                >
                  {t('screens.RegisterScreen.step2.resendAction')}
                </button>
              )}
            </div>

            <button
              type="submit"
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>{t('screens.RegisterScreen.step2.submitButton')}</span>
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
              passwordErrorText={
                activeError?.field === 'password'
                  ? t(activeError.messageKey, { ns: 'common' })
                  : null
              }
              confirmErrorText={
                activeError?.field === 'confirmPassword'
                  ? t(activeError.messageKey, { ns: 'common' })
                  : null
              }
              onChangePassword={setPassword}
              onChangeConfirmPassword={setConfirmPassword}
              onInteract={clearError}
            />

            <button
              type="submit"
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>{t('screens.RegisterScreen.step3.submitButton')}</span>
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
        onClose={() => setTermsModalOpen(false)}
        onAccept={() => {
          clearError();
          setTermsAccepted(true);
        }}
      />
    </AuthSplitShell>
  );
}
