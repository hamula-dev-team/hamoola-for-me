import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { apiClient, ApiClientError } from '../../../core/api/apiClient'
import type {
  ApiResponse,
  UserProfileView,
  UpdateMyProfileRequest,
  ProfileDocumentView,
  IdentityDocumentType,
} from '../../../core/api/types'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaFileUploader } from '../../../shared/components/HamoolaFileUploader'
import { OnboardingStepper, type OnboardingStepKey } from '../components/OnboardingStepper'
import {
  User,
  Building2,
  Truck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Lock,
  Save,
  MessageSquare,
} from 'lucide-react'
import { cn } from '../../../shared/utils/cn'

type WizardStep = 1 | 2 | 3

export const CompleteProfilePage: React.FC = () => {
  const { user, refreshCurrentUser } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const verificationStatus = user?.verification?.status
  const isLocked = user?.canEdit === false || verificationStatus === 'Submitted' || verificationStatus === 'Rejected'
  const isClarification = verificationStatus === 'ClarificationRequested'

  const parseInitialStep = (): WizardStep => {
    const raw = Number(searchParams.get('step'))
    if (raw === 2) return 2
    if (raw === 3) return 3
    return 1
  }

  const [currentStep, setCurrentStep] = useState<WizardStep>(parseInitialStep)
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Step 1: Owner Identity
  const [ownerFullName, setOwnerFullName] = useState('')
  const [docType, setDocType] = useState<IdentityDocumentType>('NationalId')
  const [nationality, setNationality] = useState(() => t('onboarding.completeProfile.defaults.nationality'))
  const [docNumber, setDocNumber] = useState('')
  const [issuingAuthority, setIssuingAuthority] = useState('')

  // Step 2: Office & Commercial Registry
  const [officeName, setOfficeName] = useState('')
  const [crNumber, setCrNumber] = useState('')
  const [legalForm, setLegalForm] = useState(() => t('onboarding.completeProfile.defaults.legalForm'))
  const [businessActivity, setBusinessActivity] = useState(() => t('onboarding.completeProfile.defaults.businessActivity'))
  const [issuingOffice, setIssuingOffice] = useState('')
  const [crIssueDate, setCrIssueDate] = useState('')
  const [crExpiryDate, setCrExpiryDate] = useState('')
  const [registeredAddress, setRegisteredAddress] = useState('')
  const [taxNumber, setTaxNumber] = useState('')

  // Step 3: Transport License
  const [transportLicenseNumber, setTransportLicenseNumber] = useState('')
  const [transportLicenseExpiryDate, setTransportLicenseExpiryDate] = useState('')

  // Documents map
  const [documents, setDocuments] = useState<Record<string, ProfileDocumentView>>({})

  useEffect(() => {
    const paramStep = Number(searchParams.get('step'))
    if (paramStep === 1 || paramStep === 2 || paramStep === 3) {
      setCurrentStep(paramStep)
    }
  }, [searchParams])

  useEffect(() => {
    const loadProfile = async () => {
      setIsLoadingProfile(true)
      try {
        const response = await apiClient.get<ApiResponse<UserProfileView>>('/api/user-management/profiles/me')
        if (response.succeeded && response.data) {
          const profile = response.data
          setOwnerFullName(profile.identityData?.fullName || profile.fullName || '')
          setDocType(profile.identityData?.documentType || 'NationalId')
          setNationality(profile.identityData?.nationality || t('onboarding.completeProfile.defaults.nationality'))
          setDocNumber(profile.identityData?.documentNumber || '')
          setIssuingAuthority(profile.identityData?.issuingAuthority || '')

          if (profile.transportOffice) {
            setOfficeName(profile.transportOffice.officeName || '')
            const cr = profile.transportOffice.registryData
            if (cr) {
              setCrNumber(cr.registrationNumber || '')
              setLegalForm(cr.legalForm || t('onboarding.completeProfile.defaults.legalForm'))
              setBusinessActivity(cr.businessActivity || t('onboarding.completeProfile.defaults.businessActivity'))
              setIssuingOffice(cr.issuingOffice || '')
              setCrIssueDate(cr.registrationDate || '')
              setCrExpiryDate(cr.renewalOrExpiryDate || '')
              setRegisteredAddress(cr.registeredAddress || '')
              setTaxNumber(cr.taxNumber || '')
            }
            const tl = profile.transportOffice.transportLicenseData
            if (tl) {
              setTransportLicenseNumber(tl.licenseNumber || '')
              setTransportLicenseExpiryDate(tl.expiryDate || '')
            }
          }

          const docMap: Record<string, ProfileDocumentView> = {}
          profile.documents?.forEach((doc) => {
            docMap[doc.type] = doc
          })
          setDocuments(docMap)
        }
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setError(err.message)
        } else {
          setError(t('onboarding.completeProfile.errors.loadDraftFailed'))
        }
      } finally {
        setIsLoadingProfile(false)
      }
    }

    loadProfile()
  }, [t])

  const handleDocumentUploaded = (doc: ProfileDocumentView) => {
    setDocuments((prev) => ({ ...prev, [doc.type]: doc }))
  }

  const handleDocumentDeleted = (docTypeKey: string) => {
    setDocuments((prev) => {
      const copy = { ...prev }
      delete copy[docTypeKey]
      return copy
    })
  }

  const goToStep = (next: WizardStep) => {
    setError(null)
    setSuccessMsg(null)
    setCurrentStep(next)
    setSearchParams({ step: String(next) }, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Step completion metrics
  const stepStats = useMemo(() => {
    const s1Items = [
      Boolean(ownerFullName.trim()),
      Boolean(docNumber.trim()),
      Boolean(issuingAuthority.trim()),
      Boolean(documents['PersonalPhoto']),
      Boolean(documents['IdentityFront']),
      ...(docType === 'NationalId' ? [Boolean(documents['IdentityBack'])] : []),
    ]
    const s1Done = s1Items.filter(Boolean).length

    const s2Items = [
      Boolean(officeName.trim()),
      Boolean(crNumber.trim()),
      Boolean(crIssueDate),
      Boolean(registeredAddress.trim()),
      Boolean(documents['CommercialRegistryPdf']),
    ]
    const s2Done = s2Items.filter(Boolean).length

    const s3Items = [
      Boolean(transportLicenseNumber.trim()),
      Boolean(transportLicenseExpiryDate),
      Boolean(documents['TransportLicenseDocument']),
    ]
    const s3Done = s3Items.filter(Boolean).length

    return {
      s1: { done: s1Done, total: s1Items.length, complete: s1Done === s1Items.length },
      s2: { done: s2Done, total: s2Items.length, complete: s2Done === s2Items.length },
      s3: { done: s3Done, total: s3Items.length, complete: s3Done === s3Items.length },
    }
  }, [
    ownerFullName,
    docNumber,
    issuingAuthority,
    docType,
    documents,
    officeName,
    crNumber,
    crIssueDate,
    registeredAddress,
    transportLicenseNumber,
    transportLicenseExpiryDate,
  ])

  const validateStep = (stepToCheck: WizardStep): string | null => {
    if (stepToCheck === 1) {
      if (!ownerFullName.trim()) return t('onboarding.completeProfile.errors.ownerNameRequired')
      if (!docNumber.trim()) return t('onboarding.completeProfile.errors.docNumberRequired')
      if (!issuingAuthority.trim()) return t('onboarding.completeProfile.errors.issuingAuthorityRequired')
    }
    if (stepToCheck === 2) {
      if (!officeName.trim()) return t('onboarding.completeProfile.errors.officeNameRequired')
      if (!crNumber.trim()) return t('onboarding.completeProfile.errors.crNumberRequired')
      if (!crIssueDate) return t('onboarding.completeProfile.errors.crIssueDateRequired')
      if (!registeredAddress.trim()) return t('onboarding.completeProfile.errors.registeredAddressRequired')
    }
    if (stepToCheck === 3) {
      if (!transportLicenseNumber.trim()) return t('onboarding.completeProfile.errors.licenseNumberRequired')
      if (!transportLicenseExpiryDate) return t('onboarding.completeProfile.errors.licenseExpiryRequired')
    }
    return null
  }

  const buildPayload = (): UpdateMyProfileRequest => ({
    fullName: ownerFullName.trim(),
    officeName: officeName.trim(),
    identityData: {
      fullName: ownerFullName.trim(),
      documentType: docType,
      nationality: nationality.trim(),
      documentNumber: docNumber.trim(),
      issuingAuthority: issuingAuthority.trim(),
      personalPhotoDocumentId: documents['PersonalPhoto']?.id,
      identityFrontDocumentId: documents['IdentityFront']?.id,
      identityBackDocumentId: docType === 'NationalId' ? documents['IdentityBack']?.id : undefined,
    },
    commercialRegistryData: {
      businessName: officeName.trim(),
      registrationNumber: crNumber.trim(),
      legalForm: legalForm.trim(),
      businessActivity: businessActivity.trim(),
      issuingOffice: issuingOffice.trim() || t('onboarding.completeProfile.defaults.issuingOfficeFallback'),
      registrationDate: crIssueDate,
      renewalOrExpiryDate: crExpiryDate || undefined,
      registeredAddress: registeredAddress.trim(),
      taxNumber: taxNumber.trim() || undefined,
      registryPdfDocumentId: documents['CommercialRegistryPdf']?.id,
      taxCardDocumentId: documents['TaxCard']?.id,
    },
    transportLicenseData: {
      licenseNumber: transportLicenseNumber.trim(),
      expiryDate: transportLicenseExpiryDate,
      transportLicenseDocumentId: documents['TransportLicenseDocument']?.id,
    },
    representativeData: null,
    driverLicenseData: null,
    vehicleData: null,
  })

  const handleSaveDraftOnly = async () => {
    if (isLocked || isSaving) return
    setError(null)
    setSuccessMsg(null)
    setIsSaving(true)
    try {
      const response = await apiClient.put<ApiResponse<UserProfileView>>(
        '/api/user-management/profiles/me',
        buildPayload()
      )
      if (response.succeeded) {
        await refreshCurrentUser()
        setSuccessMsg(t('onboarding.completeProfile.draftSaved'))
      } else {
        setError(response.message || t('onboarding.completeProfile.errors.saveDraftFailed'))
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('onboarding.completeProfile.errors.saveDraftError'))
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleNextStep = () => {
    if (!isLocked) {
      const stepError = validateStep(currentStep)
      if (stepError) {
        setError(stepError)
        return
      }
    }
    if (currentStep === 1) goToStep(2)
    else if (currentStep === 2) goToStep(3)
  }

  const saveAndGoToReview = async () => {
    if (isLocked) {
      navigate('/onboarding/review-submit')
      return
    }

    setError(null)
    setSuccessMsg(null)

    for (const s of [1, 2, 3] as WizardStep[]) {
      const stepError = validateStep(s)
      if (stepError) {
        goToStep(s)
        setError(stepError)
        return
      }
    }

    setIsSaving(true)
    try {
      const response = await apiClient.put<ApiResponse<UserProfileView>>(
        '/api/user-management/profiles/me',
        buildPayload()
      )

      if (response.succeeded) {
        await refreshCurrentUser()
        navigate('/onboarding/review-submit')
      } else {
        setError(response.message || t('onboarding.completeProfile.errors.saveDraftFailed'))
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('onboarding.completeProfile.errors.saveDraftError'))
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveAndGoToReview()
  }

  const handleStepperClick = (key: OnboardingStepKey) => {
    if (key === 'owner') goToStep(1)
    else if (key === 'commercial') goToStep(2)
    else if (key === 'license') goToStep(3)
    else if (key === 'review') void saveAndGoToReview()
  }

  const legalFormOptions = [
    { value: 'منشأة فردية', label: t('onboarding.completeProfile.section2.legalForms.sole') },
    { value: 'شركة ذات مسؤولية محدودة', label: t('onboarding.completeProfile.section2.legalForms.llc') },
    { value: 'شركة تضامن', label: t('onboarding.completeProfile.section2.legalForms.partnership') },
    { value: 'شركة مساهمة', label: t('onboarding.completeProfile.section2.legalForms.jointStock') },
  ]

  const activeStepKey: OnboardingStepKey =
    currentStep === 1 ? 'owner' : currentStep === 2 ? 'commercial' : 'license'

  if (isLoadingProfile) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <PortalHeader />
        <div className="max-w-4xl mx-auto py-20 px-4 text-center">
          <div className="inline-block w-8 h-8 border-4 border-[#FF6B00] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm font-semibold text-[#0F172A]">{t('onboarding.completeProfile.loadingText')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7">
        {/* Compact Title Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              {t('onboarding.completeProfile.title')}
            </h1>
            <span dir="ltr" className="text-xs font-mono tabular-nums font-bold px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#475569]">
              {currentStep} / 3
            </span>
          </div>

          {!isLocked && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveDraftOnly}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#FF6B00] hover:text-[#FF6B00] text-xs font-bold text-[#334155] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('onboarding.completeProfile.saveDraft')}</span>
            </button>
          )}
        </div>

        {/* Interactive 4-Step Wizard Navigation */}
        <OnboardingStepper
          activeStep={activeStepKey}
          onStepClick={handleStepperClick}
          steps={[
            {
              key: 'owner',
              number: 1,
              label: t('onboarding.completeProfile.steps.owner'),
              isComplete: stepStats.s1.complete,
              progressLabel: `${stepStats.s1.done}/${stepStats.s1.total}`,
            },
            {
              key: 'commercial',
              number: 2,
              label: t('onboarding.completeProfile.steps.commercial'),
              isComplete: stepStats.s2.complete,
              progressLabel: `${stepStats.s2.done}/${stepStats.s2.total}`,
            },
            {
              key: 'license',
              number: 3,
              label: t('onboarding.completeProfile.steps.license'),
              isComplete: stepStats.s3.complete,
              progressLabel: `${stepStats.s3.done}/${stepStats.s3.total}`,
            },
            {
              key: 'review',
              number: 4,
              label: t('onboarding.completeProfile.steps.review'),
              isComplete: false,
            },
          ]}
        />

        {/* Reviewer Feedback Callout (Only if ClarificationRequested) */}
        {isClarification && user?.verification?.publicNotes && (
          <div className="mb-5 p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3 text-xs text-[#92400E]">
            <MessageSquare className="w-4 h-4 shrink-0 text-[#D97706] mt-0.5" />
            <div>
              <span className="font-bold block mb-0.5">{t('onboarding.completeProfile.reviewerNoteTitle')}</span>
              <span className="font-semibold text-[#0F172A]">{user.verification.publicNotes}</span>
            </div>
          </div>
        )}

        {isLocked && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center gap-2.5 text-xs text-[#92400E]">
            <Lock className="w-4 h-4 shrink-0 text-[#D97706]" />
            <span className="font-semibold">
              {verificationStatus === 'Rejected'
                ? t('onboarding.completeProfile.lockedRejectedNotice')
                : t('onboarding.completeProfile.lockedSubmittedNotice')}
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
            <span className="font-semibold">{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-2.5 text-xs text-[#065F46]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981]" />
            <span className="font-semibold">{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveAndContinue} className="space-y-6">
          {/* STEP 1: OWNER IDENTITY */}
          {currentStep === 1 && (
            <HamoolaCard className="space-y-6">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {t('onboarding.completeProfile.section1.title')}
                  </h2>
                </div>
                <span dir="ltr" className="text-xs font-mono tabular-nums font-bold text-[#64748B]">
                  {stepStats.s1.done}/{stepStats.s1.total}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HamoolaInput
                  id="owner-fullname"
                  label={t('onboarding.completeProfile.section1.ownerFullNameLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section1.ownerFullNamePlaceholder')}
                  value={ownerFullName}
                  onChange={(e) => setOwnerFullName(e.target.value)}
                />

                {/* Segmented Control for Document Type */}
                <div className="text-right">
                  <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t('onboarding.completeProfile.section1.docTypeLabel')} <span className="text-[#EF4444]">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] min-h-[44px]">
                    {(['NationalId', 'Passport'] as IdentityDocumentType[]).map((opt) => {
                      const active = docType === opt
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={isLocked}
                          onClick={() => setDocType(opt)}
                          className={cn(
                            'rounded-lg text-xs font-bold transition-all cursor-pointer disabled:cursor-not-allowed',
                            active
                              ? 'bg-white text-[#0F172A] shadow-2xs ring-1 ring-[#FF6B00]/30'
                              : 'text-[#64748B] hover:text-[#0F172A]'
                          )}
                        >
                          {opt === 'NationalId'
                            ? t('onboarding.completeProfile.section1.docTypes.nationalId')
                            : t('onboarding.completeProfile.section1.docTypes.passport')}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <HamoolaInput
                  id="owner-nationality"
                  label={t('onboarding.completeProfile.section1.nationalityLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section1.nationalityPlaceholder')}
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                />

                <HamoolaInput
                  id="owner-doc-number"
                  label={t('onboarding.completeProfile.section1.docNumberLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section1.docNumberPlaceholder')}
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  dir="ltr"
                  className="text-left font-mono tabular-nums"
                />

                <div className="md:col-span-2">
                  <HamoolaInput
                    id="owner-issuing-authority"
                    label={t('onboarding.completeProfile.section1.issuingAuthorityLabel')}
                    required
                    disabled={isLocked}
                    placeholder={t('onboarding.completeProfile.section1.issuingAuthorityPlaceholder')}
                    value={issuingAuthority}
                    onChange={(e) => setIssuingAuthority(e.target.value)}
                  />
                </div>
              </div>

              {/* Owner Photo & ID Capture Grid */}
              <div className="pt-2 border-t border-[#F1F5F9] grid grid-cols-1 md:grid-cols-3 gap-4">
                <HamoolaFileUploader
                  documentType="PersonalPhoto"
                  title={t('onboarding.completeProfile.section1.personalPhotoTitle')}
                  description={t('onboarding.completeProfile.section1.personalPhotoDesc')}
                  accept="image/jpeg,image/png"
                  currentDocument={documents['PersonalPhoto']}
                  disabled={isLocked}
                  onUploadSuccess={handleDocumentUploaded}
                  onDeleteSuccess={() => handleDocumentDeleted('PersonalPhoto')}
                  required
                />

                <HamoolaFileUploader
                  documentType="IdentityFront"
                  title={t('onboarding.completeProfile.section1.identityFrontTitle')}
                  description={t('onboarding.completeProfile.section1.identityFrontDesc')}
                  accept="image/jpeg,image/png"
                  currentDocument={documents['IdentityFront']}
                  disabled={isLocked}
                  onUploadSuccess={handleDocumentUploaded}
                  onDeleteSuccess={() => handleDocumentDeleted('IdentityFront')}
                  required
                />

                {docType === 'NationalId' && (
                  <HamoolaFileUploader
                    documentType="IdentityBack"
                    title={t('onboarding.completeProfile.section1.identityBackTitle')}
                    description={t('onboarding.completeProfile.section1.identityBackDesc')}
                    accept="image/jpeg,image/png"
                    currentDocument={documents['IdentityBack']}
                    disabled={isLocked}
                    onUploadSuccess={handleDocumentUploaded}
                    onDeleteSuccess={() => handleDocumentDeleted('IdentityBack')}
                    required
                  />
                )}
              </div>
            </HamoolaCard>
          )}

          {/* STEP 2: OFFICE & COMMERCIAL REGISTRY */}
          {currentStep === 2 && (
            <HamoolaCard className="space-y-6">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {t('onboarding.completeProfile.section2.title')}
                  </h2>
                </div>
                <span dir="ltr" className="text-xs font-mono tabular-nums font-bold text-[#64748B]">
                  {stepStats.s2.done}/{stepStats.s2.total}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HamoolaInput
                  id="office-name"
                  label={t('onboarding.completeProfile.section2.officeNameLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.officeNamePlaceholder')}
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                />

                <HamoolaInput
                  id="cr-number"
                  label={t('onboarding.completeProfile.section2.crNumberLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.crNumberPlaceholder')}
                  value={crNumber}
                  onChange={(e) => setCrNumber(e.target.value)}
                  dir="ltr"
                  className="text-left font-mono tabular-nums"
                />

                {/* Legal Form Pill Selector */}
                <div className="md:col-span-2 text-right">
                  <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t('onboarding.completeProfile.section2.legalFormLabel')} <span className="text-[#EF4444]">*</span>
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {legalFormOptions.map((opt) => {
                      const active = legalForm === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={isLocked}
                          onClick={() => setLegalForm(opt.value)}
                          className={cn(
                            'min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:cursor-not-allowed',
                            active
                              ? 'bg-[#FFF0E6] border-[#FF6B00] text-[#C94A00]'
                              : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1]'
                          )}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <HamoolaInput
                  id="business-activity"
                  label={t('onboarding.completeProfile.section2.businessActivityLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.businessActivityPlaceholder')}
                  value={businessActivity}
                  onChange={(e) => setBusinessActivity(e.target.value)}
                />

                <HamoolaInput
                  id="issuing-office"
                  label={t('onboarding.completeProfile.section2.issuingOfficeLabel')}
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.issuingOfficePlaceholder')}
                  value={issuingOffice}
                  onChange={(e) => setIssuingOffice(e.target.value)}
                />

                <HamoolaInput
                  id="cr-issue-date"
                  label={t('onboarding.completeProfile.section2.crIssueDateLabel')}
                  type="date"
                  required
                  disabled={isLocked}
                  value={crIssueDate}
                  onChange={(e) => setCrIssueDate(e.target.value)}
                />

                <HamoolaInput
                  id="cr-expiry-date"
                  label={t('onboarding.completeProfile.section2.crExpiryDateLabel')}
                  type="date"
                  disabled={isLocked}
                  value={crExpiryDate}
                  onChange={(e) => setCrExpiryDate(e.target.value)}
                />

                <HamoolaInput
                  id="registered-address"
                  label={t('onboarding.completeProfile.section2.registeredAddressLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.registeredAddressPlaceholder')}
                  value={registeredAddress}
                  onChange={(e) => setRegisteredAddress(e.target.value)}
                />

                <HamoolaInput
                  id="tax-number"
                  label={t('onboarding.completeProfile.section2.taxNumberLabel')}
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section2.taxNumberPlaceholder')}
                  value={taxNumber}
                  onChange={(e) => setTaxNumber(e.target.value)}
                  dir="ltr"
                  className="text-left font-mono tabular-nums"
                />
              </div>

              {/* Commercial Documents */}
              <div className="pt-2 border-t border-[#F1F5F9] grid grid-cols-1 md:grid-cols-2 gap-4">
                <HamoolaFileUploader
                  documentType="CommercialRegistryPdf"
                  title={t('onboarding.completeProfile.section2.crPdfTitle')}
                  description={t('onboarding.completeProfile.section2.crPdfDesc')}
                  accept="application/pdf,image/jpeg,image/png"
                  currentDocument={documents['CommercialRegistryPdf']}
                  disabled={isLocked}
                  onUploadSuccess={handleDocumentUploaded}
                  onDeleteSuccess={() => handleDocumentDeleted('CommercialRegistryPdf')}
                  required
                />

                <HamoolaFileUploader
                  documentType="TaxCard"
                  title={t('onboarding.completeProfile.section2.taxCardTitle')}
                  description={t('onboarding.completeProfile.section2.taxCardDesc')}
                  accept="application/pdf,image/jpeg,image/png"
                  currentDocument={documents['TaxCard']}
                  disabled={isLocked}
                  onUploadSuccess={handleDocumentUploaded}
                  onDeleteSuccess={() => handleDocumentDeleted('TaxCard')}
                />
              </div>
            </HamoolaCard>
          )}

          {/* STEP 3: TRANSPORT LICENSE */}
          {currentStep === 3 && (
            <HamoolaCard className="space-y-6">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Truck className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {t('onboarding.completeProfile.section3.title')}
                  </h2>
                </div>
                <span dir="ltr" className="text-xs font-mono tabular-nums font-bold text-[#64748B]">
                  {stepStats.s3.done}/{stepStats.s3.total}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HamoolaInput
                  id="transport-license-number"
                  label={t('onboarding.completeProfile.section3.licenseNumberLabel')}
                  required
                  disabled={isLocked}
                  placeholder={t('onboarding.completeProfile.section3.licenseNumberPlaceholder')}
                  value={transportLicenseNumber}
                  onChange={(e) => setTransportLicenseNumber(e.target.value)}
                  dir="ltr"
                  className="text-left font-mono tabular-nums"
                />

                <HamoolaInput
                  id="transport-license-expiry"
                  label={t('onboarding.completeProfile.section3.licenseExpiryLabel')}
                  type="date"
                  required
                  disabled={isLocked}
                  value={transportLicenseExpiryDate}
                  onChange={(e) => setTransportLicenseExpiryDate(e.target.value)}
                />
              </div>

              <div className="pt-2 border-t border-[#F1F5F9]">
                <HamoolaFileUploader
                  documentType="TransportLicenseDocument"
                  title={t('onboarding.completeProfile.section3.licenseDocTitle')}
                  description={t('onboarding.completeProfile.section3.licenseDocDesc')}
                  accept="application/pdf,image/jpeg,image/png"
                  currentDocument={documents['TransportLicenseDocument']}
                  disabled={isLocked}
                  onUploadSuccess={handleDocumentUploaded}
                  onDeleteSuccess={() => handleDocumentDeleted('TransportLicenseDocument')}
                  required
                />
              </div>
            </HamoolaCard>
          )}

          {/* Step Footer Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            {currentStep === 1 ? (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>{t('shell.nav.home')}</span>
              </button>
            ) : (
              <HamoolaButton
                type="button"
                variant="outline"
                size="md"
                onClick={() => goToStep(currentStep === 3 ? 2 : 1)}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {t('onboarding.completeProfile.prevStep')}
              </HamoolaButton>
            )}

            {currentStep < 3 ? (
              <HamoolaButton
                type="button"
                variant="primary"
                size="lg"
                onClick={handleNextStep}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
              >
                {t('onboarding.completeProfile.nextStep')}
              </HamoolaButton>
            ) : (
              <HamoolaButton
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSaving}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
              >
                {isLocked
                  ? t('onboarding.completeProfile.goToReview')
                  : t('onboarding.completeProfile.saveAndContinue')}
              </HamoolaButton>
            )}
          </div>
        </form>
      </main>
    </div>
  )
}
