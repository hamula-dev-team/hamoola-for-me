import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  type ActiveTermsPayload,
  type CountryCatalogItem,
  fetchActivePartnerTermsApi,
  fetchCountriesCatalogApi,
  fetchNationalitiesCatalogApi,
  fetchPublicAuthPolicyApi,
  type NationalityCatalogItem,
  resendPartnerOtpApi,
  setPartnerPasswordApi,
  startPartnerRegistrationApi,
  verifyPartnerRegistrationOtpApi,
} from '../../../shared/api/identityAuthApi.ts';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { AuthStepProgress } from '../components/AuthStepProgress.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { OtpBoxesInput } from '../components/OtpBoxesInput.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';
import { TermsModal } from '../components/TermsModal.tsx';

type RegField =
  | 'firstName'
  | 'secondName'
  | 'thirdName'
  | 'lastName'
  | 'nationality'
  | 'phone'
  | 'terms'
  | 'otp'
  | 'password'
  | 'confirmPassword';

export function RegisterPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { applySession } = usePartnerSession();
  const { showToast } = useToast();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [thirdName, setThirdName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalityCode, setNationalityCode] = useState('YE');
  const [countryCode, setCountryCode] = useState('+967');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const [nationalities, setNationalities] = useState<NationalityCatalogItem[]>([]);
  const [countries, setCountries] = useState<CountryCatalogItem[]>([]);
  const [terms, setTerms] = useState<ActiveTermsPayload | null>(null);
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
    useSequentialFormError<RegField>();

  useEffect(() => {
    void fetchPublicAuthPolicyApi(locale).then((res) => {
      if (res.ok && res.data) {
        setOtpLength(res.data.otpLength);
        setPasswordMinLength(res.data.passwordMinLength);
      }
    });
    void fetchActivePartnerTermsApi(locale).then((res) => {
      if (res.ok && res.data) {
        setTerms(res.data);
      }
    });
    void fetchNationalitiesCatalogApi(locale).then((res) => {
      if (res.ok && res.data) {
        setNationalities(res.data);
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

  const handleDetailsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      showError('firstName', 'validation.name.firstRequired');
      return;
    }
    if (!secondName.trim()) {
      showError('secondName', 'validation.name.secondRequired');
      return;
    }
    if (!thirdName.trim()) {
      showError('thirdName', 'validation.name.thirdRequired');
      return;
    }
    if (!lastName.trim()) {
      showError('lastName', 'validation.name.lastRequired');
      return;
    }
    if (!nationalityCode.trim()) {
      showError('nationality', 'validation.nationality.required');
      return;
    }
    if (!phoneNumber.trim()) {
      showError('phone', 'validation.phone.required');
      return;
    }
    if (!termsAccepted) {
      showError('terms', 'validation.terms.required');
      return;
    }
    if (!terms?.id) {
      showToast(t('common:errors.unknown'), 'error');
      return;
    }

    setSubmitting(true);
    const res = await startPartnerRegistrationApi(
      {
        firstName: firstName.trim(),
        secondName: secondName.trim(),
        thirdName: thirdName.trim(),
        lastName: lastName.trim(),
        nationalityCode,
        countryCode,
        phoneNumber: phoneNumber.trim(),
        termsVersionId: terms.id,
        preferredLanguage: locale,
      },
      locale,
    );
    setSubmitting(false);

    if (res.ok && res.data) {
      clearError();
      setOtpLength(res.data.otpLength);
      setDevPreviewCode(res.data.devPreviewCode);
      setCooldown(res.data.resendCooldownSeconds);
      setStep(1);
      return;
    }

    showToast(
      res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
      'error',
    );
  };

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (otpCode.length < otpLength) {
      showError('otp', 'validation.otp.required');
      return;
    }

    setSubmitting(true);
    const res = await verifyPartnerRegistrationOtpApi(
      countryCode,
      phoneNumber.trim(),
      otpCode,
      locale,
    );
    setSubmitting(false);

    if (res.ok && res.data) {
      clearError();
      setSetupToken(res.data.setupToken);
      if (res.data.passwordMinLength) {
        setPasswordMinLength(res.data.passwordMinLength);
      }
      setStep(2);
      return;
    }

    showApiError('otp', res.message, res.fallbackKey);
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    const res = await resendPartnerOtpApi(
      countryCode,
      phoneNumber.trim(),
      'REGISTRATION',
      locale,
    );
    if (res.ok && res.data) {
      setCooldown(res.data.resendCooldownSeconds);
      setDevPreviewCode(res.data.devPreviewCode);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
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
    const res = await setPartnerPasswordApi(setupToken, password, confirmPassword, locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      applySession(res.data);
      navigate('/dashboard', { replace: true });
      return;
    }

    showApiError('password', res.message, res.fallbackKey);
  };

  const renderNameInput = (
    field: 'firstName' | 'secondName' | 'thirdName' | 'lastName',
    label: string,
    value: string,
    onChange: (val: string) => void,
  ) => (
    <div>
      <label className="mb-1 block text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onFocus={() => dismissFieldError(field)}
        onChange={(e) => {
          dismissFieldError(field);
          onChange(e.target.value);
        }}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-[13px] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
          activeError?.field === field ? 'border-rose-500' : 'border-[#CBD5E1] dark:border-[#334155]'
        }`}
      />
      {activeError?.field === field && (
        <p className="mt-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
          {activeError.message}
        </p>
      )}
    </div>
  );

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8 dark:border-[#293548] dark:bg-[#131C31]">
        <AuthStepProgress
          currentStep={step}
          steps={[
            t('auth:screens.RegisterScreen.step1'),
            t('auth:screens.RegisterScreen.step2'),
            t('auth:screens.RegisterScreen.step3'),
          ]}
        />

        {step === 0 && (
          <>
            <h2 className="text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.RegisterScreen.title')}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.RegisterScreen.subtitle')}
            </p>

            <form onSubmit={(e) => void handleDetailsSubmit(e)} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {renderNameInput(
                  'firstName',
                  t('auth:screens.RegisterScreen.firstNameLabel'),
                  firstName,
                  setFirstName,
                )}
                {renderNameInput(
                  'secondName',
                  t('auth:screens.RegisterScreen.secondNameLabel'),
                  secondName,
                  setSecondName,
                )}
                {renderNameInput(
                  'thirdName',
                  t('auth:screens.RegisterScreen.thirdNameLabel'),
                  thirdName,
                  setThirdName,
                )}
                {renderNameInput(
                  'lastName',
                  t('auth:screens.RegisterScreen.lastNameLabel'),
                  lastName,
                  setLastName,
                )}
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('auth:screens.RegisterScreen.nationalityLabel')}
                </label>
                <select
                  value={nationalityCode}
                  onFocus={() => dismissFieldError('nationality')}
                  onChange={(e) => {
                    dismissFieldError('nationality');
                    setNationalityCode(e.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120] dark:text-[#F1F5F9]"
                >
                  {nationalities.length === 0 ? (
                    <option value="YE">YE</option>
                  ) : (
                    nationalities.map((item) => (
                      <option key={item.code} value={item.code}>
                        {locale === 'en' ? item.nameEn : item.nameAr}
                      </option>
                    ))
                  )}
                </select>
                {activeError?.field === 'nationality' && (
                  <p className="mt-1 text-[12px] font-bold text-rose-600 dark:text-rose-400">
                    {activeError.message}
                  </p>
                )}
              </div>

              <CountryPhoneField
                label={t('auth:screens.RegisterScreen.phoneLabel')}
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

              <div>
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#475569] dark:text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      dismissFieldError('terms');
                      setTermsAccepted(e.target.checked);
                    }}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0F4C81]"
                  />
                  <span>
                    {t('auth:screens.RegisterScreen.termsPrefix')}{' '}
                    <button
                      type="button"
                      onClick={() => setTermsOpen(true)}
                      className="font-bold text-[#0F4C81] underline dark:text-[#38BDF8]"
                    >
                      {t('auth:screens.RegisterScreen.termsLink')}
                    </button>
                  </span>
                </label>
                {activeError?.field === 'terms' && (
                  <p className="mt-1 text-[12px] font-bold text-rose-600 dark:text-rose-400">
                    {activeError.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-xl bg-[#0F4C81] text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
              >
                {t('auth:screens.RegisterScreen.submitBtn')}
              </button>
            </form>

            <p className="mt-5 text-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.RegisterScreen.haveAccountPrompt')}{' '}
              <Link
                to="/login"
                className="font-bold text-[#0F4C81] hover:underline dark:text-[#38BDF8]"
              >
                {t('auth:screens.RegisterScreen.loginLink')}
              </Link>
            </p>
          </>
        )}

        {step === 1 && (
          <form onSubmit={(e) => void handleOtpSubmit(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.RegisterScreen.otpTitle')}
            </h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.RegisterScreen.otpSubtitle', {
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
              {t('auth:screens.RegisterScreen.otpSubmitBtn')}
            </button>

            <button
              type="button"
              disabled={cooldown > 0}
              onClick={() => void handleResend()}
              className="text-[13px] font-bold text-[#0F4C81] disabled:text-[#94A3B8] dark:text-[#38BDF8]"
            >
              {cooldown > 0
                ? t('auth:screens.LoginScreen.resendCountdown', { seconds: cooldown })
                : t('auth:screens.LoginScreen.resendOtpBtn')}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.RegisterScreen.passwordTitle')}
            </h2>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.RegisterScreen.passwordSubtitle')}
            </p>

            <PasswordSetupFields
              passwordLabel={t('auth:screens.RegisterScreen.passwordLabel')}
              confirmLabel={t('auth:screens.RegisterScreen.confirmPasswordLabel')}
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
              {t('auth:screens.RegisterScreen.createAccountBtn')}
            </button>
          </form>
        )}
      </div>

      <TermsModal
        open={termsOpen}
        title={
          locale === 'en'
            ? terms?.titleEn || t('auth:screens.RegisterScreen.termsModalTitle')
            : terms?.titleAr || t('auth:screens.RegisterScreen.termsModalTitle')
        }
        content={locale === 'en' ? terms?.contentEn ?? '' : terms?.contentAr ?? ''}
        acceptLabel={t('auth:screens.RegisterScreen.termsAcceptBtn')}
        closeLabel={t('common:actions.close')}
        onAccept={() => setTermsAccepted(true)}
        onClose={() => setTermsOpen(false)}
      />
    </AuthSplitShell>
  );
}
