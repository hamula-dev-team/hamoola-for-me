import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type DocumentLifecycleStatus,
  type UploadedDocMeta,
  usePartnerSession,
} from '../../../shared/session/partnerSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { todayIsoDate } from '../../../shared/validation/validators.ts';
import { DocumentDropzone } from '../components/DocumentDropzone.tsx';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

function statusBadgeStyle(status: DocumentLifecycleStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-[#16A34A]/20 text-[#15803D] border-[#16A34A]/40 dark:text-[#4ADE80]';
    case 'UNDER_REVIEW':
      return 'bg-[#0F766E]/15 text-[#0F766E] border-[#0F766E]/40 dark:text-[#5EEAD4]';
    case 'EXPIRED':
      return 'bg-[#EA580C]/20 text-[#9A3412] border-[#EA580C] dark:text-[#FB923C]';
    case 'REJECTED':
      return 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]';
    default:
      return 'bg-slate-100 text-[#475569] border-[#E2E8F0] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:border-[#293548]';
  }
}

type LicenseModalField = 'licenseNumber' | 'expiryDate' | 'TRANSPORT_LICENSE';

export function ProfileDocumentsPage() {
  const { t } = useTranslation(['portal', 'common']);
  const { user, renewTransportLicense } = usePartnerSession();

  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [newLicenseNum, setNewLicenseNum] = useState(
    user?.company.transportLicenseNumber || '',
  );
  const [newLicenseExpiry, setNewLicenseExpiry] = useState(
    user?.company.transportLicenseExpiryDate || '',
  );
  const [newLicenseDoc, setNewLicenseDoc] = useState<UploadedDocMeta | null>(
    null,
  );

  const { activeError, showError, clearError } =
    useSequentialFormError<LicenseModalField>();

  if (!user) return null;

  const { identity, company, vehicles } = user;
  const fullName = [
    identity.firstName || user.firstName,
    identity.secondName || user.secondName,
    identity.thirdName || user.thirdName,
    identity.lastName || user.lastName,
  ]
    .filter(Boolean)
    .join(' ');

  const isLicenseWarning =
    company.licenseStatus === 'EXPIRED' || company.licenseStatus === 'REJECTED';

  const attentionVehiclesCount = vehicles.filter(
    (v) => v.status === 'EXPIRED' || v.status === 'REJECTED',
  ).length;
  const validVehiclesCount = vehicles.length - attentionVehiclesCount;
  const firstAttentionVehicle = vehicles.find(
    (v) => v.status === 'EXPIRED' || v.status === 'REJECTED',
  );

  const handleRenewSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newLicenseNum.trim()) {
      showError('licenseNumber', 'validation.company.licenseNumberRequired');
      return;
    }
    if (!newLicenseExpiry) {
      showError('expiryDate', 'validation.company.licenseExpiryRequired');
      return;
    }
    if (newLicenseExpiry < todayIsoDate()) {
      showError('expiryDate', 'validation.company.licenseExpired');
      return;
    }
    if (!newLicenseDoc) {
      showError(
        'TRANSPORT_LICENSE',
        'validation.company.transportLicenseRequired',
      );
      return;
    }

    clearError();
    renewTransportLicense(newLicenseNum, newLicenseExpiry, newLicenseDoc);
    setLicenseModalOpen(false);
  };

  return (
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.ProfileDocumentsScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.ProfileDocumentsScreen.subtitle')}
          </p>
        </header>

        {/* 2x2 Grid of 4 Independent Lifecycle Cards matching c9f2d63b.jpg */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Card 1: Representative National ID */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.cards.repIdTitle')}
                </h2>
                <span
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-bold',
                    statusBadgeStyle(identity.status),
                  ].join(' ')}
                >
                  {t(`screens.ProfileDocumentsScreen.statuses.${identity.status}`)}
                </span>
              </div>

              <dl className="space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.repApprovedName')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {fullName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.idNumber')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {identity.idNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.expiryDate')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {identity.idExpiryDate || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <Link
              to="/verification"
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:text-[#F1F5F9] dark:hover:border-[#0F766E]"
            >
              <AppIcon name="pencil" size="xs" />
              <span>{t('screens.ProfileDocumentsScreen.updateButton')}</span>
            </Link>
          </section>

          {/* Card 2: Commercial Register & Tax Card */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.cards.companyCrTitle')}
                </h2>
                <span
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-bold',
                    statusBadgeStyle(company.status),
                  ].join(' ')}
                >
                  {t(`screens.ProfileDocumentsScreen.statuses.${company.status}`)}
                </span>
              </div>

              <dl className="space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.company')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {company.enterpriseName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.crNumber')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {company.commercialRegistrationNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.expiryDate')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {company.crExpiryDate || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <Link
              to="/verification"
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:text-[#F1F5F9] dark:hover:border-[#0F766E]"
            >
              <AppIcon name="pencil" size="xs" />
              <span>{t('screens.ProfileDocumentsScreen.updateButton')}</span>
            </Link>
          </section>

          {/* Card 3: Land Transport Practice License */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t(
                    'screens.ProfileDocumentsScreen.cards.transportLicenseTitle',
                  )}
                </h2>
                <span
                  className={[
                    'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-bold',
                    statusBadgeStyle(company.licenseStatus),
                  ].join(' ')}
                >
                  {isLicenseWarning && <AppIcon name="alertTriangle" size="xs" />}
                  <span>
                    {t(
                      `screens.ProfileDocumentsScreen.statuses.${company.licenseStatus}`,
                    )}
                  </span>
                </span>
              </div>

              <dl className="space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.company')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {company.enterpriseName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.licenseNumber')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {company.transportLicenseNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.expiryDate')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {company.transportLicenseExpiryDate || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() => setLicenseModalOpen(true)}
              className={[
                'mt-6 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-[13px] font-bold transition-colors',
                isLicenseWarning
                  ? 'bg-[#EA580C] text-white hover:bg-[#D94E07]'
                  : 'border border-[#CBD5E1] text-[#0F172A] hover:border-[#0F766E] dark:border-[#293548] dark:text-[#F1F5F9]',
              ].join(' ')}
            >
              <AppIcon name="upload" size="xs" />
              <span>{t('screens.ProfileDocumentsScreen.updateButton')}</span>
            </button>
          </section>

          {/* Card 4: Vehicles Registrations Record */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.cards.vehiclesTitle')}
                </h2>
                <span
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-bold tabular-nums',
                    attentionVehiclesCount > 0
                      ? 'border-[#EA580C] bg-[#EA580C]/20 text-[#9A3412] dark:text-[#FB923C]'
                      : statusBadgeStyle(
                          vehicles.length > 0 ? vehicles[0].status : 'NOT_SUBMITTED',
                        ),
                  ].join(' ')}
                >
                  {vehicles.length > 0
                    ? t('screens.ProfileDocumentsScreen.vehiclesSummaryBadge', {
                        valid: validVehiclesCount,
                        attention: attentionVehiclesCount,
                      })
                    : t('screens.ProfileDocumentsScreen.statuses.NOT_SUBMITTED')}
                </span>
              </div>

              <dl className="space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.totalFleet')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {t('screens.ProfileDocumentsScreen.labels.fleetValue', {
                      count: vehicles.length,
                    })}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.expiredReg')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {firstAttentionVehicle?.plateNumber ?? '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.labels.nearestExpiry')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {vehicles[0]?.registrationExpiryDate ?? '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <Link
              to="/vehicles"
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#293548] dark:text-[#F1F5F9] dark:hover:border-[#0F766E]"
            >
              <AppIcon name="pencil" size="xs" />
              <span>{t('screens.ProfileDocumentsScreen.updateButton')}</span>
            </Link>
          </section>
        </div>
      </div>

      {/* Targeted Land Transport Practice License Renewal Modal */}
      {licenseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px] dark:bg-black/65"
          role="dialog"
          aria-modal="true"
          onClick={() => setLicenseModalOpen(false)}
        >
          <form
            onSubmit={handleRenewSubmit}
            noValidate
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 text-start shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-[#293548]">
              <div>
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.licenseRenewalModal.title')}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                  {t(
                    'screens.ProfileDocumentsScreen.licenseRenewalModal.subtitle',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLicenseModalOpen(false)}
                aria-label={t('actions.close', { ns: 'common' })}
                className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>

            <div data-field-id="licenseNumber" className="space-y-1.5">
              <label
                htmlFor="renew-lic-num"
                className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t(
                  'screens.ProfileDocumentsScreen.licenseRenewalModal.licenseNumberLabel',
                )}
              </label>
              <input
                id="renew-lic-num"
                type="text"
                value={newLicenseNum}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setNewLicenseNum(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              />
              {activeError?.field === 'licenseNumber' && (
                <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
                  {t(activeError.messageKey, { ns: 'common' })}
                </p>
              )}
            </div>

            <div data-field-id="expiryDate" className="space-y-1.5">
              <label
                htmlFor="renew-lic-exp"
                className="block text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t(
                  'screens.ProfileDocumentsScreen.licenseRenewalModal.expiryLabel',
                )}
              </label>
              <input
                id="renew-lic-exp"
                type="date"
                value={newLicenseExpiry}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setNewLicenseExpiry(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              />
              {activeError?.field === 'expiryDate' && (
                <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
                  {t(activeError.messageKey, { ns: 'common' })}
                </p>
              )}
            </div>

            <DocumentDropzone
              docType="TRANSPORT_LICENSE"
              title={t(
                'screens.ProfileDocumentsScreen.licenseRenewalModal.attachmentTitle',
              )}
              value={newLicenseDoc}
              errorText={
                activeError?.field === 'TRANSPORT_LICENSE'
                  ? t(activeError.messageKey, { ns: 'common' })
                  : null
              }
              onSelectFile={setNewLicenseDoc}
              onRemoveFile={() => setNewLicenseDoc(null)}
              onFileValidationError={(k) => showError('TRANSPORT_LICENSE', k)}
              onInteract={clearError}
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLicenseModalOpen(false)}
                className="cursor-pointer rounded-xl border border-[#CBD5E1] px-4 py-2 text-[13px] font-bold text-[#475569] dark:border-[#293548] dark:text-[#CBD5E1]"
              >
                {t('actions.cancel', { ns: 'common' })}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#EA580C] px-5 py-2 text-[13px] font-bold text-white hover:bg-[#D94E07]"
              >
                {t(
                  'screens.ProfileDocumentsScreen.licenseRenewalModal.submitButton',
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </PartnerShellLayout>
  );
}
