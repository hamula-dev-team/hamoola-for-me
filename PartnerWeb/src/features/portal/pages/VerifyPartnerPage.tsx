import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  fetchActiveNationalitiesApi,
  fetchMyPartnerVerificationApi,
  type MyPartnerVerificationDto,
  type NationalityCatalogDto,
  submitPartnerVerificationApi,
} from '../../../shared/api/verificationApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { getActivePartnerToken } from '../../../shared/session/sessionManager.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

type PartnerVerifyField =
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
  | 'idFront'
  | 'idBack'
  | 'selfieWithId'
  | 'enterpriseName'
  | 'commercialRegistrationNumber'
  | 'crExpiryDate'
  | 'transportLicenseNumber'
  | 'transportLicenseExpiryDate'
  | 'crDoc'
  | 'taxCard'
  | 'transportLicense';

export function VerifyPartnerPage() {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const { refreshSession } = usePartnerSession();
  const { showToast } = useToast();
  const { activeError, showError, clearError } =
    useSequentialFormError<PartnerVerifyField>();

  const [state, setState] = useState<MyPartnerVerificationDto | null>(null);
  const [nationalities, setNationalities] = useState<NationalityCatalogDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Personal ID fields (used for first-time parallel verification)
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [thirdName, setThirdName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalityCode, setNationalityCode] = useState('YE');
  const [idNumber, setIdNumber] = useState('');
  const [idIssuingAuthority, setIdIssuingAuthority] = useState('');
  const [idIssueDate, setIdIssueDate] = useState('');
  const [idExpiryDate, setIdExpiryDate] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  // Company & Transport License fields
  const [enterpriseName, setEnterpriseName] = useState('');
  const [crNumber, setCrNumber] = useState('');
  const [crExpiryDate, setCrExpiryDate] = useState('');
  const [transportLicenseNumber, setTransportLicenseNumber] = useState('');
  const [transportLicenseExpiryDate, setTransportLicenseExpiryDate] = useState('');

  // Attachments
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [selfieWithId, setSelfieWithId] = useState<File | null>(null);
  const [crPdf, setCrPdf] = useState<File | null>(null);
  const [crFront, setCrFront] = useState<File | null>(null);
  const [crBack, setCrBack] = useState<File | null>(null);
  const [taxCard, setTaxCard] = useState<File | null>(null);
  const [transportLicense, setTransportLicense] = useState<File | null>(null);

  useEffect(() => {
    let active = true;
    const token = getActivePartnerToken() ?? '';
    void Promise.all([
      fetchMyPartnerVerificationApi(token, i18n.language),
      fetchActiveNationalitiesApi(i18n.language),
    ]).then(([meRes, natRes]) => {
      if (!active) return;
      if (natRes.ok && natRes.data) {
        setNationalities(natRes.data);
      }
      if (meRes.ok && meRes.data) {
        const d = meRes.data;
        setState(d);
        if (d.personalIdDraft) {
          setFirstName(d.personalIdDraft.firstName ?? '');
          setSecondName(d.personalIdDraft.secondName ?? '');
          setThirdName(d.personalIdDraft.thirdName ?? '');
          setLastName(d.personalIdDraft.lastName ?? '');
          setNationalityCode(d.personalIdDraft.nationalityCode ?? 'YE');
          setIdNumber(d.personalIdDraft.idNumber ?? '');
          setIdIssuingAuthority(d.personalIdDraft.idIssuingAuthority ?? '');
          setIdIssueDate(d.personalIdDraft.idIssueDate ?? '');
          setIdExpiryDate(d.personalIdDraft.idExpiryDate ?? '');
          setPlaceOfBirth(d.personalIdDraft.placeOfBirth ?? '');
          setDateOfBirth(d.personalIdDraft.dateOfBirth ?? '');
        }
        if (d.companyDraft) {
          setEnterpriseName(d.companyDraft.enterpriseName ?? '');
          setCrNumber(d.companyDraft.commercialRegistrationNumber ?? '');
          setCrExpiryDate(d.companyDraft.crExpiryDate ?? '');
          setTransportLicenseNumber(d.companyDraft.transportLicenseNumber ?? '');
          setTransportLicenseExpiryDate(
            d.companyDraft.transportLicenseExpiryDate ?? '',
          );
        }
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [i18n.language]);

  const isAlreadyVerified = Boolean(state?.isAlreadyVerified);
  const isLocked = Boolean(state?.isLockedForReview);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked || isSubmitting) return;

    if (!isAlreadyVerified) {
      if (!firstName.trim()) return showError('firstName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!secondName.trim()) return showError('secondName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!thirdName.trim()) return showError('thirdName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!lastName.trim()) return showError('lastName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!nationalityCode.trim()) return showError('nationalityCode', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idNumber.trim()) return showError('idNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idIssuingAuthority.trim()) return showError('idIssuingAuthority', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idIssueDate) return showError('idIssueDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idExpiryDate) return showError('idExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!placeOfBirth.trim()) return showError('placeOfBirth', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!dateOfBirth) return showError('dateOfBirth', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idFront) return showError('idFront', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idBack) return showError('idBack', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!selfieWithId) return showError('selfieWithId', 'portal:screens.VerifyPartnerScreen.requiredError');
    }

    if (!enterpriseName.trim()) return showError('enterpriseName', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!crNumber.trim()) return showError('commercialRegistrationNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!crExpiryDate) return showError('crExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!transportLicenseNumber.trim()) return showError('transportLicenseNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!transportLicenseExpiryDate) return showError('transportLicenseExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!crPdf && (!crFront || !crBack)) return showError('crDoc', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!taxCard) return showError('taxCard', 'portal:screens.VerifyPartnerScreen.requiredError');
    if (!transportLicense) return showError('transportLicense', 'portal:screens.VerifyPartnerScreen.requiredError');

    const formData = new FormData();
    if (!isAlreadyVerified) {
      formData.append('firstName', firstName.trim());
      formData.append('secondName', secondName.trim());
      formData.append('thirdName', thirdName.trim());
      formData.append('lastName', lastName.trim());
      formData.append('nationalityCode', nationalityCode.trim());
      formData.append('idNumber', idNumber.trim());
      formData.append('idIssuingAuthority', idIssuingAuthority.trim());
      formData.append('idIssueDate', idIssueDate);
      formData.append('idExpiryDate', idExpiryDate);
      formData.append('placeOfBirth', placeOfBirth.trim());
      formData.append('dateOfBirth', dateOfBirth);
      if (idFront) formData.append('idFront', idFront);
      if (idBack) formData.append('idBack', idBack);
      if (selfieWithId) formData.append('selfieWithId', selfieWithId);
    }

    formData.append('enterpriseName', enterpriseName.trim());
    formData.append('commercialRegistrationNumber', crNumber.trim());
    formData.append('crExpiryDate', crExpiryDate);
    formData.append('transportLicenseNumber', transportLicenseNumber.trim());
    formData.append('transportLicenseExpiryDate', transportLicenseExpiryDate);
    if (crPdf) formData.append('crPdf', crPdf);
    if (crFront) formData.append('crFront', crFront);
    if (crBack) formData.append('crBack', crBack);
    formData.append('taxCard', taxCard);
    formData.append('transportLicense', transportLicense);

    setIsSubmitting(true);
    const token = getActivePartnerToken() ?? '';
    const res = await submitPartnerVerificationApi(token, formData, i18n.language);
    setIsSubmitting(false);

    if (!res.ok || !res.data) {
      showToast(res.message || t('portal:screens.VerifyPartnerScreen.requiredError'), 'error');
      return;
    }

    setState(res.data);
    await refreshSession();
    showToast(t('portal:screens.VerifyPartnerScreen.submitSuccess'), 'success');
  };

  const renderErr = (field: PartnerVerifyField) =>
    activeError?.field === field ? (
      <p className="mt-1 text-[12px] font-semibold text-rose-600">
        {t(activeError.message)}
      </p>
    ) : null;

  return (
    <PartnerShellLayout>
      <div className="space-y-5">
        <header className="border-b border-[#E2E8F0] pb-4 dark:border-[#293548]">
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {isAlreadyVerified
              ? t('portal:screens.VerifyPartnerScreen.verifiedUpdateTitle')
              : t('portal:screens.VerifyPartnerScreen.title')}
          </h1>
        </header>

        {state?.status === 'REJECTED' && state.rejectionReason && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300">
            {state.rejectionReason}
          </div>
        )}

        {isLocked && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-300">
            <AppIcon name="shield-check" size="sm" />
            <span>{t('portal:screens.VerifyPartnerScreen.lockedNotice')}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#0F4C81] border-t-transparent" />
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
            {!isAlreadyVerified && (
              <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 dark:border-[#293548] dark:bg-[#131C31]">
                <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('portal:screens.VerifyPartnerScreen.personalSection')}
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      ['firstName', firstName, setFirstName],
                      ['secondName', secondName, setSecondName],
                      ['thirdName', thirdName, setThirdName],
                      ['lastName', lastName, setLastName],
                    ] as const
                  ).map(([key, val, setter]) => (
                    <div key={key}>
                      <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                        {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                      </label>
                      <input
                        disabled={isLocked}
                        value={val}
                        onFocus={clearError}
                        onChange={(e) => setter(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                      />
                      {renderErr(key)}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                      {t('portal:screens.VerifyPartnerScreen.nationalityCode')}
                    </label>
                    <select
                      disabled={isLocked}
                      value={nationalityCode}
                      onFocus={clearError}
                      onChange={(e) => setNationalityCode(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                    >
                      {nationalities.map((n) => (
                        <option key={n.code} value={n.code}>
                          {i18n.language.startsWith('en') ? n.nameEn : n.nameAr}
                        </option>
                      ))}
                    </select>
                    {renderErr('nationalityCode')}
                  </div>

                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                      {t('portal:screens.VerifyPartnerScreen.idNumber')}
                    </label>
                    <input
                      dir="ltr"
                      disabled={isLocked}
                      value={idNumber}
                      onFocus={clearError}
                      onChange={(e) => setIdNumber(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                    />
                    {renderErr('idNumber')}
                  </div>

                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                      {t('portal:screens.VerifyPartnerScreen.idIssuingAuthority')}
                    </label>
                    <input
                      disabled={isLocked}
                      value={idIssuingAuthority}
                      onFocus={clearError}
                      onChange={(e) => setIdIssuingAuthority(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                    />
                    {renderErr('idIssuingAuthority')}
                  </div>

                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                      {t('portal:screens.VerifyPartnerScreen.placeOfBirth')}
                    </label>
                    <input
                      disabled={isLocked}
                      value={placeOfBirth}
                      onFocus={clearError}
                      onChange={(e) => setPlaceOfBirth(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                    />
                    {renderErr('placeOfBirth')}
                  </div>

                  {(
                    [
                      ['dateOfBirth', dateOfBirth, setDateOfBirth],
                      ['idIssueDate', idIssueDate, setIdIssueDate],
                      ['idExpiryDate', idExpiryDate, setIdExpiryDate],
                    ] as const
                  ).map(([key, val, setter]) => (
                    <div key={key}>
                      <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                        {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        disabled={isLocked}
                        value={val}
                        onFocus={clearError}
                        onChange={(e) => setter(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                      />
                      {renderErr(key)}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {(
                    [
                      ['idFront', setIdFront],
                      ['idBack', setIdBack],
                      ['selfieWithId', setSelfieWithId],
                    ] as const
                  ).map(([key, setter]) => (
                    <div key={key}>
                      <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                        {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isLocked}
                        onFocus={clearError}
                        onChange={(e) => setter(e.target.files?.[0] ?? null)}
                        className="block w-full text-[12px] text-[#475569]"
                      />
                      {renderErr(key)}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 dark:border-[#293548] dark:bg-[#131C31]">
              <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('portal:screens.VerifyPartnerScreen.companySection')}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.enterpriseName')}
                  </label>
                  <input
                    disabled={isLocked}
                    value={enterpriseName}
                    onFocus={clearError}
                    onChange={(e) => setEnterpriseName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                  />
                  {renderErr('enterpriseName')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.crNumber')}
                  </label>
                  <input
                    dir="ltr"
                    disabled={isLocked}
                    value={crNumber}
                    onFocus={clearError}
                    onChange={(e) => setCrNumber(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                  />
                  {renderErr('commercialRegistrationNumber')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.crExpiryDate')}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    disabled={isLocked}
                    value={crExpiryDate}
                    onFocus={clearError}
                    onChange={(e) => setCrExpiryDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                  />
                  {renderErr('crExpiryDate')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.transportLicenseNumber')}
                  </label>
                  <input
                    dir="ltr"
                    disabled={isLocked}
                    value={transportLicenseNumber}
                    onFocus={clearError}
                    onChange={(e) => setTransportLicenseNumber(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                  />
                  {renderErr('transportLicenseNumber')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.transportLicenseExpiryDate')}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    disabled={isLocked}
                    value={transportLicenseExpiryDate}
                    onFocus={clearError}
                    onChange={(e) => setTransportLicenseExpiryDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#334155] dark:bg-[#0B1120]"
                  />
                  {renderErr('transportLicenseExpiryDate')}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.crPdf')}
                  </label>
                  <input
                    type="file"
                    accept="application/pdf"
                    disabled={isLocked}
                    onFocus={clearError}
                    onChange={(e) => setCrPdf(e.target.files?.[0] ?? null)}
                    className="block w-full text-[12px] text-[#475569]"
                  />
                  {renderErr('crDoc')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.crFront')}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isLocked}
                    onFocus={clearError}
                    onChange={(e) => setCrFront(e.target.files?.[0] ?? null)}
                    className="block w-full text-[12px] text-[#475569]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.crBack')}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isLocked}
                    onFocus={clearError}
                    onChange={(e) => setCrBack(e.target.files?.[0] ?? null)}
                    className="block w-full text-[12px] text-[#475569]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.taxCard')}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={isLocked}
                    onFocus={clearError}
                    onChange={(e) => setTaxCard(e.target.files?.[0] ?? null)}
                    className="block w-full text-[12px] text-[#475569]"
                  />
                  {renderErr('taxCard')}
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                    {t('portal:screens.VerifyPartnerScreen.transportLicense')}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={isLocked}
                    onFocus={clearError}
                    onChange={(e) => setTransportLicense(e.target.files?.[0] ?? null)}
                    className="block w-full text-[12px] text-[#475569]"
                  />
                  {renderErr('transportLicense')}
                </div>
              </div>
            </section>

            {!isLocked && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#0F4C81] px-6 text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
                >
                  {isSubmitting
                    ? t('portal:screens.VerifyPartnerScreen.submittingBtn')
                    : t('portal:screens.VerifyPartnerScreen.submitBtn')}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </PartnerShellLayout>
  );
}
