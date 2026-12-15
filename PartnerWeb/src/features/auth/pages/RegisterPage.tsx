import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  type CountryOption,
  SUPPORTED_COUNTRIES,
  validateIdentityName,
  validatePhoneNumber,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { AuthStepProgress } from '../components/AuthStepProgress.tsx';
import { CountryPhoneField } from '../components/CountryPhoneField.tsx';
import { PartnerTermsModal } from '../components/PartnerTermsModal.tsx';

type RegisterField =
  | 'firstName'
  | 'secondName'
  | 'thirdName'
  | 'lastName'
  | 'phone'
  | 'terms';

export function RegisterPage() {
  const { t } = useTranslation(['partnerAuth', 'common']);
  const navigate = useNavigate();
  const { registrationDraft, updateRegistrationDraft } = usePartnerSession();

  const [firstName, setFirstName] = useState(registrationDraft.firstName);
  const [secondName, setSecondName] = useState(registrationDraft.secondName);
  const [thirdName, setThirdName] = useState(registrationDraft.thirdName);
  const [lastName, setLastName] = useState(registrationDraft.lastName);
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    () =>
      SUPPORTED_COUNTRIES.find(
        (c) => c.dialCode === registrationDraft.countryCode,
      ) ?? SUPPORTED_COUNTRIES[0],
  );
  const [phoneNumber, setPhoneNumber] = useState(registrationDraft.phoneNumber);
  const [termsAccepted, setTermsAccepted] = useState(
    registrationDraft.termsAccepted,
  );
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const { activeError, showError, clearError } =
    useSequentialFormError<RegisterField>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const nameChecks: Array<[RegisterField, string]> = [
      ['firstName', firstName],
      ['secondName', secondName],
      ['thirdName', thirdName],
      ['lastName', lastName],
    ];
    for (const [field, val] of nameChecks) {
      const errKey = validateIdentityName(val);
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
    updateRegistrationDraft({
      firstName: firstName.trim(),
      secondName: secondName.trim(),
      thirdName: thirdName.trim(),
      lastName: lastName.trim(),
      countryCode: selectedCountry.dialCode,
      phoneNumber,
      termsAccepted: true,
      otpVerified: false,
    });
    navigate('/otp');
  };

  const renderNameField = (
    field: 'firstName' | 'secondName' | 'thirdName' | 'lastName',
    value: string,
    onChange: (val: string) => void,
  ) => {
    const labelKey = `screens.RegisterScreen.${field}Label`;
    const placeholderKey = `screens.RegisterScreen.${field}Placeholder`;
    const isErr = activeError?.field === field;

    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`prt-reg-${field}`}
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t(labelKey)}
        </label>
        <input
          id={`prt-reg-${field}`}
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
            isErr
              ? 'border-[#EF4444] ring-2 ring-[#EF4444]/15'
              : 'border-[#CBD5E1] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20 dark:border-[#293548] dark:focus:border-[#0F766E]',
          ].join(' ')}
        />
        {isErr && (
          <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
            {t(activeError.messageKey, { ns: 'common' })}
          </p>
        )}
      </div>
    );
  };

  return (
    <AuthSplitShell>
      <div className="space-y-5">
        <AuthStepProgress currentStep={1} />

        <header className="text-center">
          <h1 className="text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] sm:text-[24px]">
            {t('screens.RegisterScreen.title')}
          </h1>
        </header>

        {/* Mandatory Representative Identity Alert Banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EA580C] bg-[#FEF3C7] px-4 py-3 text-start text-[12px] font-semibold leading-relaxed text-[#9A3412] dark:border-[#EA580C]/70 dark:bg-[#EA580C]/15 dark:text-[#FDBA74]">
          <AppIcon
            name="alertTriangle"
            size="sm"
            className="mt-0.5 shrink-0 text-[#EA580C] dark:text-[#FB923C]"
          />
          <span>{t('screens.RegisterScreen.representativeAlert')}</span>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {renderNameField('firstName', firstName, setFirstName)}
            {renderNameField('secondName', secondName, setSecondName)}
            {renderNameField('thirdName', thirdName, setThirdName)}
            {renderNameField('lastName', lastName, setLastName)}
          </div>

          <div data-field-id="phone">
            <CountryPhoneField
              id="prt-reg-phone"
              label={t('screens.RegisterScreen.phoneLabel')}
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
                id="prt-reg-terms"
                type="checkbox"
                checked={termsAccepted}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setTermsAccepted(e.target.checked);
                }}
                className="mt-1 h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#0F766E] dark:border-[#293548]"
              />
              <label
                htmlFor="prt-reg-terms"
                className="cursor-pointer text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t('screens.RegisterScreen.termsPrefix')}{' '}
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="cursor-pointer font-bold text-[#0F766E] underline dark:text-[#2DD4BF]"
                >
                  {t('screens.RegisterScreen.termsLink')}
                </button>
              </label>
            </div>
            {activeError?.field === 'terms' && (
              <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
                {t(activeError.messageKey, { ns: 'common' })}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D655E]"
          >
            <span>{t('screens.RegisterScreen.submitButton')}</span>
            <AppIcon
              name="arrowForward"
              size="sm"
              className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
            />
          </button>
        </form>

        <p className="text-center text-[13.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
          {t('screens.RegisterScreen.haveAccountPrefix')}{' '}
          <Link
            to="/login"
            className="font-semibold text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
          >
            {t('screens.RegisterScreen.loginLink')}
          </Link>
        </p>
      </div>

      <PartnerTermsModal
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
