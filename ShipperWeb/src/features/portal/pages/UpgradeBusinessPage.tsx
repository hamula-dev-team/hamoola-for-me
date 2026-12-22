import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type UploadedDocMeta,
  useShipperSession,
} from '../../../shared/session/shipperSession.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { todayIsoDate } from '../../../shared/validation/validators.ts';
import { DocumentDropzone } from '../components/DocumentDropzone.tsx';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

type UpgradeField =
  | 'enterpriseName'
  | 'commercialRegistrationNumber'
  | 'crExpiryDate'
  | 'CR_PDF'
  | 'CR_FRONT'
  | 'CR_BACK'
  | 'TAX_CARD';

export function UpgradeBusinessPage() {
  const { t } = useTranslation(['verification', 'common']);
  const navigate = useNavigate();
  const { user, submitCompanyUpgrade } = useShipperSession();
  useActiveWorkScope(Boolean(user), 'shipper-upgrade-business');

  const existing = user?.company;
  const canSubmitUpgrade = user?.verificationStatus === 'VERIFIED';

  const [enterpriseName, setEnterpriseName] = useState(
    existing?.enterpriseName || '',
  );
  const [crNumber, setCrNumber] = useState(
    existing?.commercialRegistrationNumber || '',
  );
  const [crExpiryDate, setCrExpiryDate] = useState(
    existing?.crExpiryDate || '',
  );

  const findDoc = (type: string): UploadedDocMeta | null =>
    existing?.documents.find((d) => d.docType === type) ?? null;

  const [crPdf, setCrPdf] = useState<UploadedDocMeta | null>(() =>
    findDoc('CR_PDF'),
  );
  const [crFront, setCrFront] = useState<UploadedDocMeta | null>(() =>
    findDoc('CR_FRONT'),
  );
  const [crBack, setCrBack] = useState<UploadedDocMeta | null>(() =>
    findDoc('CR_BACK'),
  );
  const [taxCard, setTaxCard] = useState<UploadedDocMeta | null>(() =>
    findDoc('TAX_CARD'),
  );

  const { activeError, showError, clearError } =
    useSequentialFormError<UpgradeField>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmitUpgrade) return;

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

    if (!crPdf) {
      if (!crFront && !crBack) {
        showError('CR_PDF', 'validation.company.crAttachmentRequired');
        return;
      }
      if (crFront && !crBack) {
        showError('CR_BACK', 'validation.company.crBackRequired');
        return;
      }
      if (!crFront && crBack) {
        showError('CR_FRONT', 'validation.company.crFrontRequired');
        return;
      }
    }

    if (!taxCard) {
      showError('TAX_CARD', 'validation.company.taxCardRequired');
      return;
    }

    const docs = [crPdf, crFront, crBack, taxCard].filter(
      (d): d is UploadedDocMeta => d !== null,
    );

    clearError();
    submitCompanyUpgrade({
      enterpriseName,
      commercialRegistrationNumber: crNumber,
      crExpiryDate,
      documents: docs,
    });
    navigate('/profile/documents', { replace: true });
  };

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1.5">
          <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            <Link
              to="/profile/documents"
              className="hover:text-[#0F4C81] dark:hover:text-[#60A5FA]"
            >
              {t('screens.UpgradeBusinessScreen.breadcrumbParent')}
            </Link>{' '}
            /{' '}
            <span className="text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.UpgradeBusinessScreen.title')}
            </span>
          </p>
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.UpgradeBusinessScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.UpgradeBusinessScreen.subtitle')}
          </p>
        </header>

        {!canSubmitUpgrade ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]">
            <div className="flex items-center gap-2.5 text-[14px] font-bold">
              <AppIcon
                name="shieldAlert"
                size="md"
                className="shrink-0 text-[#F59E0B] dark:text-[#FBBF24]"
              />
              <span>
                {t('screens.UpgradeBusinessScreen.requiresVerifiedNote')}
              </span>
            </div>
            <Link
              to="/verify-identity"
              className="rounded-xl bg-[#0F4C81] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              {t('screens.ShipperShell.statusBanners.unverifiedAction')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Company Info Card */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
              <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.UpgradeBusinessScreen.cardCompanyTitle')}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div
                  data-field-id="enterpriseName"
                  className="space-y-1.5 sm:col-span-2"
                >
                  <label
                    htmlFor="ub-enterprise"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.UpgradeBusinessScreen.fields.enterpriseName')}
                  </label>
                  <input
                    id="ub-enterprise"
                    type="text"
                    value={enterpriseName}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setEnterpriseName(e.target.value);
                    }}
                    placeholder={t(
                      'screens.UpgradeBusinessScreen.fields.enterpriseNamePlaceholder',
                    )}
                    className={[
                      'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]',
                      activeError?.field === 'enterpriseName'
                        ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
                        : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
                    ].join(' ')}
                  />
                  {activeError?.field === 'enterpriseName' && (
                    <p
                      role="alert"
                      className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>

                <div
                  data-field-id="commercialRegistrationNumber"
                  className="space-y-1.5"
                >
                  <label
                    htmlFor="ub-cr"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.UpgradeBusinessScreen.fields.crNumber')}
                  </label>
                  <input
                    id="ub-cr"
                    type="text"
                    value={crNumber}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setCrNumber(e.target.value);
                    }}
                    placeholder={t(
                      'screens.UpgradeBusinessScreen.fields.crNumberPlaceholder',
                    )}
                    className={[
                      'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none tabular-nums dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]',
                      activeError?.field === 'commercialRegistrationNumber'
                        ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
                        : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
                    ].join(' ')}
                  />
                  {activeError?.field === 'commercialRegistrationNumber' && (
                    <p
                      role="alert"
                      className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>

                <div data-field-id="crExpiryDate" className="space-y-1.5">
                  <label
                    htmlFor="ub-cr-expiry"
                    className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {t('screens.UpgradeBusinessScreen.fields.crExpiryDate')}
                  </label>
                  <input
                    id="ub-cr-expiry"
                    type="date"
                    value={crExpiryDate}
                    onFocus={clearError}
                    onChange={(e) => {
                      clearError();
                      setCrExpiryDate(e.target.value);
                    }}
                    className={[
                      'h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:outline-none tabular-nums dark:bg-[#1E293B] dark:text-[#F1F5F9]',
                      activeError?.field === 'crExpiryDate'
                        ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
                        : 'border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
                    ].join(' ')}
                  />
                  {activeError?.field === 'crExpiryDate' && (
                    <p
                      role="alert"
                      className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      {t(activeError.messageKey, { ns: 'common' })}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Company Documents Card */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
              <div className="mb-4 space-y-1">
                <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.UpgradeBusinessScreen.cardDocsTitle')}
                </h2>
                <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.UpgradeBusinessScreen.crModeHint')}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DocumentDropzone
                  docType="CR_PDF"
                  title={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_PDF.title',
                  )}
                  hint={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_PDF.hint',
                  )}
                  value={crPdf}
                  errorText={
                    activeError?.field === 'CR_PDF'
                      ? t(activeError.messageKey, { ns: 'common' })
                      : null
                  }
                  onSelectFile={setCrPdf}
                  onRemoveFile={() => setCrPdf(null)}
                  onFileValidationError={(errKey) =>
                    showError('CR_PDF', errKey)
                  }
                  onInteract={clearError}
                />
                <DocumentDropzone
                  docType="TAX_CARD"
                  title={t(
                    'screens.UpgradeBusinessScreen.attachments.TAX_CARD.title',
                  )}
                  hint={t(
                    'screens.UpgradeBusinessScreen.attachments.TAX_CARD.hint',
                  )}
                  value={taxCard}
                  errorText={
                    activeError?.field === 'TAX_CARD'
                      ? t(activeError.messageKey, { ns: 'common' })
                      : null
                  }
                  onSelectFile={setTaxCard}
                  onRemoveFile={() => setTaxCard(null)}
                  onFileValidationError={(errKey) =>
                    showError('TAX_CARD', errKey)
                  }
                  onInteract={clearError}
                />
                <DocumentDropzone
                  docType="CR_FRONT"
                  title={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_FRONT.title',
                  )}
                  hint={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_FRONT.hint',
                  )}
                  value={crFront}
                  errorText={
                    activeError?.field === 'CR_FRONT'
                      ? t(activeError.messageKey, { ns: 'common' })
                      : null
                  }
                  onSelectFile={setCrFront}
                  onRemoveFile={() => setCrFront(null)}
                  onFileValidationError={(errKey) =>
                    showError('CR_FRONT', errKey)
                  }
                  onInteract={clearError}
                />
                <DocumentDropzone
                  docType="CR_BACK"
                  title={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_BACK.title',
                  )}
                  hint={t(
                    'screens.UpgradeBusinessScreen.attachments.CR_BACK.hint',
                  )}
                  value={crBack}
                  errorText={
                    activeError?.field === 'CR_BACK'
                      ? t(activeError.messageKey, { ns: 'common' })
                      : null
                  }
                  onSelectFile={setCrBack}
                  onRemoveFile={() => setCrBack(null)}
                  onFileValidationError={(errKey) =>
                    showError('CR_BACK', errKey)
                  }
                  onInteract={clearError}
                />
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#0F4C81] px-6 py-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64]"
              >
                {t('screens.UpgradeBusinessScreen.submitButton')}
              </button>
            </div>
          </form>
        )}
      </div>
    </ShipperShellLayout>
  );
}
