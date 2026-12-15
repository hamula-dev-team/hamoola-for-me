import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type UploadedDocMeta,
  usePartnerSession,
} from '../../../shared/session/partnerSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  ARAB_NATIONALITY_CODES,
  todayIsoDate,
  validateIdentityName,
  validateIdNumber,
} from '../../../shared/validation/validators.ts';
import { DocumentDropzone } from '../components/DocumentDropzone.tsx';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

type WizardField =
  | 'firstName'
  | 'secondName'
  | 'thirdName'
  | 'lastName'
  | 'nationalityCode'
  | 'idNumber'
  | 'idIssuingAuthority'
  | 'idIssueDate'
  | 'idExpiryDate'
  | 'placeOfBirth'
  | 'dateOfBirth'
  | 'ID_FRONT'
  | 'ID_BACK'
  | 'SELFIE_WITH_ID'
  | 'enterpriseName'
  | 'commercialRegistrationNumber'
  | 'crExpiryDate'
  | 'transportLicenseNumber'
  | 'transportLicenseExpiryDate'
  | 'CR_PDF'
  | 'TAX_CARD'
  | 'TRANSPORT_LICENSE';

export function VerificationWizardPage() {
  const { t } = useTranslation(['portal', 'common']);
  const navigate = useNavigate();
  const { user, submitUnifiedVerification } = usePartnerSession();

  const existingId = user?.identity;
  const existingCompany = user?.company;
  const isLocked = user?.verificationStatus === 'VERIFIED';

  const [step, setStep] = useState<1 | 2>(1);
  const [step1Completed, setStep1Completed] = useState(
    existingId?.status === 'APPROVED' || existingId?.status === 'UNDER_REVIEW',
  );

  // Step 1: Representative National ID
  const [firstName, setFirstName] = useState(
    existingId?.firstName || user?.firstName || '',
  );
  const [secondName, setSecondName] = useState(
    existingId?.secondName || user?.secondName || '',
  );
  const [thirdName, setThirdName] = useState(
    existingId?.thirdName || user?.thirdName || '',
  );
  const [lastName, setLastName] = useState(
    existingId?.lastName || user?.lastName || '',
  );
  const [nationalityCode, setNationalityCode] = useState(
    existingId?.nationalityCode || 'YE',
  );
  const [idNumber, setIdNumber] = useState(existingId?.idNumber || '');
  const [idIssuingAuthority, setIdIssuingAuthority] = useState(
    existingId?.idIssuingAuthority || '',
  );
  const [idIssueDate, setIdIssueDate] = useState(existingId?.idIssueDate || '');
  const [idExpiryDate, setIdExpiryDate] = useState(
    existingId?.idExpiryDate || '',
  );
  const [placeOfBirth, setPlaceOfBirth] = useState(
    existingId?.placeOfBirth || '',
  );
  const [dateOfBirth, setDateOfBirth] = useState(existingId?.dateOfBirth || '');

  const findIdDoc = (type: string): UploadedDocMeta | null =>
    existingId?.documents.find((d) => d.docType === type) ?? null;

  const [idFront, setIdFront] = useState<UploadedDocMeta | null>(() =>
    findIdDoc('ID_FRONT'),
  );
  const [idBack, setIdBack] = useState<UploadedDocMeta | null>(() =>
    findIdDoc('ID_BACK'),
  );
  const [selfieWithId, setSelfieWithId] = useState<UploadedDocMeta | null>(() =>
    findIdDoc('SELFIE_WITH_ID'),
  );

  // Step 2: Transport Company & Land Transport License
  const [enterpriseName, setEnterpriseName] = useState(
    existingCompany?.enterpriseName || '',
  );
  const [crNumber, setCrNumber] = useState(
    existingCompany?.commercialRegistrationNumber || '',
  );
  const [crExpiryDate, setCrExpiryDate] = useState(
    existingCompany?.crExpiryDate || '',
  );
  const [transportLicenseNumber, setTransportLicenseNumber] = useState(
    existingCompany?.transportLicenseNumber || '',
  );
  const [transportLicenseExpiry, setTransportLicenseExpiry] = useState(
    existingCompany?.transportLicenseExpiryDate || '',
  );

  const findCompanyDoc = (type: string): UploadedDocMeta | null =>
    existingCompany?.documents.find((d) => d.docType === type) ?? null;

  const [crPdf, setCrPdf] = useState<UploadedDocMeta | null>(() =>
    findCompanyDoc('CR_PDF'),
  );
  const [taxCard, setTaxCard] = useState<UploadedDocMeta | null>(() =>
    findCompanyDoc('TAX_CARD'),
  );
  const [transportLicenseDoc, setTransportLicenseDoc] =
    useState<UploadedDocMeta | null>(() => findCompanyDoc('TRANSPORT_LICENSE'));

  const { activeError, showError, clearError } =
    useSequentialFormError<WizardField>();

  const validateStep1 = (): boolean => {
    const names: Array<[WizardField, string]> = [
      ['firstName', firstName],
      ['secondName', secondName],
      ['thirdName', thirdName],
      ['lastName', lastName],
    ];
    for (const [f, v] of names) {
      const err = validateIdentityName(v);
      if (err) {
        showError(f, err);
        return false;
      }
    }
    if (!nationalityCode) {
      showError('nationalityCode', 'validation.identity.nationalityRequired');
      return false;
    }
    const idErr = validateIdNumber(idNumber);
    if (idErr) {
      showError('idNumber', idErr);
      return false;
    }
    if (!idIssuingAuthority.trim()) {
      showError(
        'idIssuingAuthority',
        'validation.identity.issuingAuthorityRequired',
      );
      return false;
    }
    if (!idIssueDate) {
      showError('idIssueDate', 'validation.identity.issueDateRequired');
      return false;
    }
    if (dateOfBirth && idIssueDate <= dateOfBirth) {
      showError('idIssueDate', 'validation.identity.issueBeforeBirth');
      return false;
    }
    if (!idExpiryDate) {
      showError('idExpiryDate', 'validation.identity.expiryDateRequired');
      return false;
    }
    if (idExpiryDate <= idIssueDate) {
      showError('idExpiryDate', 'validation.identity.expiryBeforeIssue');
      return false;
    }
    if (idExpiryDate < todayIsoDate()) {
      showError('idExpiryDate', 'validation.identity.expiredDocument');
      return false;
    }
    if (!placeOfBirth.trim()) {
      showError('placeOfBirth', 'validation.identity.placeOfBirthRequired');
      return false;
    }
    if (!dateOfBirth) {
      showError('dateOfBirth', 'validation.identity.birthDateRequired');
      return false;
    }
    if (idIssueDate <= dateOfBirth) {
      showError('dateOfBirth', 'validation.identity.issueBeforeBirth');
      return false;
    }
    if (!idFront) {
      showError('ID_FRONT', 'validation.identity.idFrontRequired');
      return false;
    }
    if (!idBack) {
      showError('ID_BACK', 'validation.identity.idBackRequired');
      return false;
    }
    if (!selfieWithId) {
      showError('SELFIE_WITH_ID', 'validation.identity.selfieRequired');
      return false;
    }
    return true;
  };

  const handleNextToStep2 = () => {
    if (!validateStep1()) return;
    clearError();
    setStep1Completed(true);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitAll = (event: FormEvent) => {
    event.preventDefault();
    if (isLocked) return;

    if (!enterpriseName.trim()) {
      showError('enterpriseName', 'validation.company.enterpriseNameRequired');
      return;
    }
    if (!crNumber.trim()) {
      showError(
        'commercialRegistrationNumber',
        'validation.company.crNumberRequired',
      );
      return;
    }
    if (!crExpiryDate) {
      showError('crExpiryDate', 'validation.company.crExpiryRequired');
      return;
    }
    if (crExpiryDate < todayIsoDate()) {
      showError('crExpiryDate', 'validation.company.crExpired');
      return;
    }
    if (!transportLicenseNumber.trim()) {
      showError(
        'transportLicenseNumber',
        'validation.company.licenseNumberRequired',
      );
      return;
    }
    if (!transportLicenseExpiry) {
      showError(
        'transportLicenseExpiryDate',
        'validation.company.licenseExpiryRequired',
      );
      return;
    }
    if (transportLicenseExpiry < todayIsoDate()) {
      showError(
        'transportLicenseExpiryDate',
        'validation.company.licenseExpired',
      );
      return;
    }
    if (!crPdf) {
      showError('CR_PDF', 'validation.company.crAttachmentRequired');
      return;
    }
    if (!taxCard) {
      showError('TAX_CARD', 'validation.company.taxCardRequired');
      return;
    }
    if (!transportLicenseDoc) {
      showError(
        'TRANSPORT_LICENSE',
        'validation.company.transportLicenseRequired',
      );
      return;
    }

    clearError();
    submitUnifiedVerification({
      identity: {
        firstName,
        secondName,
        thirdName,
        lastName,
        nationalityCode,
        idNumber,
        idIssuingAuthority,
        idIssueDate,
        idExpiryDate,
        placeOfBirth,
        dateOfBirth,
        documents: [idFront!, idBack!, selfieWithId!],
      },
      company: {
        enterpriseName,
        commercialRegistrationNumber: crNumber,
        crExpiryDate,
        transportLicenseNumber,
        transportLicenseExpiryDate: transportLicenseExpiry,
        documents: [crPdf, taxCard, transportLicenseDoc],
      },
    });
    navigate('/home', { replace: true });
  };

  const renderInput = (
    field: WizardField,
    label: string,
    value: string,
    onChange: (val: string) => void,
    options?: { type?: 'text' | 'date'; placeholder?: string; tabular?: boolean },
  ) => {
    const isErr = activeError?.field === field;
    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`wiz-${field}`}
          className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
        >
          {label}
        </label>
        <input
          id={`wiz-${field}`}
          type={options?.type ?? 'text'}
          disabled={isLocked}
          value={value}
          onFocus={clearError}
          onChange={(e) => {
            clearError();
            onChange(e.target.value);
          }}
          placeholder={options?.placeholder}
          className={[
            'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]',
            isErr
              ? 'border-[#EF4444] ring-2 ring-[#EF4444]/15'
              : 'border-[#CBD5E1] focus:border-[#0F766E] dark:border-[#293548] dark:focus:border-[#0F766E]',
            options?.tabular ? 'tabular-nums' : '',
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
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1.5">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.VerificationWizardScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.VerificationWizardScreen.subtitle')}
          </p>
        </header>

        {/* Horizontal 2-Step Wizard Bar matching approved reference */}
        <div className="flex items-center justify-between gap-4 py-1">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="flex cursor-pointer items-center gap-2.5"
          >
            <span
              className={[
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
                step1Completed && step === 2
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#0F766E] text-white',
              ].join(' ')}
            >
              {step1Completed && step === 2 ? (
                <AppIcon name="check" size="xs" />
              ) : (
                <span>1</span>
              )}
            </span>
            <span
              className={[
                'text-[14px] font-bold',
                step1Completed && step === 2
                  ? 'text-[#16A34A] dark:text-[#4ADE80]'
                  : 'text-[#0F172A] dark:text-[#F1F5F9]',
              ].join(' ')}
            >
              {t('screens.VerificationWizardScreen.steps.step1')}
            </span>
          </button>

          <div
            aria-hidden="true"
            className={`h-[1.5px] flex-1 ${
              step === 2 ? 'bg-[#0F766E]' : 'bg-[#E2E8F0] dark:bg-[#293548]'
            }`}
          />

          <button
            type="button"
            onClick={() => {
              if (step === 1 && !validateStep1()) return;
              setStep1Completed(true);
              setStep(2);
            }}
            className="flex cursor-pointer items-center gap-2.5"
          >
            <span
              className={[
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
                step === 2
                  ? 'bg-[#0F766E] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#64748B] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#94A3B8]',
              ].join(' ')}
            >
              2
            </span>
            <span
              className={[
                'text-[14px] font-bold',
                step === 2
                  ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                  : 'text-[#64748B] dark:text-[#94A3B8]',
              ].join(' ')}
            >
              {t('screens.VerificationWizardScreen.steps.step2')}
            </span>
          </button>
        </div>

        {isLocked && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#22C55E]/35 bg-[#DCFCE7] px-4 py-3 text-[13px] font-bold text-[#15803D] dark:bg-[#14532D]/35 dark:text-[#86EFAC]">
            <AppIcon name="shieldCheck" size="md" className="shrink-0" />
            <span>
              {t('screens.VerificationWizardScreen.alreadyVerifiedNote')}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmitAll} noValidate className="space-y-5">
          {step === 1 && (
            <>
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
                <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.VerificationWizardScreen.repNameCardTitle')}
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {renderInput(
                    'firstName',
                    t('screens.VerificationWizardScreen.fields.firstName'),
                    firstName,
                    setFirstName,
                  )}
                  {renderInput(
                    'secondName',
                    t('screens.VerificationWizardScreen.fields.secondName'),
                    secondName,
                    setSecondName,
                  )}
                  {renderInput(
                    'thirdName',
                    t('screens.VerificationWizardScreen.fields.thirdName'),
                    thirdName,
                    setThirdName,
                  )}
                  {renderInput(
                    'lastName',
                    t('screens.VerificationWizardScreen.fields.lastName'),
                    lastName,
                    setLastName,
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
                <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.VerificationWizardScreen.repIdCardTitle')}
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                      {t('screens.VerificationWizardScreen.fields.documentType')}
                    </label>
                    <div className="flex h-11 items-center rounded-xl border border-[#CBD5E1] bg-slate-50 px-3 text-[14px] font-bold text-[#0F172A] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
                      {t(
                        'screens.VerificationWizardScreen.fields.documentTypeFixedValue',
                      )}
                    </div>
                  </div>

                  <div data-field-id="nationalityCode" className="space-y-1.5">
                    <label
                      htmlFor="wiz-nationality"
                      className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                    >
                      {t('screens.VerificationWizardScreen.fields.nationality')}
                    </label>
                    <select
                      id="wiz-nationality"
                      disabled={isLocked}
                      value={nationalityCode}
                      onFocus={clearError}
                      onChange={(e) => {
                        clearError();
                        setNationalityCode(e.target.value);
                      }}
                      className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                    >
                      {ARAB_NATIONALITY_CODES.map((code) => (
                        <option key={code} value={code}>
                          {t(`nationalities.${code}`, { ns: 'common' })}
                        </option>
                      ))}
                    </select>
                  </div>

                  {renderInput(
                    'idNumber',
                    t('screens.VerificationWizardScreen.fields.idNumber'),
                    idNumber,
                    setIdNumber,
                    {
                      placeholder: t(
                        'screens.VerificationWizardScreen.fields.idNumberPlaceholder',
                      ),
                      tabular: true,
                    },
                  )}
                  {renderInput(
                    'idIssuingAuthority',
                    t(
                      'screens.VerificationWizardScreen.fields.issuingAuthority',
                    ),
                    idIssuingAuthority,
                    setIdIssuingAuthority,
                    {
                      placeholder: t(
                        'screens.VerificationWizardScreen.fields.issuingAuthorityPlaceholder',
                      ),
                    },
                  )}
                  {renderInput(
                    'idIssueDate',
                    t('screens.VerificationWizardScreen.fields.issueDate'),
                    idIssueDate,
                    setIdIssueDate,
                    { type: 'date', tabular: true },
                  )}
                  {renderInput(
                    'idExpiryDate',
                    t('screens.VerificationWizardScreen.fields.expiryDate'),
                    idExpiryDate,
                    setIdExpiryDate,
                    { type: 'date', tabular: true },
                  )}
                  {renderInput(
                    'placeOfBirth',
                    t('screens.VerificationWizardScreen.fields.placeOfBirth'),
                    placeOfBirth,
                    setPlaceOfBirth,
                    {
                      placeholder: t(
                        'screens.VerificationWizardScreen.fields.placeOfBirthPlaceholder',
                      ),
                    },
                  )}
                  {renderInput(
                    'dateOfBirth',
                    t('screens.VerificationWizardScreen.fields.birthDate'),
                    dateOfBirth,
                    setDateOfBirth,
                    { type: 'date', tabular: true },
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
                <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.VerificationWizardScreen.repDocsCardTitle')}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <DocumentDropzone
                    docType="ID_FRONT"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.ID_FRONT.title',
                    )}
                    value={idFront}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'ID_FRONT'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setIdFront}
                    onRemoveFile={() => setIdFront(null)}
                    onFileValidationError={(k) => showError('ID_FRONT', k)}
                    onInteract={clearError}
                  />
                  <DocumentDropzone
                    docType="ID_BACK"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.ID_BACK.title',
                    )}
                    value={idBack}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'ID_BACK'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setIdBack}
                    onRemoveFile={() => setIdBack(null)}
                    onFileValidationError={(k) => showError('ID_BACK', k)}
                    onInteract={clearError}
                  />
                  <DocumentDropzone
                    docType="SELFIE_WITH_ID"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.SELFIE_WITH_ID.title',
                    )}
                    value={selfieWithId}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'SELFIE_WITH_ID'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setSelfieWithId}
                    onRemoveFile={() => setSelfieWithId(null)}
                    onFileValidationError={(k) =>
                      showError('SELFIE_WITH_ID', k)
                    }
                    onInteract={clearError}
                  />
                </div>
              </section>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNextToStep2}
                  className="cursor-pointer rounded-xl bg-[#0F766E] px-6 py-3 text-[15px] font-semibold text-white shadow-sm hover:bg-[#0D655E]"
                >
                  {t('screens.VerificationWizardScreen.nextToCompanyButton')}
                </button>
              </div>
            </>
          )}

          {/* Step 2: Side-by-Side 2-Column Layout matching f80c2130.jpeg */}
          {step === 2 && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Right Card: Transport Company Form */}
              <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.VerificationWizardScreen.companyCardTitle')}
                </h2>

                {renderInput(
                  'enterpriseName',
                  t('screens.VerificationWizardScreen.fields.enterpriseName'),
                  enterpriseName,
                  setEnterpriseName,
                  {
                    placeholder: t(
                      'screens.VerificationWizardScreen.fields.enterpriseNamePlaceholder',
                    ),
                  },
                )}
                {renderInput(
                  'commercialRegistrationNumber',
                  t('screens.VerificationWizardScreen.fields.crNumber'),
                  crNumber,
                  setCrNumber,
                  {
                    placeholder: t(
                      'screens.VerificationWizardScreen.fields.crNumberPlaceholder',
                    ),
                    tabular: true,
                  },
                )}
                {renderInput(
                  'crExpiryDate',
                  t('screens.VerificationWizardScreen.fields.crExpiryDate'),
                  crExpiryDate,
                  setCrExpiryDate,
                  { type: 'date', tabular: true },
                )}
                {renderInput(
                  'transportLicenseNumber',
                  t(
                    'screens.VerificationWizardScreen.fields.transportLicenseNumber',
                  ),
                  transportLicenseNumber,
                  setTransportLicenseNumber,
                  {
                    placeholder: t(
                      'screens.VerificationWizardScreen.fields.transportLicensePlaceholder',
                    ),
                    tabular: true,
                  },
                )}
                {renderInput(
                  'transportLicenseExpiryDate',
                  t(
                    'screens.VerificationWizardScreen.fields.transportLicenseExpiry',
                  ),
                  transportLicenseExpiry,
                  setTransportLicenseExpiry,
                  { type: 'date', tabular: true },
                )}
              </section>

              {/* Left Card: Minimalist Upload Dropzones + Submit CTA */}
              <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
                <div className="space-y-4">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {t('screens.VerificationWizardScreen.companyDocsCardTitle')}
                  </h2>

                  <DocumentDropzone
                    docType="CR_PDF"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.CR_PDF.title',
                    )}
                    value={crPdf}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'CR_PDF'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setCrPdf}
                    onRemoveFile={() => setCrPdf(null)}
                    onFileValidationError={(k) => showError('CR_PDF', k)}
                    onInteract={clearError}
                  />
                  <DocumentDropzone
                    docType="TAX_CARD"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.TAX_CARD.title',
                    )}
                    value={taxCard}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'TAX_CARD'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setTaxCard}
                    onRemoveFile={() => setTaxCard(null)}
                    onFileValidationError={(k) => showError('TAX_CARD', k)}
                    onInteract={clearError}
                  />
                  <DocumentDropzone
                    docType="TRANSPORT_LICENSE"
                    title={t(
                      'screens.VerificationWizardScreen.attachments.TRANSPORT_LICENSE.title',
                    )}
                    value={transportLicenseDoc}
                    disabled={isLocked}
                    errorText={
                      activeError?.field === 'TRANSPORT_LICENSE'
                        ? t(activeError.messageKey, { ns: 'common' })
                        : null
                    }
                    onSelectFile={setTransportLicenseDoc}
                    onRemoveFile={() => setTransportLicenseDoc(null)}
                    onFileValidationError={(k) =>
                      showError('TRANSPORT_LICENSE', k)
                    }
                    onInteract={clearError}
                  />
                </div>

                {!isLocked && (
                  <button
                    type="submit"
                    className="group mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D655E]"
                  >
                    <span>
                      {t('screens.VerificationWizardScreen.submitButton')}
                    </span>
                    <AppIcon
                      name="arrowForward"
                      size="sm"
                      className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
                    />
                  </button>
                )}
              </section>
            </div>
          )}
        </form>
      </div>
    </PartnerShellLayout>
  );
}
