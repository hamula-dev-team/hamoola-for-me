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
  validatePassword,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';

type ForgotField = 'phone' | 'otp' | 'password' | 'confirmPassword';

const RESEND_SECONDS = 45;

export function ForgotPasswordPage() {
  const { t } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { resetPasswordByPhone } = useShipperSession();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    SUPPORTED_COUNTRIES[0],
  );
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>([
    '',
    '',
    '',
    '',
    '',
    '',
  ]);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { activeError, showError, clearError } =
    useSequentialFormError<ForgotField>();

  useEffect(() => {
    if (step !== 2 || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const formattedCountdown = `00:${String(secondsLeft).padStart(2, '0')}`;

  const handlePhoneSubmit = (event: FormEvent) => {
    event.preventDefault();
    const phoneErrKey = validatePhoneNumber(
      phoneNumber,
      selectedCountry.dialCode,
    );
    if (phoneErrKey) {
      showError('phone', phoneErrKey);
      return;
    }
    clearError();
    setSecondsLeft(RESEND_SECONDS);
    setStep(2);
  };

  const handleOtpSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (otpDigits.join('').length < 6) {
      showError('otp', 'validation.otp.incomplete');
      return;
    }
    clearError();
    setStep(3);
  };

  const handleResetSubmit = (event: FormEvent) => {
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

    const res = resetPasswordByPhone(
      selectedCountry.dialCode,
      phoneNumber,
      password,
    );
    if (!res.ok && res.errorKey) {
      showError('password', res.errorKey);
      return;
    }

    navigate('/login?reset=success', { replace: true });
  };

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        {step === 1 && (
          <form onSubmit={handlePhoneSubmit} noValidate className="space-y-5">
            <header className="space-y-1.5 text-start">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.phoneStepTitle')}
              </h1>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.phoneStepSubtitle')}
              </p>
            </header>

            <div data-field-id="phone">
              <CountryPhoneField
                id="forgot-phone"
                label={t('screens.ForgotPasswordScreen.phoneLabel')}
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

            <button
              type="submit"
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              <span>{t('screens.ForgotPasswordScreen.sendCodeButton')}</span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleOtpSubmit} noValidate className="space-y-5">
            <header className="space-y-1.5 text-center">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.otpTitle')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.otpSubtitle')}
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
          <form onSubmit={handleResetSubmit} noValidate className="space-y-5">
            <header className="space-y-1.5 text-center">
              <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.ForgotPasswordScreen.resetPasswordTitle')}
              </h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.ForgotPasswordScreen.resetPasswordSubtitle')}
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
              <span>
                {t('screens.ForgotPasswordScreen.saveNewPasswordButton')}
              </span>
              <AppIcon
                name="arrowForward"
                size="sm"
                className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
              />
            </button>
          </form>
        )}

        <p className="text-center text-[13px] font-semibold">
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
