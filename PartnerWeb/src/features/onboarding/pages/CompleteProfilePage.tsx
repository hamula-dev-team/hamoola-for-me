import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { translateBackendFieldKey, type TransportPartnerType } from '@hamoola/web-core'
import { useAuth } from '../../../core/auth/AuthContext'
import type {
  DraftDocumentViewDto,
  PersonalIdentityDraftData,
  UserProfileDraftViewDto,
} from '../../../core/api/types'
import {
  officeOnboardingService,
  type TransportLicenseAuthorityOption,
  type TransportOfficeActivityKind,
  type TransportOfficeFoundationDraftData,
  type TransportOfficeFoundationDraftView,
  type TransportOfficeLicenseDraftData,
  type TransportOfficeLicenseDraftView,
} from '../services/officeOnboardingService'
import {
  COMPANY_PARTNER_ACTIVITIES,
  OFFICE_PARTNER_ACTIVITIES,
  partnerOnboardingService,
  type CompanyLegalFormOption,
  type TransportPartnerFoundationDraftDto,
  type TransportPartnerLicenseDraftDto,
  type UnifiedPartnerActivityKind,
} from '../services/partnerOnboardingService'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { DraftDocumentSlot } from '../components/DraftDocumentSlot'
import {
  OnboardingStepper,
  type OnboardingStepKey,
  type StepIndicatorItem,
} from '../components/OnboardingStepper'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Save,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react'
import { cn } from '../../../shared/utils/cn'

type WizardStep = 1 | 2 | 3

export const CompleteProfilePage: React.FC = () => {
  const { user, partnerType, refreshCurrentUser, setTransportPartnerType, deferVerification } = useAuth()
  const navigate = useNavigate()

  const isLegacyOffice = user?.accountType === 'TransportOffice'
  const effectivePartnerType: TransportPartnerType =
    partnerType ?? (isLegacyOffice ? 'Office' : 'Company')
  const isCompany = effectivePartnerType === 'Company'

  const [currentStep, setCurrentStep] = useState<WizardStep>(1)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [identityDraft, setIdentityDraft] = useState<UserProfileDraftViewDto | null>(null)
  const [legalForms, setLegalForms] = useState<CompanyLegalFormOption[]>([])
  const [authorities, setAuthorities] = useState<TransportLicenseAuthorityOption[]>([])

  // Unified TransportPartner drafts
  const [partnerFoundation, setPartnerFoundation] = useState<TransportPartnerFoundationDraftDto | null>(null)
  const [partnerLicenses, setPartnerLicenses] = useState<TransportPartnerLicenseDraftDto[]>([])

  // Legacy Office drafts (compat when user.accountType === 'TransportOffice')
  const [legacyFoundation, setLegacyFoundation] = useState<TransportOfficeFoundationDraftView | null>(null)
  const [legacyLicense, setLegacyLicense] = useState<TransportOfficeLicenseDraftView | null>(null)

  // Stage 1: Personal Identity
  const [identityForm, setIdentityForm] = useState<PersonalIdentityDraftData>({
    firstName: '',
    fatherName: '',
    grandfatherName: '',
    familyName: '',
    identityType: 'NationalIdCard',
    nationality: 'Yemeni',
    nationalId: '',
    issuingAuthority: '',
    issueDate: '',
    expiryDate: '',
    placeOfBirth: '',
    dateOfBirth: '',
  })

  // Stage 2: Foundation
  const [foundationForm, setFoundationForm] = useState<TransportOfficeFoundationDraftData & {
    entityNameEn?: string | null
    taxNumber?: string | null
    foundationDocumentId?: string | null
    commercialRegistryDocumentId?: string | null
  }>({
    legalEntityName: '',
    entityNameEn: '',
    commercialRegistrationNumber: '',
    registeredCommercialActivitiesText: '',
    commercialIssuingOffice: '',
    commercialRegistrationDate: '',
    commercialRenewalOrExpiryDate: '',
    taxNumber: '',
    entityLegalNature: 'SoleProprietorship',
    legalFormCode: '',
    formationDocumentNumber: '',
    formationDate: '',
    representativeCapacity: 'مفوض',
    representationBasis: 'CompanyDocuments',
    chamberMembershipNumber: '',
    chamberIssuingAuthority: '',
    chamberCardExpiryDate: '',
    foundationDocumentId: null,
    commercialRegistryDocumentId: null,
  })
  const [selectedActivities, setSelectedActivities] = useState<UnifiedPartnerActivityKind[]>([])

  // Stage 3: Activity License
  const defaultActivity: UnifiedPartnerActivityKind = isCompany ? 'GeneralFreight' : 'CargoTransportOffice'
  const [activityKind, setActivityKind] = useState<UnifiedPartnerActivityKind>(defaultActivity)
  const [licenseDocId, setLicenseDocId] = useState<string | null>(null)
  const [licenseForm, setLicenseForm] = useState<Omit<TransportOfficeLicenseDraftData, 'activityKind'>>({
    transportLicenseNumber: '',
    issuingAuthorityId: '',
    isOtherIssuingAuthority: false,
    customIssuingAuthorityName: '',
    licenseGovernorateCode: '',
    licensedEntityName: '',
    licensedActivityText: '',
    licenseIssueDate: '',
    licenseExpiryDate: '',
  })

  useEffect(() => {
    const allowedIds = (isCompany ? COMPANY_PARTNER_ACTIVITIES : OFFICE_PARTNER_ACTIVITIES).map((a) => a.id)
    if (!allowedIds.includes(activityKind)) {
      setActivityKind(allowedIds[0])
    }
  }, [isCompany, activityKind])

  const loadAllDrafts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [idRes, formsRes, authsRes] = await Promise.allSettled([
        partnerOnboardingService.getIdentityDraft(),
        partnerOnboardingService.getLegalForms(),
        partnerOnboardingService.getLicenseAuthorities(),
      ])

      if (formsRes.status === 'fulfilled') setLegalForms(formsRes.value)
      if (authsRes.status === 'fulfilled') setAuthorities(authsRes.value)

      if (idRes.status === 'fulfilled') {
        const d = idRes.value
        setIdentityDraft(d)
        const src = d.identityData || d.commonIdentity
        if (src) {
          setIdentityForm({
            firstName: src.firstName || '',
            fatherName: src.fatherName || '',
            grandfatherName: src.grandfatherName || '',
            familyName: src.familyName || '',
            identityType: src.identityType || 'NationalIdCard',
            nationality: src.nationality || 'Yemeni',
            nationalId: src.nationalId || '',
            issuingAuthority: src.issuingAuthority || '',
            issueDate: src.issueDate || '',
            expiryDate: src.expiryDate || '',
            placeOfBirth: src.placeOfBirth || '',
            dateOfBirth: src.dateOfBirth || '',
          })
        }
      }

      if (isLegacyOffice) {
        const officeAct: TransportOfficeActivityKind =
          activityKind === 'CargoTransportAgency' ? 'CargoTransportAgency' : 'CargoTransportOffice'
        const [fRes, lRes] = await Promise.allSettled([
          officeOnboardingService.getFoundationDraft(),
          officeOnboardingService.getLicenseDraft(officeAct),
        ])
        if (fRes.status === 'fulfilled') {
          const fd = fRes.value
          setLegacyFoundation(fd)
          if (fd.foundation) {
            setFoundationForm((prev) => ({ ...prev, ...fd.foundation }))
          }
        }
        if (lRes.status === 'fulfilled') {
          const ld = lRes.value
          setLegacyLicense(ld)
          if (ld.license) {
            setLicenseForm({
              transportLicenseNumber: ld.license.transportLicenseNumber || '',
              issuingAuthorityId: ld.license.issuingAuthorityId || '',
              isOtherIssuingAuthority: ld.license.isOtherIssuingAuthority ?? false,
              customIssuingAuthorityName: ld.license.customIssuingAuthorityName || '',
              licenseGovernorateCode: ld.license.licenseGovernorateCode || '',
              licensedEntityName: ld.license.licensedEntityName || '',
              licensedActivityText: ld.license.licensedActivityText || '',
              licenseIssueDate: ld.license.licenseIssueDate || '',
              licenseExpiryDate: ld.license.licenseExpiryDate || '',
            })
          }
        }
      } else {
        const [fRes, lRes] = await Promise.allSettled([
          partnerOnboardingService.getPartnerFoundationDraft(),
          partnerOnboardingService.getPartnerLicenseDrafts(),
        ])
        if (fRes.status === 'fulfilled') {
          const pf = fRes.value
          setPartnerFoundation(pf)
          setFoundationForm((prev) => ({
            ...prev,
            legalEntityName: pf.legalEntityName || '',
            entityNameEn: pf.entityNameEn || '',
            commercialRegistrationNumber: pf.commercialRegistrationNumber || '',
            commercialIssuingOffice: pf.commercialIssuingOffice || '',
            commercialRegistrationDate: pf.commercialRegistrationDate || '',
            commercialRenewalOrExpiryDate: pf.commercialRenewalOrExpiryDate || '',
            taxNumber: pf.taxNumber || '',
            legalFormCode: pf.legalFormCode || '',
            formationDocumentNumber: pf.formationDocumentNumber || '',
            formationDate: pf.formationDate || '',
            foundationDocumentId: pf.foundationDocumentId || null,
            commercialRegistryDocumentId: pf.commercialRegistryDocumentId || null,
          }))
          setSelectedActivities((pf.selectedActivityKinds || []) as UnifiedPartnerActivityKind[])
        }
        if (lRes.status === 'fulfilled') {
          setPartnerLicenses(lRes.value)
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات التوثيق.')
    } finally {
      setIsLoading(false)
    }
  }, [activityKind, isLegacyOffice])

  useEffect(() => {
    void loadAllDrafts()
  }, [loadAllDrafts])

  useEffect(() => {
    if (isLegacyOffice) return
    const matching = partnerLicenses.find((l) => l.activityKind === activityKind)
    setLicenseForm((prev) => ({
      ...prev,
      transportLicenseNumber: matching?.licenseNumber || '',
      customIssuingAuthorityName: matching?.issuingAuthority || '',
      isOtherIssuingAuthority: Boolean(matching?.issuingAuthority),
      licenseIssueDate: matching?.issueDate || '',
      licenseExpiryDate: matching?.expiryDate || '',
    }))
    setLicenseDocId(matching?.licenseDocumentId || null)
  }, [activityKind, isLegacyOffice, partnerLicenses])

  const findDoc = (docs: DraftDocumentViewDto[] | undefined, docType: string) =>
    docs?.find((d) => d.documentType.toLowerCase() === docType.toLowerCase()) || null

  const identityLocked =
    identityDraft?.draftStatus === 'Submitted' ||
    identityDraft?.draftStatus === 'UnderReview' ||
    identityDraft?.draftStatus === 'Approved'

  const foundationLocked = isLegacyOffice
    ? legacyFoundation?.draftStatus === 'Submitted' ||
      legacyFoundation?.draftStatus === 'UnderReview' ||
      legacyFoundation?.isFoundationApproved === true
    : partnerFoundation?.status === 'Submitted' || partnerFoundation?.status === 'Approved'

  const activeLicenseDraft = !isLegacyOffice
    ? partnerLicenses.find((l) => l.activityKind === activityKind) || null
    : null

  const licenseLocked = isLegacyOffice
    ? legacyLicense?.draftStatus === 'Submitted' ||
      legacyLicense?.draftStatus === 'UnderReview' ||
      legacyLicense?.currentAuthorizationStatus === 'Approved'
    : activeLicenseDraft?.status === 'Submitted' || activeLicenseDraft?.status === 'Approved'

  const handleSaveIdentity = async () => {
    if (!identityDraft || identityLocked) return
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const updated = await partnerOnboardingService.saveIdentityDraft(identityDraft.editVersion, {
        ...identityForm,
        issueDate: identityForm.issueDate || null,
        expiryDate: identityForm.expiryDate || null,
        dateOfBirth: identityForm.dateOfBirth || null,
      })
      setIdentityDraft(updated)
      await refreshCurrentUser()
      setSuccessMsg('تم حفظ مسودة الهوية الشخصية.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات الهوية.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveFoundation = async () => {
    if (foundationLocked) return
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    try {
      if (isLegacyOffice && legacyFoundation) {
        const updated = await officeOnboardingService.saveFoundationDraft(
          legacyFoundation.editVersion,
          foundationForm
        )
        setLegacyFoundation(updated)
      } else {
        const updated = await partnerOnboardingService.savePartnerFoundationDraft({
          partnerType: effectivePartnerType,
          legalEntityName: foundationForm.legalEntityName || null,
          entityNameEn: foundationForm.entityNameEn || null,
          commercialRegistrationNumber: foundationForm.commercialRegistrationNumber || null,
          commercialIssuingOffice: foundationForm.commercialIssuingOffice || null,
          commercialRegistrationDate: foundationForm.commercialRegistrationDate || null,
          commercialRenewalOrExpiryDate: foundationForm.commercialRenewalOrExpiryDate || null,
          taxNumber: foundationForm.taxNumber || null,
          legalFormCode: foundationForm.legalFormCode || null,
          formationDocumentNumber: foundationForm.formationDocumentNumber || null,
          formationDate: foundationForm.formationDate || null,
          foundationDocumentId: foundationForm.foundationDocumentId || null,
          commercialRegistryDocumentId: foundationForm.commercialRegistryDocumentId || null,
          selectedActivityKinds: selectedActivities.length > 0 ? selectedActivities : null,
        })
        setPartnerFoundation(updated)
      }
      await refreshCurrentUser()
      setSuccessMsg('تم حفظ مسودة التأسيس والسجل التجاري.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات التأسيس.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveLicense = async () => {
    if (licenseLocked) return
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    try {
      if (isLegacyOffice && legacyLicense) {
        const officeAct: TransportOfficeActivityKind =
          activityKind === 'CargoTransportAgency' ? 'CargoTransportAgency' : 'CargoTransportOffice'
        const updated = await officeOnboardingService.saveLicenseDraft(
          officeAct,
          legacyLicense.editVersion,
          {
            ...licenseForm,
            issuingAuthorityId: licenseForm.isOtherIssuingAuthority
              ? null
              : licenseForm.issuingAuthorityId || null,
            licenseIssueDate: licenseForm.licenseIssueDate || null,
            licenseExpiryDate: licenseForm.licenseExpiryDate || null,
          }
        )
        setLegacyLicense(updated)
      } else {
        const selectedAuthorityName =
          authorities.find((a) => a.id === licenseForm.issuingAuthorityId)?.arabicName ||
          authorities.find((a) => a.id === licenseForm.issuingAuthorityId)?.nameAr ||
          licenseForm.customIssuingAuthorityName
        const updated = await partnerOnboardingService.savePartnerLicenseDraft({
          activityKind,
          licenseNumber: licenseForm.transportLicenseNumber || null,
          issuingAuthority: selectedAuthorityName || null,
          issueDate: licenseForm.licenseIssueDate || null,
          expiryDate: licenseForm.licenseExpiryDate || null,
          licenseDocumentId: licenseDocId,
        })
        setPartnerLicenses((prev) => {
          const filtered = prev.filter((item) => item.activityKind !== updated.activityKind)
          return [...filtered, updated]
        })
      }
      setSuccessMsg('تم حفظ مسودة ترخيص النشاط.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات الترخيص.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveCurrent = async () => {
    if (currentStep === 1) await handleSaveIdentity()
    else if (currentStep === 2) await handleSaveFoundation()
    else await handleSaveLicense()
  }

  const stepItems: StepIndicatorItem[] = [
    {
      key: 'owner',
      number: 1,
      label: 'الهوية الشخصية',
      isComplete: identityDraft?.draftStatus === 'Approved',
    },
    {
      key: 'commercial',
      number: 2,
      label: isCompany ? 'تأسيس الشركة' : 'تأسيس المكتب',
      isComplete: isLegacyOffice
        ? legacyFoundation?.isFoundationApproved
        : partnerFoundation?.status === 'Approved',
    },
    {
      key: 'license',
      number: 3,
      label: 'تراخيص النشاط',
      isComplete: isLegacyOffice
        ? legacyLicense?.currentAuthorizationStatus === 'Approved'
        : partnerLicenses.some((l) => l.status === 'Approved'),
    },
    { key: 'review', number: 4, label: 'المراجعة والإرسال' },
  ]

  const activeStepKey: OnboardingStepKey =
    currentStep === 1 ? 'owner' : currentStep === 2 ? 'commercial' : 'license'

  const availableActivities = isCompany ? COMPANY_PARTNER_ACTIVITIES : OFFICE_PARTNER_ACTIVITIES

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A]">
              معالج توثيق شريك النقل ({isCompany ? 'شركة نقل' : 'مكتب نقل'})
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              استكمل الهوية الشخصية، بيانات التأسيس والسجل التجاري، وتراخيص النشاط وفق تصنيف PartnerType.
            </p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border',
              isCompany
                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
            )}
          >
            {isCompany ? <Truck className="w-3.5 h-3.5" /> : <Building2 className="w-3.5 h-3.5" />}
            <span>{isCompany ? 'PartnerType: Company' : 'PartnerType: Office'}</span>
          </span>
        </div>

        <OnboardingStepper
          activeStep={activeStepKey}
          steps={stepItems}
          onStepClick={(key) => {
            if (key === 'owner') setCurrentStep(1)
            else if (key === 'commercial') setCurrentStep(2)
            else if (key === 'license') setCurrentStep(3)
            else navigate('/onboarding/review-submit')
          }}
        />

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#EF4444]" />
            <span className="font-semibold">{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-2 text-xs text-[#065F46] font-bold"
          >
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <HamoolaCard className="p-5 sm:p-8 shadow-sm border-[#E2E8F0] bg-white">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#64748B]">جاري تحميل بيانات التوثيق...</div>
          ) : (
            <>
              {currentStep === 1 && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">الهوية الشخصية للمفوض</h2>
                        <p className="text-xs text-[#64748B]">المرحلة الأولى من التوثيق</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <HamoolaInput label="الاسم الأول *" disabled={identityLocked} value={identityForm.firstName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, firstName: e.target.value }))} />
                    <HamoolaInput label="اسم الأب *" disabled={identityLocked} value={identityForm.fatherName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, fatherName: e.target.value }))} />
                    <HamoolaInput label="اسم الجد *" disabled={identityLocked} value={identityForm.grandfatherName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, grandfatherName: e.target.value }))} />
                    <HamoolaInput label="اللقب *" disabled={identityLocked} value={identityForm.familyName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, familyName: e.target.value }))} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">نوع الوثيقة</label>
                      <select
                        disabled={identityLocked}
                        value={identityForm.identityType || 'NationalIdCard'}
                        onChange={(e) => setIdentityForm((p) => ({ ...p, identityType: e.target.value }))}
                        className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm text-[#0F172A] bg-white"
                      >
                        <option value="NationalIdCard">بطاقة شخصية</option>
                        <option value="Passport">جواز سفر</option>
                      </select>
                    </div>
                    <HamoolaInput label="رقم الهوية *" dir="ltr" className="text-left font-mono" disabled={identityLocked} value={identityForm.nationalId || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, nationalId: e.target.value }))} />
                    <HamoolaInput label="جهة الإصدار *" disabled={identityLocked} value={identityForm.issuingAuthority || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, issuingAuthority: e.target.value }))} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <HamoolaInput label="مكان الميلاد *" disabled={identityLocked} value={identityForm.placeOfBirth || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, placeOfBirth: e.target.value }))} />
                    <HamoolaInput label="تاريخ الميلاد *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.dateOfBirth || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, dateOfBirth: e.target.value }))} />
                    <HamoolaInput label="تاريخ الإصدار *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.issueDate || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, issueDate: e.target.value }))} />
                    <HamoolaInput label="تاريخ الانتهاء *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.expiryDate || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, expiryDate: e.target.value }))} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                    {(['PersonalPhoto', 'IdentityFront', 'IdentityBack', 'IdentitySelfie'] as const).map((docType) => (
                      <DraftDocumentSlot
                        key={docType}
                        title={translateBackendFieldKey(docType)}
                        required
                        disabled={identityLocked || !identityDraft}
                        currentDocument={findDoc(identityDraft?.documents, docType)}
                        accept="image/jpeg,image/png"
                        onUpload={async (file) => {
                          if (!identityDraft) return
                          await partnerOnboardingService.uploadIdentityDoc(docType, identityDraft.editVersion, file)
                          setIdentityDraft(await partnerOnboardingService.getIdentityDraft())
                        }}
                        onDelete={async (docId) => {
                          if (!identityDraft) return
                          await partnerOnboardingService.deleteIdentityDoc(docId, identityDraft.editVersion)
                          setIdentityDraft(await partnerOnboardingService.getIdentityDraft())
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">
                          {isCompany ? 'بيانات تأسيس شركة النقل' : 'بيانات تأسيس مكتب النقل'}
                        </h2>
                        <p className="text-xs text-[#64748B]">الاسم التجاري، السجل، الشكل القانوني، والأنشطة</p>
                      </div>
                    </div>

                    {!isLegacyOffice && !foundationLocked && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await setTransportPartnerType('Company')
                            setSelectedActivities([])
                          }}
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer',
                            isCompany
                              ? 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]'
                              : 'bg-white text-[#475569] border-[#CBD5E1]'
                          )}
                        >
                          شركة نقل (Company)
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await setTransportPartnerType('Office')
                            setSelectedActivities([])
                          }}
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer',
                            !isCompany
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]'
                              : 'bg-white text-[#475569] border-[#CBD5E1]'
                          )}
                        >
                          مكتب نقل (Office)
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <HamoolaInput
                      label={isCompany ? 'اسم الشركة التجاري (عربي) *' : 'اسم المكتب التجاري (عربي) *'}
                      disabled={foundationLocked}
                      value={foundationForm.legalEntityName || ''}
                      onChange={(e) => setFoundationForm((p) => ({ ...p, legalEntityName: e.target.value }))}
                    />
                    {!isLegacyOffice && (
                      <HamoolaInput
                        label="الاسم التجاري (إنجليزي)"
                        dir="ltr"
                        className="text-left"
                        disabled={foundationLocked}
                        value={foundationForm.entityNameEn || ''}
                        onChange={(e) => setFoundationForm((p) => ({ ...p, entityNameEn: e.target.value }))}
                      />
                    )}
                    <HamoolaInput
                      label="رقم السجل التجاري *"
                      dir="ltr"
                      className="text-left font-mono"
                      disabled={foundationLocked}
                      value={foundationForm.commercialRegistrationNumber || ''}
                      onChange={(e) =>
                        setFoundationForm((p) => ({ ...p, commercialRegistrationNumber: e.target.value }))
                      }
                    />
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">الشكل القانوني</label>
                      <select
                        disabled={foundationLocked}
                        value={foundationForm.legalFormCode || ''}
                        onChange={(e) => setFoundationForm((p) => ({ ...p, legalFormCode: e.target.value }))}
                        className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm text-[#0F172A] bg-white"
                      >
                        <option value="">اختر الشكل القانوني</option>
                        {legalForms.map((lf) => (
                          <option key={lf.id} value={lf.code}>
                            {lf.arabicName || lf.nameAr || lf.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <HamoolaInput
                      label="جهة إصدار السجل"
                      disabled={foundationLocked}
                      value={foundationForm.commercialIssuingOffice || ''}
                      onChange={(e) => setFoundationForm((p) => ({ ...p, commercialIssuingOffice: e.target.value }))}
                    />
                    <HamoolaInput
                      label="تاريخ السجل التجاري"
                      type="date"
                      dir="ltr"
                      disabled={foundationLocked}
                      value={foundationForm.commercialRegistrationDate || ''}
                      onChange={(e) => setFoundationForm((p) => ({ ...p, commercialRegistrationDate: e.target.value }))}
                    />
                    <HamoolaInput
                      label="تاريخ انتهاء السجل"
                      type="date"
                      dir="ltr"
                      disabled={foundationLocked}
                      value={foundationForm.commercialRenewalOrExpiryDate || ''}
                      onChange={(e) =>
                        setFoundationForm((p) => ({ ...p, commercialRenewalOrExpiryDate: e.target.value }))
                      }
                    />
                    {isCompany && (
                      <HamoolaInput
                        label="الرقم الضريبي"
                        dir="ltr"
                        className="text-left font-mono"
                        disabled={foundationLocked}
                        value={foundationForm.taxNumber || ''}
                        onChange={(e) => setFoundationForm((p) => ({ ...p, taxNumber: e.target.value }))}
                      />
                    )}
                    <HamoolaInput
                      label="رقم عقد التأسيس / الوثيقة"
                      dir="ltr"
                      className="text-left font-mono"
                      disabled={foundationLocked}
                      value={foundationForm.formationDocumentNumber || ''}
                      onChange={(e) => setFoundationForm((p) => ({ ...p, formationDocumentNumber: e.target.value }))}
                    />
                    <HamoolaInput
                      label="تاريخ التأسيس"
                      type="date"
                      dir="ltr"
                      disabled={foundationLocked}
                      value={foundationForm.formationDate || ''}
                      onChange={(e) => setFoundationForm((p) => ({ ...p, formationDate: e.target.value }))}
                    />
                  </div>

                  {!isLegacyOffice && (
                    <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                      <label className="block text-xs font-bold text-[#0F172A]">
                        الأنشطة التشغيلية المرغوبة ({isCompany ? 'شركات النقل' : 'مكاتب النقل'})
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {availableActivities.map((act) => {
                          const checked = selectedActivities.includes(act.id)
                          return (
                            <button
                              key={act.id}
                              type="button"
                              disabled={foundationLocked}
                              onClick={() =>
                                setSelectedActivities((prev) =>
                                  checked ? prev.filter((x) => x !== act.id) : [...prev, act.id]
                                )
                              }
                              className={cn(
                                'px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
                                checked
                                  ? 'bg-[#047857] text-white border-[#047857]'
                                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#047857]'
                              )}
                            >
                              {act.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {isLegacyOffice && legacyFoundation ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                      {(
                        [
                          'CommercialRegistryPdf',
                          'ChamberOfCommerceCard',
                          'CombinedFormationDocument',
                          'RepresentativeAuthorization',
                        ] as const
                      ).map((docType) => (
                        <DraftDocumentSlot
                          key={docType}
                          title={translateBackendFieldKey(docType)}
                          required={docType === 'CommercialRegistryPdf'}
                          disabled={foundationLocked}
                          currentDocument={findDoc(legacyFoundation.documents, docType)}
                          onUpload={async (file) => {
                            await officeOnboardingService.uploadFoundationDoc(docType, legacyFoundation.editVersion, file)
                            setLegacyFoundation(await officeOnboardingService.getFoundationDraft())
                          }}
                          onDelete={async (docId) => {
                            await officeOnboardingService.deleteFoundationDoc(docId, legacyFoundation.editVersion)
                            setLegacyFoundation(await officeOnboardingService.getFoundationDraft())
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                      <DraftDocumentSlot
                        title="وثيقة السجل التجاري (PDF / صورة)"
                        required
                        disabled={foundationLocked}
                        currentDocument={
                          foundationForm.commercialRegistryDocumentId
                            ? {
                                documentId: foundationForm.commercialRegistryDocumentId,
                                documentType: 'CommercialRegistryDocument',
                                fileName: 'سجل تجاري مرفق',
                              }
                            : null
                        }
                        onUpload={async (file) => {
                          const uploaded = await partnerOnboardingService.uploadUserManagementDocument(
                            'CommercialRegistryDocument',
                            file
                          )
                          setFoundationForm((p) => ({ ...p, commercialRegistryDocumentId: uploaded.id }))
                        }}
                      />
                      <DraftDocumentSlot
                        title="عقد التأسيس / وثيقة الكيان"
                        disabled={foundationLocked}
                        currentDocument={
                          foundationForm.foundationDocumentId
                            ? {
                                documentId: foundationForm.foundationDocumentId,
                                documentType: 'FoundationDocument',
                                fileName: 'وثيقة التأسيس المرفقة',
                              }
                            : null
                        }
                        onUpload={async (file) => {
                          const uploaded = await partnerOnboardingService.uploadUserManagementDocument(
                            'FoundationDocument',
                            file
                          )
                          setFoundationForm((p) => ({ ...p, foundationDocumentId: uploaded.id }))
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {currentStep === 3 && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                        <Truck className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">
                          ترخيص نشاط النقل ({isCompany ? 'شركات النقل' : 'مكاتب النقل'})
                        </h2>
                        <p className="text-xs text-[#64748B]">اختر نوع النشاط وأرفق الترخيص الرسمي ساري المفعول</p>
                      </div>
                    </div>

                    <select
                      value={activityKind}
                      onChange={(e) => setActivityKind(e.target.value as UnifiedPartnerActivityKind)}
                      className="min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs font-bold text-[#0F172A] bg-white"
                    >
                      {availableActivities.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <HamoolaInput
                      label="رقم ترخيص النقل *"
                      dir="ltr"
                      className="text-left font-mono"
                      disabled={licenseLocked}
                      value={licenseForm.transportLicenseNumber || ''}
                      onChange={(e) => setLicenseForm((p) => ({ ...p, transportLicenseNumber: e.target.value }))}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">الجهة المانحة للترخيص *</label>
                      <select
                        disabled={licenseLocked}
                        value={licenseForm.isOtherIssuingAuthority ? '__OTHER__' : licenseForm.issuingAuthorityId || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          if (val === '__OTHER__') {
                            setLicenseForm((p) => ({ ...p, isOtherIssuingAuthority: true, issuingAuthorityId: '' }))
                          } else {
                            setLicenseForm((p) => ({ ...p, isOtherIssuingAuthority: false, issuingAuthorityId: val }))
                          }
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm text-[#0F172A] bg-white"
                      >
                        <option value="">اختر الجهة المانحة</option>
                        {authorities.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.arabicName || a.nameAr || a.governorateNameAr || a.id}
                          </option>
                        ))}
                        <option value="__OTHER__">جهة أخرى</option>
                      </select>
                    </div>

                    {licenseForm.isOtherIssuingAuthority && (
                      <HamoolaInput
                        label="اسم الجهة المانحة *"
                        disabled={licenseLocked}
                        value={licenseForm.customIssuingAuthorityName || ''}
                        onChange={(e) => setLicenseForm((p) => ({ ...p, customIssuingAuthorityName: e.target.value }))}
                      />
                    )}

                    <HamoolaInput
                      label="تاريخ إصدار الترخيص *"
                      type="date"
                      dir="ltr"
                      disabled={licenseLocked}
                      value={licenseForm.licenseIssueDate || ''}
                      onChange={(e) => setLicenseForm((p) => ({ ...p, licenseIssueDate: e.target.value }))}
                    />
                    <HamoolaInput
                      label="تاريخ انتهاء الترخيص *"
                      type="date"
                      dir="ltr"
                      disabled={licenseLocked}
                      value={licenseForm.licenseExpiryDate || ''}
                      onChange={(e) => setLicenseForm((p) => ({ ...p, licenseExpiryDate: e.target.value }))}
                    />
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0]">
                    <DraftDocumentSlot
                      title="وثيقة ترخيص النشاط (PDF / صورة)"
                      required
                      disabled={licenseLocked}
                      currentDocument={
                        isLegacyOffice
                          ? findDoc(
                              legacyLicense?.documents,
                              activityKind === 'CargoTransportAgency'
                                ? 'CargoTransportAgencyLicense'
                                : 'CargoTransportOfficeLicense'
                            )
                          : licenseDocId
                          ? { documentId: licenseDocId, documentType: 'ActivityLicense', fileName: 'وثيقة الترخيص المرفقة' }
                          : null
                      }
                      onUpload={async (file) => {
                        if (isLegacyOffice && legacyLicense) {
                          const officeAct: TransportOfficeActivityKind =
                            activityKind === 'CargoTransportAgency' ? 'CargoTransportAgency' : 'CargoTransportOffice'
                          const docType =
                            officeAct === 'CargoTransportAgency'
                              ? 'CargoTransportAgencyLicense'
                              : 'CargoTransportOfficeLicense'
                          await officeOnboardingService.uploadLicenseDoc(officeAct, docType, legacyLicense.editVersion, file)
                          setLegacyLicense(await officeOnboardingService.getLicenseDraft(officeAct))
                        } else {
                          const uploaded = await partnerOnboardingService.uploadUserManagementDocument('ActivityLicense', file)
                          setLicenseDocId(uploaded.id)
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                {currentStep > 1 ? (
                  <HamoolaButton
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentStep((prev) => (prev === 3 ? 2 : 1))}
                    leftIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    السابق
                  </HamoolaButton>
                ) : (
                  <HamoolaButton
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await deferVerification()
                      } catch {
                        // Safe navigation fallback if defer endpoint is unavailable
                      }
                      navigate('/', { replace: true })
                    }}
                  >
                    استكمال لاحقاً (الذهاب للوحة التحكم)
                  </HamoolaButton>
                )}

                <div className="flex items-center gap-2.5">
                  <HamoolaButton
                    type="button"
                    variant="secondary"
                    isLoading={isSaving}
                    onClick={handleSaveCurrent}
                    leftIcon={<Save className="w-4 h-4" />}
                  >
                    حفظ المرحلة
                  </HamoolaButton>

                  {currentStep < 3 ? (
                    <HamoolaButton
                      type="button"
                      variant="primary"
                      onClick={async () => {
                        await handleSaveCurrent()
                        setCurrentStep((prev) => (prev === 1 ? 2 : 3))
                      }}
                      rightIcon={<ArrowLeft className="w-4 h-4" />}
                    >
                      التالي
                    </HamoolaButton>
                  ) : (
                    <HamoolaButton
                      type="button"
                      variant="primary"
                      onClick={async () => {
                        await handleSaveCurrent()
                        navigate('/onboarding/review-submit')
                      }}
                      leftIcon={<ShieldCheck className="w-4 h-4" />}
                    >
                      المراجعة والإرسال
                    </HamoolaButton>
                  )}
                </div>
              </div>
            </>
          )}
        </HamoolaCard>
      </main>
    </div>
  )
}
