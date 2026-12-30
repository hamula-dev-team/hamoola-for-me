import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  fetchActiveNationalitiesApi,
  fetchMyPartnerVerificationApi,
  fetchVerificationDocumentBlobApi,
  type MyPartnerVerificationDto,
  type NationalityCatalogDto,
  submitPartnerVerificationApi,
  type VerificationDocumentDto,
  type VerificationSectionDto,
} from '../../../shared/api/verificationApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { subscribePartnerSystemEvents } from '../../../shared/realtime/realtimeBus.ts';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import {
  getActivePartnerToken,
  useActiveWorkScope,
} from '../../../shared/session/sessionManager.ts';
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
  | 'companyRole'
  | 'enterpriseName'
  | 'commercialRegistrationNumber'
  | 'crExpiryDate'
  | 'transportLicenseNumber'
  | 'transportLicenseExpiryDate'
  | 'crDoc'
  | 'taxCard'
  | 'transportLicense';

type BadgeTone = 'approved' | 'expiringSoon' | 'expired' | 'rejected' | 'underReview' | 'notSubmitted';

function resolveBadgeStyle(tone: BadgeTone): string {
  switch (tone) {
    case 'approved':
      return 'border-success-border bg-success-soft text-success-strong';
    case 'expiringSoon':
      return 'border-warning-border bg-warning-soft text-warning-strong';
    case 'expired':
    case 'rejected':
      return 'border-danger-border bg-danger-soft text-danger-strong';
    case 'underReview':
      return 'border-info-border bg-info-soft text-info-strong';
    default:
      return 'border-line-subtle bg-surface-muted text-ink-secondary';
  }
}

function isAtLeast18YearsOld(dobIso: string): boolean {
  const dob = new Date(`${dobIso}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age >= 18;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function VerifyPartnerPage() {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const { refreshSession } = usePartnerSession();
  const { showToast } = useToast();
  const { activeError, showError, showApiError, dismissFieldError } =
    useSequentialFormError<PartnerVerifyField>();

  const [state, setState] = useState<MyPartnerVerificationDto | null>(null);
  const [nationalities, setNationalities] = useState<NationalityCatalogDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingPersonal, setEditingPersonal] = useState(false);
  const [editingCompany, setEditingCompany] = useState(false);

  // Preview state
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    blobUrl: string;
    mimeType: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);

  // Personal ID fields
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
  const [companyRole, setCompanyRole] = useState('TRANSPORT_PARTNER');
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

  const isVerifyDirty = Boolean(
    editingPersonal ||
      editingCompany ||
      idFront ||
      idBack ||
      selfieWithId ||
      crPdf ||
      crFront ||
      crBack ||
      taxCard ||
      transportLicense,
  );
  useActiveWorkScope(isVerifyDirty, 'partner-verify');

  const closePreview = useCallback(() => {
    setPreviewDoc((prev) => {
      if (prev?.blobUrl) {
        URL.revokeObjectURL(prev.blobUrl);
      }
      return null;
    });
  }, []);

  useEscapeLayer({
    active: Boolean(previewDoc),
    onDismiss: closePreview,
  });

  useEffect(() => {
    return () => {
      if (previewDoc?.blobUrl) {
        URL.revokeObjectURL(previewDoc.blobUrl);
      }
    };
  }, [previewDoc]);

  const hydrateFromDto = useCallback((d: MyPartnerVerificationDto) => {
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
      setCompanyRole(d.companyDraft.companyRole ?? 'TRANSPORT_PARTNER');
      setEnterpriseName(d.companyDraft.enterpriseName ?? '');
      setCrNumber(d.companyDraft.commercialRegistrationNumber ?? '');
      setCrExpiryDate(d.companyDraft.crExpiryDate ?? '');
      setTransportLicenseNumber(d.companyDraft.transportLicenseNumber ?? '');
      setTransportLicenseExpiryDate(
        d.companyDraft.transportLicenseExpiryDate ?? '',
      );
    }
  }, []);

  const loadVerification = useCallback(async () => {
    const token = getActivePartnerToken() ?? '';
    const [meRes, natRes] = await Promise.all([
      fetchMyPartnerVerificationApi(token, i18n.language),
      fetchActiveNationalitiesApi(i18n.language),
    ]);
    if (natRes.ok && natRes.data) {
      setNationalities(natRes.data);
    }
    if (meRes.ok && meRes.data) {
      hydrateFromDto(meRes.data);
    }
    setIsLoading(false);
  }, [hydrateFromDto, i18n.language]);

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
        hydrateFromDto(meRes.data);
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [hydrateFromDto, i18n.language]);

  useEffect(() => {
    const unsub = subscribePartnerSystemEvents((envelope) => {
      if (envelope.entity === 'VerificationRequest' && !isVerifyDirty) {
        void loadVerification();
      }
    });
    return unsub;
  }, [isVerifyDirty, loadVerification]);

  const sections = useMemo<VerificationSectionDto[]>(() => {
    if (state?.sections && state.sections.length > 0) {
      return state.sections;
    }
    const status = state?.status ?? 'NOT_SUBMITTED';
    const personalApproved = Boolean(state?.isAlreadyVerified);
    return [
      {
        sectionType: 'PERSONAL_ID',
        status: personalApproved ? 'APPROVED' : status,
        rejectionReason: state?.rejectionReason ?? null,
        submittedAt: state?.submittedAt ?? null,
        reviewedAt: state?.reviewedAt ?? null,
        canEdit: !state?.isLockedForReview && !personalApproved,
      },
      {
        sectionType: 'COMPANY',
        status,
        rejectionReason: state?.rejectionReason ?? null,
        submittedAt: state?.submittedAt ?? null,
        reviewedAt: state?.reviewedAt ?? null,
        canEdit: !state?.isLockedForReview && Boolean(state?.canEdit ?? true),
      },
      {
        sectionType: 'FINAL',
        status,
        rejectionReason: state?.rejectionReason ?? null,
        submittedAt: state?.submittedAt ?? null,
        reviewedAt: state?.reviewedAt ?? null,
        canEdit: false,
      },
    ];
  }, [state]);

  const personalSection = sections.find((s) => s.sectionType === 'PERSONAL_ID');
  const companySection = sections.find((s) => s.sectionType === 'COMPANY');

  const isLocked = Boolean(state?.isLockedForReview);
  const expiryStatus = state?.expiryStatus ?? 'VALID';
  const existingDocs = state?.documents ?? [];

  const getSectionBadgeTone = (section: VerificationSectionDto): BadgeTone => {
    if (section.status === 'SUBMITTED') return 'underReview';
    if (section.status === 'REJECTED') return 'rejected';
    if (section.status === 'APPROVED') {
      if (expiryStatus === 'EXPIRED') return 'expired';
      if (expiryStatus === 'EXPIRING_SOON') return 'expiringSoon';
      return 'approved';
    }
    return 'notSubmitted';
  };

  const canShowUpdateButton = (section: VerificationSectionDto): boolean => {
    if (isLocked) return false;
    if (section.sectionType === 'FINAL') return false;
    const tone = getSectionBadgeTone(section);
    return tone !== 'approved' && tone !== 'underReview';
  };

  const personalNeedsForm =
    !isLocked &&
    (editingPersonal ||
      (!state?.isAlreadyVerified &&
        personalSection?.status !== 'APPROVED'));

  const companyNeedsForm =
    !isLocked &&
    (editingCompany ||
      companySection?.status !== 'APPROVED' ||
      expiryStatus === 'EXPIRING_SOON' ||
      expiryStatus === 'EXPIRED');

  const hasExistingDoc = (docTypes: string[]) =>
    existingDocs.some((d) => docTypes.includes(d.documentType.toUpperCase()));

  const handlePreviewDocument = async (doc: VerificationDocumentDto) => {
    setPreviewLoadingId(doc.id);
    const token = getActivePartnerToken() ?? '';
    const res = await fetchVerificationDocumentBlobApi(doc.id, token);
    setPreviewLoadingId(null);
    if (!res.ok || !res.blobUrl) {
      showToast(t('portal:screens.VerifyPartnerScreen.previewError'), 'error');
      return;
    }
    setPreviewDoc({
      title: doc.documentType,
      blobUrl: res.blobUrl,
      mimeType: res.mimeType || doc.mimeType,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked || isSubmitting) return;

    const today = todayIsoDate();

    if (personalNeedsForm) {
      if (!firstName.trim()) return showError('firstName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!secondName.trim()) return showError('secondName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!thirdName.trim()) return showError('thirdName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!lastName.trim()) return showError('lastName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!nationalityCode.trim()) return showError('nationalityCode', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idNumber.trim()) return showError('idNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idIssuingAuthority.trim()) return showError('idIssuingAuthority', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!dateOfBirth) return showError('dateOfBirth', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!isAtLeast18YearsOld(dateOfBirth)) return showError('dateOfBirth', 'portal:screens.VerifyPartnerScreen.ageError');
      if (!idIssueDate) return showError('idIssueDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!idExpiryDate) return showError('idExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (idExpiryDate <= idIssueDate) return showError('idExpiryDate', 'portal:screens.VerifyPartnerScreen.dateOrderError');
      if (idExpiryDate <= today) return showError('idExpiryDate', 'portal:screens.VerifyPartnerScreen.expiredDateError');
      if (!placeOfBirth.trim()) return showError('placeOfBirth', 'portal:screens.VerifyPartnerScreen.requiredError');

      const hasExistingPersonalDocs =
        hasExistingDoc(['ID_FRONT']) &&
        hasExistingDoc(['ID_BACK']) &&
        hasExistingDoc(['SELFIE_WITH_ID']);
      if (!hasExistingPersonalDocs) {
        if (!idFront) return showError('idFront', 'portal:screens.VerifyPartnerScreen.requiredError');
        if (!idBack) return showError('idBack', 'portal:screens.VerifyPartnerScreen.requiredError');
        if (!selfieWithId) return showError('selfieWithId', 'portal:screens.VerifyPartnerScreen.requiredError');
      }
    }

    if (companyNeedsForm) {
      if (!enterpriseName.trim()) return showError('enterpriseName', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!crNumber.trim()) return showError('commercialRegistrationNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!crExpiryDate) return showError('crExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (crExpiryDate <= today) return showError('crExpiryDate', 'portal:screens.VerifyPartnerScreen.expiredDateError');
      if (!transportLicenseNumber.trim()) return showError('transportLicenseNumber', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (!transportLicenseExpiryDate) return showError('transportLicenseExpiryDate', 'portal:screens.VerifyPartnerScreen.requiredError');
      if (transportLicenseExpiryDate <= today) return showError('transportLicenseExpiryDate', 'portal:screens.VerifyPartnerScreen.expiredDateError');

      const hasExistingCr = hasExistingDoc(['CR_PDF']) || (hasExistingDoc(['CR_FRONT']) && hasExistingDoc(['CR_BACK']));
      if (!hasExistingCr && !crPdf && (!crFront || !crBack)) {
        return showError('crDoc', 'portal:screens.VerifyPartnerScreen.requiredError');
      }
      if (!hasExistingDoc(['TAX_CARD']) && !taxCard) {
        return showError('taxCard', 'portal:screens.VerifyPartnerScreen.requiredError');
      }
      if (!hasExistingDoc(['TRANSPORT_LICENSE']) && !transportLicense) {
        return showError('transportLicense', 'portal:screens.VerifyPartnerScreen.requiredError');
      }
    }

    const formData = new FormData();
    if (personalNeedsForm) {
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

    formData.append('companyRole', companyRole);
    formData.append('enterpriseName', enterpriseName.trim());
    formData.append('commercialRegistrationNumber', crNumber.trim());
    formData.append('crExpiryDate', crExpiryDate);
    formData.append('transportLicenseNumber', transportLicenseNumber.trim());
    formData.append('transportLicenseExpiryDate', transportLicenseExpiryDate);
    if (crPdf) formData.append('crPdf', crPdf);
    if (crFront) formData.append('crFront', crFront);
    if (crBack) formData.append('crBack', crBack);
    if (taxCard) formData.append('taxCard', taxCard);
    if (transportLicense) formData.append('transportLicense', transportLicense);

    setIsSubmitting(true);
    const token = getActivePartnerToken() ?? '';
    const res = await submitPartnerVerificationApi(token, formData, i18n.language);
    setIsSubmitting(false);

    if (!res.ok || !res.data) {
      showApiError('enterpriseName', res.message, res.fallbackKey);
      showToast(res.message || t('portal:screens.VerifyPartnerScreen.requiredError'), 'error');
      return;
    }

    hydrateFromDto(res.data);
    setEditingPersonal(false);
    setEditingCompany(false);
    setIdFront(null);
    setIdBack(null);
    setSelfieWithId(null);
    setCrPdf(null);
    setCrFront(null);
    setCrBack(null);
    setTaxCard(null);
    setTransportLicense(null);
    await refreshSession();
    showToast(t('portal:screens.VerifyPartnerScreen.submitSuccess'), 'success');
  };

  const renderErr = (field: PartnerVerifyField) =>
    activeError?.field === field ? (
      <p className="mt-1 text-[12px] font-semibold text-danger-strong">
        {t(activeError.message)}
      </p>
    ) : null;

  return (
    <PartnerShellLayout>
      <div className="space-y-5">
        <header className="border-b border-line-subtle pb-4">
          <h1 className="text-[22px] font-extrabold text-ink">
            {state?.isAlreadyVerified
              ? t('portal:screens.VerifyPartnerScreen.verifiedUpdateTitle')
              : t('portal:screens.VerifyPartnerScreen.title')}
          </h1>
        </header>

        {/* Redesigned Section Status Overview */}
        {!isLoading && (
          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {sections.map((section) => {
              const tone = getSectionBadgeTone(section);
              const showUpdate = canShowUpdateButton(section);
              const isEditingThis =
                (section.sectionType === 'PERSONAL_ID' && editingPersonal) ||
                (section.sectionType === 'COMPANY' && editingCompany);

              return (
                <div
                  key={section.sectionType}
                  className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-4 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-[14px] font-extrabold text-ink">
                        {t(
                          `portal:screens.VerifyPartnerScreen.sections.${section.sectionType}`,
                          section.sectionType,
                        )}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${resolveBadgeStyle(tone)}`}
                      >
                        {t(`portal:screens.VerifyPartnerScreen.badges.${tone}`)}
                      </span>
                    </div>

                    {section.status === 'REJECTED' && section.rejectionReason && (
                      <p className="mt-2 rounded-lg border border-danger-border bg-danger-soft px-2.5 py-1.5 text-[12px] font-semibold text-danger-strong">
                        {section.rejectionReason}
                      </p>
                    )}

                    {tone === 'approved' && (
                      <p className="mt-2 text-[12px] text-ink-muted">
                        {t('portal:screens.VerifyPartnerScreen.approvedLockedHint')}
                      </p>
                    )}
                  </div>

                  {showUpdate && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (section.sectionType === 'PERSONAL_ID') {
                            setEditingPersonal((prev) => !prev);
                          } else if (section.sectionType === 'COMPANY') {
                            setEditingCompany((prev) => !prev);
                          }
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:opacity-90"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>
                          {isEditingThis
                            ? t('portal:screens.VerifyPartnerScreen.cancelEditBtn')
                            : t('portal:screens.VerifyPartnerScreen.updateDocumentBtn')}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {state?.status === 'REJECTED' && state.rejectionReason && (
          <div className="rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-strong">
            {state.rejectionReason}
          </div>
        )}

        {isLocked && (
          <div className="flex items-center gap-2 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-[13px] font-semibold text-warning-strong">
            <AppIcon name="shield-check" size="sm" />
            <span>{t('portal:screens.VerifyPartnerScreen.lockedNotice')}</span>
          </div>
        )}

        {/* Uploaded Documents with Authenticated Stream Preview */}
        {!isLoading && existingDocs.length > 0 && (
          <section className="rounded-2xl border border-line-subtle bg-surface p-5 shadow-2xs">
            <h2 className="text-[15px] font-extrabold text-ink">
              {t('portal:screens.VerifyPartnerScreen.uploadedDocumentsTitle')}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {existingDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-subtle px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-bold text-ink">
                      {doc.documentType}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={previewLoadingId === doc.id}
                    onClick={() => void handlePreviewDocument(doc)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-primary-border bg-primary-soft px-2.5 text-[12px] font-bold text-primary-text hover:opacity-90 disabled:opacity-60"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>
                      {t('portal:screens.VerifyPartnerScreen.previewDocumentBtn')}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : (
          (personalNeedsForm || companyNeedsForm) && (
            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
              {personalNeedsForm && (
                <section className="space-y-4 rounded-2xl border border-line-subtle bg-surface p-6">
                  <h2 className="text-[16px] font-bold text-ink">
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
                        <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                          {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                        </label>
                        <input
                          disabled={isLocked}
                          value={val}
                          onFocus={() => dismissFieldError(key)}
                          onChange={(e) => {
                            dismissFieldError(key);
                            setter(e.target.value);
                          }}
                          className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                        />
                        {renderErr(key)}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.nationalityCode')}
                      </label>
                      <select
                        disabled={isLocked}
                        value={nationalityCode}
                        onFocus={() => dismissFieldError('nationalityCode')}
                        onChange={(e) => {
                          dismissFieldError('nationalityCode');
                          setNationalityCode(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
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
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.idNumber')}
                      </label>
                      <input
                        dir="ltr"
                        disabled={isLocked}
                        value={idNumber}
                        onFocus={() => dismissFieldError('idNumber')}
                        onChange={(e) => {
                          dismissFieldError('idNumber');
                          setIdNumber(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('idNumber')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.idIssuingAuthority')}
                      </label>
                      <input
                        disabled={isLocked}
                        value={idIssuingAuthority}
                        onFocus={() => dismissFieldError('idIssuingAuthority')}
                        onChange={(e) => {
                          dismissFieldError('idIssuingAuthority');
                          setIdIssuingAuthority(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('idIssuingAuthority')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.placeOfBirth')}
                      </label>
                      <input
                        disabled={isLocked}
                        value={placeOfBirth}
                        onFocus={() => dismissFieldError('placeOfBirth')}
                        onChange={(e) => {
                          dismissFieldError('placeOfBirth');
                          setPlaceOfBirth(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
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
                        <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                          {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                        </label>
                        <input
                          type="date"
                          dir="ltr"
                          disabled={isLocked}
                          value={val}
                          onFocus={() => dismissFieldError(key)}
                          onChange={(e) => {
                            dismissFieldError(key);
                            setter(e.target.value);
                          }}
                          className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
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
                        <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                          {t(`portal:screens.VerifyPartnerScreen.${key}`)}
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isLocked}
                          onFocus={() => dismissFieldError(key)}
                          onChange={(e) => {
                            dismissFieldError(key);
                            setter(e.target.files?.[0] ?? null);
                          }}
                          className="block w-full text-[12px] text-ink-secondary"
                        />
                        {renderErr(key)}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {companyNeedsForm && (
                <section className="space-y-4 rounded-2xl border border-line-subtle bg-surface p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[16px] font-bold text-ink">
                      {t('portal:screens.VerifyPartnerScreen.companySection')}
                    </h2>
                    {existingDocs.length > 0 && (
                      <span className="text-[12px] font-semibold text-ink-muted">
                        {t('portal:screens.VerifyPartnerScreen.noUploadNeededHint')}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.companyRole')}
                      </label>
                      <select
                        disabled={isLocked}
                        value={companyRole}
                        onFocus={() => dismissFieldError('companyRole')}
                        onChange={(e) => {
                          dismissFieldError('companyRole');
                          setCompanyRole(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      >
                        <option value="TRANSPORT_PARTNER">
                          {t('portal:screens.VerifyPartnerScreen.companyRoleOptions.TRANSPORT_PARTNER')}
                        </option>
                        <option value="OWNER">
                          {t('portal:screens.VerifyPartnerScreen.companyRoleOptions.OWNER')}
                        </option>
                        <option value="AUTHORIZED_MANAGER">
                          {t('portal:screens.VerifyPartnerScreen.companyRoleOptions.AUTHORIZED_MANAGER')}
                        </option>
                      </select>
                      {renderErr('companyRole')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.enterpriseName')}
                      </label>
                      <input
                        disabled={isLocked}
                        value={enterpriseName}
                        onFocus={() => dismissFieldError('enterpriseName')}
                        onChange={(e) => {
                          dismissFieldError('enterpriseName');
                          setEnterpriseName(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('enterpriseName')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.crNumber')}
                      </label>
                      <input
                        dir="ltr"
                        disabled={isLocked}
                        value={crNumber}
                        onFocus={() => dismissFieldError('commercialRegistrationNumber')}
                        onChange={(e) => {
                          dismissFieldError('commercialRegistrationNumber');
                          setCrNumber(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('commercialRegistrationNumber')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.crExpiryDate')}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        disabled={isLocked}
                        value={crExpiryDate}
                        onFocus={() => dismissFieldError('crExpiryDate')}
                        onChange={(e) => {
                          dismissFieldError('crExpiryDate');
                          setCrExpiryDate(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('crExpiryDate')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.transportLicenseNumber')}
                      </label>
                      <input
                        dir="ltr"
                        disabled={isLocked}
                        value={transportLicenseNumber}
                        onFocus={() => dismissFieldError('transportLicenseNumber')}
                        onChange={(e) => {
                          dismissFieldError('transportLicenseNumber');
                          setTransportLicenseNumber(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('transportLicenseNumber')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.transportLicenseExpiryDate')}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        disabled={isLocked}
                        value={transportLicenseExpiryDate}
                        onFocus={() => dismissFieldError('transportLicenseExpiryDate')}
                        onChange={(e) => {
                          dismissFieldError('transportLicenseExpiryDate');
                          setTransportLicenseExpiryDate(e.target.value);
                        }}
                        className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                      />
                      {renderErr('transportLicenseExpiryDate')}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.crPdf')}
                      </label>
                      <input
                        type="file"
                        accept="application/pdf"
                        disabled={isLocked}
                        onFocus={() => dismissFieldError('crDoc')}
                        onChange={(e) => {
                          dismissFieldError('crDoc');
                          setCrPdf(e.target.files?.[0] ?? null);
                        }}
                        className="block w-full text-[12px] text-ink-secondary"
                      />
                      {renderErr('crDoc')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.crFront')}
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isLocked}
                        onFocus={() => dismissFieldError('crDoc')}
                        onChange={(e) => {
                          dismissFieldError('crDoc');
                          setCrFront(e.target.files?.[0] ?? null);
                        }}
                        className="block w-full text-[12px] text-ink-secondary"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.crBack')}
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isLocked}
                        onFocus={() => dismissFieldError('crDoc')}
                        onChange={(e) => {
                          dismissFieldError('crDoc');
                          setCrBack(e.target.files?.[0] ?? null);
                        }}
                        className="block w-full text-[12px] text-ink-secondary"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.taxCard')}
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={isLocked}
                        onFocus={() => dismissFieldError('taxCard')}
                        onChange={(e) => {
                          dismissFieldError('taxCard');
                          setTaxCard(e.target.files?.[0] ?? null);
                        }}
                        className="block w-full text-[12px] text-ink-secondary"
                      />
                      {renderErr('taxCard')}
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                        {t('portal:screens.VerifyPartnerScreen.transportLicense')}
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={isLocked}
                        onFocus={() => dismissFieldError('transportLicense')}
                        onChange={(e) => {
                          dismissFieldError('transportLicense');
                          setTransportLicense(e.target.files?.[0] ?? null);
                        }}
                        className="block w-full text-[12px] text-ink-secondary"
                      />
                      {renderErr('transportLicense')}
                    </div>
                  </div>
                </section>
              )}

              <button
                type="submit"
                disabled={isLocked || isSubmitting}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                {isSubmitting
                  ? t('portal:screens.VerifyPartnerScreen.submittingBtn')
                  : t('portal:screens.VerifyPartnerScreen.submitBtn')}
              </button>
            </form>
          )
        )}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
          onClick={closePreview}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line-subtle px-5 py-3.5">
              <h3 className="text-[15px] font-extrabold text-ink">
                {previewDoc.title}
              </h3>
              <button
                type="button"
                onClick={closePreview}
                aria-label={t('common:actions.close')}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-hover hover:text-ink"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-canvas p-4">
              {previewDoc.mimeType.includes('pdf') ? (
                <iframe
                  title={previewDoc.title}
                  src={previewDoc.blobUrl}
                  className="h-[70vh] w-full rounded-xl border border-line-subtle"
                />
              ) : (
                <img
                  src={previewDoc.blobUrl}
                  alt={previewDoc.title}
                  className="mx-auto max-h-[70vh] rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </PartnerShellLayout>
  );
}
