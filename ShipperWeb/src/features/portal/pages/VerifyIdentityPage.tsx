import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type UploadedDocMeta,
  useShipperSession,
} from '../../../shared/session/shipperSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  ARAB_NATIONALITY_CODES,
  todayIsoDate,
  validateIdentityName,
  validateIdNumber,
} from '../../../shared/validation/validators.ts';
import { DocumentDropzone } from '../components/DocumentDropzone.tsx';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

type VerifyIdField =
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
  | 'SELFIE_WITH_ID';

export function VerifyIdentityPage() {
  const { t } = useTranslation(['verification', 'common']);
  const navigate = useNavigate();
  const { user, submitIdentityVerification } = useShipperSession();

  const existing = user?.identity;
  const isLocked = existing?.status === 'APPROVED';

  const [firstName, setFirstName] = useState(
    existing?.firstName || user?.firstName || '',
  );
  const [secondName, setSecondName] = useState(
    existing?.secondName || user?.secondName || '',
  );
  const [thirdName, setThirdName] = useState(
    existing?.thirdName || user?.thirdName || '',
  );
  const [lastName, setLastName] = useState(
    existing?.lastName || user?.lastName || '',
  );
  const [nationalityCode, setNationalityCode] = useState(
    existing?.nationalityCode || 'YE',
  );
  const [idNumber, setIdNumber] = useState(existing?.idNumber || '');
  const [idIssuingAuthority, setIdIssuingAuthority] = useState(
    existing?.idIssuingAuthority || '',
  );
  const [idIssueDate, setIdIssueDate] = useState(existing?.idIssueDate || '');
  const [idExpiryDate, setIdExpiryDate] = useState(
    existing?.idExpiryDate || '',
  );
  const [placeOfBirth, setPlaceOfBirth] = useState(
    existing?.placeOfBirth || '',
  );
  const [dateOfBirth, setDateOfBirth] = useState(existing?.dateOfBirth || '');

  const findExistingDoc = (type: string): UploadedDocMeta | null =>
    existing?.documents.find((d) => d.docType === type) ?? null;

  const [idFront, setIdFront] = useState<UploadedDocMeta | null>(() =>
    findExistingDoc('ID_FRONT'),
  );
  const [idBack, setIdBack] = useState<UploadedDocMeta | null>(() =>
    findExistingDoc('ID_BACK'),
  );
  const [selfieWithId, setSelfieWithId] = useState<UploadedDocMeta | null>(() =>
    findExistingDoc('SELFIE_WITH_ID'),
  );

  const { activeError, showError, clearError } =
    useSequentialFormError<VerifyIdField>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isLocked) return;

    const nameChecks: Array<[VerifyIdField, string]> = [
      ['firstName', firstName],
      ['secondName', secondName],
      ['thirdName', thirdName],
      ['lastName', lastName],
    ];
    for (const [field, val] of nameChecks) {
      const err = validateIdentityName(val);
      if (err) {
        showError(field, err);
        return;
      }
    }

    if (!nationalityCode) {
      showError('nationalityCode', 'validation.identity.nationalityRequired');
      return;
    }

    const idErr = validateIdNumber(idNumber);
    if (idErr) {
      showError('idNumber', idErr);
      return;
    }

    if (!idIssuingAuthority.trim()) {
      showError(
        'idIssuingAuthority',
        'validation.identity.issuingAuthorityRequired',
      );
      return;
    }

    if (!idIssueDate) {
      showError('idIssueDate', 'validation.identity.issueDateRequired');
      return;
    }

    if (dateOfBirth && idIssueDate <= dateOfBirth) {
      showError('idIssueDate', 'validation.identity.issueBeforeBirth');
      return;
    }

    if (!idExpiryDate) {
      showError('idExpiryDate', 'validation.identity.expiryDateRequired');
      return;
    }

    if (idExpiryDate <= idIssueDate) {
      showError('idExpiryDate', 'validation.identity.expiryBeforeIssue');
      return;
    }

    if (idExpiryDate < todayIsoDate()) {
      showError('idExpiryDate', 'validation.identity.expiredDocument');
      return;
    }

    if (!placeOfBirth.trim()) {
      showError('placeOfBirth', 'validation.identity.placeOfBirthRequired');
      return;
    }

    if (!dateOfBirth) {
      showError('dateOfBirth', 'validation.identity.birthDateRequired');
      return;
    }

    if (idIssueDate <= dateOfBirth) {
      showError('dateOfBirth', 'validation.identity.issueBeforeBirth');
      return;
    }

    if (!idFront) {
      showError('ID_FRONT', 'validation.identity.idFrontRequired');
      return;
    }

    if (!idBack) {
      showError('ID_BACK', 'validation.identity.idBackRequired');
      return;
    }

    if (!selfieWithId) {
      showError('SELFIE_WITH_ID', 'validation.identity.selfieRequired');
      return;
    }

    clearError();
    submitIdentityVerification({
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
      documents: [idFront, idBack, selfieWithId],
    });

    navigate('/profile/documents', { replace: true });
  };

  const renderInput = (
    field: VerifyIdField,
    label: string,
    value: string,
    onChange: (val: string) => void,
    options?: {
      type?: 'text' | 'date';
      placeholder?: string;
      withPencil?: boolean;
      tabular?: boolean;
    },
  ) => {
    const isErr = activeError?.field === field;
    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`vid-${field}`}
          className="block text-[12px] font-bold text-[#475569]"
        >
          {label}
        </label>
        <div
          className={[
            'flex items-center rounded-xl border bg-white px-3 transition-colors',
            isErr
              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15'
              : 'border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15',
            isLocked ? 'bg-slate-50 opacity-85' : '',
          ].join(' ')}
        >
          {options?.withPencil && !isLocked && (
            <AppIcon
              name="pencil"
              size="xs"
              className="me-2 shrink-0 text-[#94A3B8]"
            />
          )}
          <input
            id={`vid-${field}`}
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
              'h-11 w-full bg-transparent text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none',
              options?.tabular ? 'tabular-nums' : '',
            ].join(' ')}
          />
        </div>
        {isErr && (
          <p role="alert" className="text-[12px] font-semibold text-[#DC2626]">
            {t(activeError.messageKey, { ns: 'common' })}
          </p>
        )}
      </div>
    );
  };

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        {/* Breadcrumb & Header */}
        <header className="space-y-1.5">
          <p className="text-[13px] font-semibold text-[#64748B]">
            <Link to="/profile/documents" className="hover:text-[#0F4C81]">
              {t('screens.VerifyIdentityScreen.breadcrumbParent')}
            </Link>{' '}
            /{' '}
            <span className="text-[#0F172A]">
              {t('screens.VerifyIdentityScreen.title')}
            </span>
          </p>
          <h1 className="text-[24px] font-bold text-[#0F172A]">
            {t('screens.VerifyIdentityScreen.heading')}
          </h1>
          <p className="text-[14px] text-[#64748B]">
            {t('screens.VerifyIdentityScreen.subtitle')}
          </p>
        </header>

        {isLocked && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-[13px] font-bold text-[#15803D]">
            <AppIcon name="shieldCheck" size="md" className="shrink-0" />
            <span>{t('screens.VerifyIdentityScreen.alreadyVerifiedNote')}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Card 1: Four-Part Name */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-[16px] font-bold text-[#0F172A]">
              {t('screens.VerifyIdentityScreen.cards.fullNameTitle')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {renderInput(
                'firstName',
                t('screens.VerifyIdentityScreen.fields.firstName'),
                firstName,
                setFirstName,
                { withPencil: true },
              )}
              {renderInput(
                'secondName',
                t('screens.VerifyIdentityScreen.fields.secondName'),
                secondName,
                setSecondName,
                { withPencil: true },
              )}
              {renderInput(
                'thirdName',
                t('screens.VerifyIdentityScreen.fields.thirdName'),
                thirdName,
                setThirdName,
                { withPencil: true },
              )}
              {renderInput(
                'lastName',
                t('screens.VerifyIdentityScreen.fields.lastName'),
                lastName,
                setLastName,
                { withPencil: true },
              )}
            </div>
          </section>

          {/* Card 2: National ID Card Details */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-[16px] font-bold text-[#0F172A]">
              {t('screens.VerifyIdentityScreen.cards.idDetailsTitle')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Fixed Document Type */}
              <div className="space-y-1.5 text-start">
                <label className="block text-[12px] font-bold text-[#475569]">
                  {t('screens.VerifyIdentityScreen.fields.documentType')}
                </label>
                <div className="flex h-11 items-center rounded-xl border border-[#CBD5E1] bg-slate-50 px-3 text-[14px] font-bold text-[#0F172A]">
                  {t(
                    'screens.VerifyIdentityScreen.fields.documentTypeFixedValue',
                  )}
                </div>
              </div>

              {/* Nationality Select */}
              <div data-field-id="nationalityCode" className="space-y-1.5">
                <label
                  htmlFor="vid-nationality"
                  className="block text-[12px] font-bold text-[#475569]"
                >
                  {t('screens.VerifyIdentityScreen.fields.nationality')}
                </label>
                <select
                  id="vid-nationality"
                  disabled={isLocked}
                  value={nationalityCode}
                  onFocus={clearError}
                  onChange={(e) => {
                    clearError();
                    setNationalityCode(e.target.value);
                  }}
                  className={[
                    'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:outline-none',
                    activeError?.field === 'nationalityCode'
                      ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15'
                      : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15',
                  ].join(' ')}
                >
                  {ARAB_NATIONALITY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {t(`nationalities.${code}`, { ns: 'common' })}
                    </option>
                  ))}
                </select>
                {activeError?.field === 'nationalityCode' && (
                  <p
                    role="alert"
                    className="text-[12px] font-semibold text-[#DC2626]"
                  >
                    {t(activeError.messageKey, { ns: 'common' })}
                  </p>
                )}
              </div>

              {renderInput(
                'idNumber',
                t('screens.VerifyIdentityScreen.fields.idNumber'),
                idNumber,
                setIdNumber,
                {
                  placeholder: t(
                    'screens.VerifyIdentityScreen.fields.idNumberPlaceholder',
                  ),
                  tabular: true,
                },
              )}
              {renderInput(
                'idIssuingAuthority',
                t('screens.VerifyIdentityScreen.fields.issuingAuthority'),
                idIssuingAuthority,
                setIdIssuingAuthority,
                {
                  placeholder: t(
                    'screens.VerifyIdentityScreen.fields.issuingAuthorityPlaceholder',
                  ),
                },
              )}
              {renderInput(
                'idIssueDate',
                t('screens.VerifyIdentityScreen.fields.issueDate'),
                idIssueDate,
                setIdIssueDate,
                { type: 'date', tabular: true },
              )}
              {renderInput(
                'idExpiryDate',
                t('screens.VerifyIdentityScreen.fields.expiryDate'),
                idExpiryDate,
                setIdExpiryDate,
                { type: 'date', tabular: true },
              )}
              {renderInput(
                'placeOfBirth',
                t('screens.VerifyIdentityScreen.fields.placeOfBirth'),
                placeOfBirth,
                setPlaceOfBirth,
                {
                  placeholder: t(
                    'screens.VerifyIdentityScreen.fields.placeOfBirthPlaceholder',
                  ),
                },
              )}
              {renderInput(
                'dateOfBirth',
                t('screens.VerifyIdentityScreen.fields.birthDate'),
                dateOfBirth,
                setDateOfBirth,
                { type: 'date', tabular: true },
              )}
            </div>
          </section>

          {/* Card 3: Attachments */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-[16px] font-bold text-[#0F172A]">
              {t('screens.VerifyIdentityScreen.cards.attachmentsTitle')}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <DocumentDropzone
                docType="ID_FRONT"
                title={t(
                  'screens.VerifyIdentityScreen.attachments.ID_FRONT.title',
                )}
                hint={t(
                  'screens.VerifyIdentityScreen.attachments.ID_FRONT.hint',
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
                onFileValidationError={(errKey) =>
                  showError('ID_FRONT', errKey)
                }
                onInteract={clearError}
              />
              <DocumentDropzone
                docType="ID_BACK"
                title={t(
                  'screens.VerifyIdentityScreen.attachments.ID_BACK.title',
                )}
                hint={t(
                  'screens.VerifyIdentityScreen.attachments.ID_BACK.hint',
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
                onFileValidationError={(errKey) => showError('ID_BACK', errKey)}
                onInteract={clearError}
              />
              <DocumentDropzone
                docType="SELFIE_WITH_ID"
                title={t(
                  'screens.VerifyIdentityScreen.attachments.SELFIE_WITH_ID.title',
                )}
                hint={t(
                  'screens.VerifyIdentityScreen.attachments.SELFIE_WITH_ID.hint',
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
                onFileValidationError={(errKey) =>
                  showError('SELFIE_WITH_ID', errKey)
                }
                onInteract={clearError}
              />
            </div>
          </section>

          {!isLocked && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#0F4C81] px-6 py-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64]"
              >
                {t('screens.VerifyIdentityScreen.submitButton')}
              </button>
            </div>
          )}
        </form>
      </div>
    </ShipperShellLayout>
  );
}
