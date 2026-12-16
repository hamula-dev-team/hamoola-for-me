import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  SUPPORTED_COUNTRIES,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';

type LoginField = 'phone' | 'password';

export function LoginPage() {
  const { t } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginWithPhone } = useShipperSession();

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
        showApiError('password', result.errorMessage, result.errorKey);
        return;
      }

      navigate('/dashboard', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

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
              <AppIcon
                name="lock"
                size="sm"
                className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setPassword(e.target.value);
                }}
                placeholder={t('screens.LoginScreen.passwordPlaceholder')}
                className="h-12 w-full bg-transparent px-2.5 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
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
                to="/forgot-password"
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
