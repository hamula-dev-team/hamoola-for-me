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
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(0);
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

  useEffect(() => {
    if (step !== 1 || otpExpiresInSeconds <= 0) return;
    const id = window.setTimeout(() => {
      setDevPreviewCode(null);
      setOtpCode('');
      setOtpExpiresInSeconds(0);
    }, otpExpiresInSeconds * 1000);
    return () => window.clearTimeout(id);
  }, [step, otpExpiresInSeconds]);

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
    const digitsOnly = phoneNumber.trim().replace(/\D/g, '');
    const selectedCountry = countries.find((c) => c.dialCode === countryCode);
    if (
      selectedCountry &&
      (digitsOnly.length < selectedCountry.phoneMinLength ||
        digitsOnly.length > selectedCountry.phoneMaxLength)
    ) {
      showApiError(
        'phone',
        t('common:validation.phone.lengthRange', {
          min: selectedCountry.phoneMinLength,
          max: selectedCountry.phoneMaxLength,
        }),
      );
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
      const previewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setOtpCode(previewCode?.slice(0, res.data.otpLength) ?? '');
      setOtpLength(res.data.otpLength);
      setDevPreviewCode(previewCode);
      setOtpExpiresInSeconds(Math.max(0, res.data.otpExpiresInSeconds ?? 0));
      setCooldown(res.data.resendCooldownSeconds);
      setStep(1);
      return;
    }

    showApiError('phone', res.message, res.fallbackKey);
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
      setOtpCode('');
      setDevPreviewCode(null);
      setOtpExpiresInSeconds(0);
      setSetupToken(res.data.setupToken);
      if (res.data.passwordMinLength) {
        setPasswordMinLength(res.data.passwordMinLength);
      }
      setStep(2);
      return;
    }

    if (res.status === 429) {
      setOtpCode('');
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
      clearError();
      const previewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setOtpCode(previewCode?.slice(0, res.data.otpLength) ?? '');
      setCooldown(res.data.resendCooldownSeconds);
      setDevPreviewCode(previewCode);
      setOtpExpiresInSeconds(Math.max(0, res.data.otpExpiresInSeconds ?? 0));
      return;
    }
    showApiError('otp', res.message, res.fallbackKey);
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
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      showError('password', 'validation.password.strength');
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
      <label className="mb-1 block text-[12px] font-bold text-ink">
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
        className={`h-10 w-full rounded-xl border bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary ${
          activeError?.field === field ? 'border-danger' : 'border-line'
        }`}
      />
      {activeError?.field === field && (
        <p className="mt-1 text-[11px] font-bold text-danger-strong">
          {activeError.message}
        </p>
      )}
    </div>
  );

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-sm sm:p-8">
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
            <h2 className="text-[20px] font-extrabold text-ink">
              {t('auth:screens.RegisterScreen.title')}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">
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
                <label className="mb-1 block text-[13px] font-bold text-ink">
                  {t('auth:screens.RegisterScreen.nationalityLabel')}
                </label>
                <select
                  value={nationalityCode}
                  onFocus={() => dismissFieldError('nationality')}
                  onChange={(e) => {
                    dismissFieldError('nationality');
                    setNationalityCode(e.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-ink outline-none focus:border-primary"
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
                  <p className="mt-1 text-[12px] font-bold text-danger-strong">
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
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      dismissFieldError('terms');
                      setTermsAccepted(e.target.checked);
                    }}
                    className="h-4 w-4 rounded border-line accent-primary"
                  />
                  <span>
                    {t('auth:screens.RegisterScreen.termsPrefix')}{' '}
                    <button
                      type="button"
                      onClick={() => setTermsOpen(true)}
                      className="font-bold text-primary-text underline"
                    >
                      {t('auth:screens.RegisterScreen.termsLink')}
                    </button>
                  </span>
                </label>
                {activeError?.field === 'terms' && (
                  <p className="mt-1 text-[12px] font-bold text-danger-strong">
                    {activeError.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                {t('auth:screens.RegisterScreen.submitBtn')}
              </button>
            </form>

            <p className="mt-5 text-center text-[13px] text-ink-muted">
              {t('auth:screens.RegisterScreen.haveAccountPrompt')}{' '}
              <Link
                to="/login"
                className="font-bold text-primary-text hover:underline"
              >
                {t('auth:screens.RegisterScreen.loginLink')}
              </Link>
            </p>
          </>
        )}

        {step === 1 && (
          <form onSubmit={(e) => void handleOtpSubmit(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-ink">
              {t('auth:screens.RegisterScreen.otpTitle')}
            </h2>
            <p className="text-[13px] text-ink-muted">
              {t('auth:screens.RegisterScreen.otpSubtitle', {
                count: otpLength,
                phone: `${countryCode} ${phoneNumber}`,
              })}
            </p>

            {devPreviewCode && (
              <div className="rounded-xl border border-info-border bg-info-soft px-3 py-2 text-[12px] font-bold text-info-strong">
                {t('auth:screens.LoginScreen.devPreviewAutoFilled')}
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
              {t('auth:screens.RegisterScreen.otpSubmitBtn')}
            </button>

            <div className="flex items-center justify-between text-[13px]">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={() => void handleResend()}
                className="font-bold text-primary-text disabled:text-ink-faint"
              >
                {cooldown > 0
                  ? t('auth:screens.RegisterScreen.resendCountdown', { seconds: cooldown })
                  : t('auth:screens.RegisterScreen.resendOtpBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setOtpCode('');
                  setDevPreviewCode(null);
                  setOtpExpiresInSeconds(0);
                  setStep(0);
                }}
                className="font-bold text-ink-muted hover:text-ink"
              >
                {t('auth:screens.RegisterScreen.backToDetailsBtn')}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-4">
            <h2 className="text-[20px] font-extrabold text-ink">
              {t('auth:screens.RegisterScreen.passwordTitle')}
            </h2>
            <p className="text-[13px] text-ink-muted">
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
              className="h-11 w-full rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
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
