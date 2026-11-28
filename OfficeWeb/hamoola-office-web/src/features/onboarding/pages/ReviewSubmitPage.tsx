import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { apiClient, ApiClientError } from '../../../core/api/apiClient'
import type { ApiResponse, UserProfileView, SubmitVerificationResponse, ProfileDocumentType } from '../../../core/api/types'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { OnboardingStepper, type OnboardingStepKey } from '../components/OnboardingStepper'
import { getDocumentPreview } from '../../../shared/utils/documentPreviewCache'
import {
  Building2,
  User,
  Truck,
  CheckCircle2,
  XCircle,
  Edit3,
  AlertTriangle,
  ArrowRight,
  Send,
  FileText,
  Image as ImageIcon,
} from 'lucide-react'

export const ReviewSubmitPage: React.FC = () => {
  const { user, refreshCurrentUser } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  const [profile, setProfile] = useState<UserProfileView | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit =
    user?.canEdit !== false &&
    user?.verification?.status !== 'Submitted' &&
    user?.verification?.status !== 'Rejected'

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true)
      try {
        const response = await apiClient.get<ApiResponse<UserProfileView>>('/api/user-management/profiles/me')
        if (response.succeeded && response.data) {
          setProfile(response.data)
        }
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setError(err.message)
        } else {
          setError(t('onboarding.reviewSubmit.errors.fetchProfileFailed'))
        }
      } finally {
        setIsLoading(false)
      }
    }

    fetchProfile()
  }, [t])

  const getDoc = (docType: ProfileDocumentType) => {
    return profile?.documents?.find((d) => d.type === docType)
  }

  const hasDoc = (docType: ProfileDocumentType) => Boolean(getDoc(docType))

  const ownerReady =
    Boolean(profile?.identityData?.fullName) &&
    Boolean(profile?.identityData?.documentNumber) &&
    Boolean(profile?.identityData?.issuingAuthority) &&
    hasDoc('PersonalPhoto') &&
    hasDoc('IdentityFront') &&
    (profile?.identityData?.documentType !== 'NationalId' || hasDoc('IdentityBack'))

  const crReady =
    Boolean(profile?.transportOffice?.officeName) &&
    Boolean(profile?.transportOffice?.registryData?.registrationNumber) &&
    Boolean(profile?.transportOffice?.registryData?.legalForm) &&
    Boolean(profile?.transportOffice?.registryData?.businessActivity) &&
    Boolean(profile?.transportOffice?.registryData?.registrationDate) &&
    Boolean(profile?.transportOffice?.registryData?.registeredAddress) &&
    hasDoc('CommercialRegistryPdf')

  const licenseReady =
    Boolean(profile?.transportOffice?.transportLicenseData?.licenseNumber) &&
    Boolean(profile?.transportOffice?.transportLicenseData?.expiryDate) &&
    hasDoc('TransportLicenseDocument')

  const isAllReady = ownerReady && crReady && licenseReady

  const handleSubmitVerification = async () => {
    if (!isAllReady || !canSubmit || isSubmitting) return
    setIsSubmitting(true)
    setError(null)
    try {
      const response = await apiClient.post<ApiResponse<SubmitVerificationResponse>>(
        '/api/user-management/verifications',
        {}
      )

      if (response.succeeded) {
        await refreshCurrentUser()
        navigate('/verification/pending', { replace: true })
      } else {
        setError(response.message || t('onboarding.reviewSubmit.errors.submitFailed'))
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('onboarding.reviewSubmit.errors.submitError'))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStepperClick = (key: OnboardingStepKey) => {
    if (key === 'owner') navigate('/onboarding/complete-profile?step=1')
    else if (key === 'commercial') navigate('/onboarding/complete-profile?step=2')
    else if (key === 'license') navigate('/onboarding/complete-profile?step=3')
  }

  const renderDocChip = (docType: ProfileDocumentType, label: string) => {
    const doc = getDoc(docType)
    const thumb = getDocumentPreview(doc?.id)
    return (
      <span
        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
          doc
            ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#065F46]'
            : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
        }`}
      >
        {thumb ? (
          <img src={thumb} alt={label} className="w-5 h-5 rounded object-cover border border-[#86EFAC]" />
        ) : doc ? (
          doc.contentType.includes('pdf') ? (
            <FileText className="w-3.5 h-3.5 text-[#16A34A]" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5 text-[#16A34A]" />
          )
        ) : (
          <XCircle className="w-3.5 h-3.5 text-[#EF4444]" />
        )}
        <span>{label}</span>
      </span>
    )
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <PortalHeader />
        <div className="max-w-4xl mx-auto py-20 px-4 text-center">
          <div className="inline-block w-8 h-8 border-4 border-[#FF6B00] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm font-semibold text-[#0F172A]">{t('onboarding.reviewSubmit.loadingText')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7">
        {/* Title & Status Pill */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
            {t('onboarding.reviewSubmit.title')}
          </h1>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${
              isAllReady
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            {isAllReady ? <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> : <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />}
            <span>
              {isAllReady
                ? t('onboarding.reviewSubmit.readyTitle')
                : t('onboarding.reviewSubmit.incompleteTitle')}
            </span>
          </span>
        </div>

        <OnboardingStepper
          activeStep="review"
          onStepClick={handleStepperClick}
          steps={[
            { key: 'owner', number: 1, label: t('onboarding.completeProfile.steps.owner'), isComplete: ownerReady },
            { key: 'commercial', number: 2, label: t('onboarding.completeProfile.steps.commercial'), isComplete: crReady },
            { key: 'license', number: 3, label: t('onboarding.completeProfile.steps.license'), isComplete: licenseReady },
            { key: 'review', number: 4, label: t('onboarding.completeProfile.steps.review') },
          ]}
        />

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" />
            <span className="font-semibold">{error}</span>
          </div>
        )}

        <div className="space-y-4">
          {/* SECTION 1: OWNER SUMMARY */}
          <HamoolaCard className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#FF6B00]" />
                <h2 className="text-sm font-bold text-[#0F172A]">{t('onboarding.reviewSubmit.ownerSection.title')}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    ownerReady ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {ownerReady ? t('onboarding.reviewSubmit.badgeComplete') : t('onboarding.reviewSubmit.badgeIncomplete')}
                </span>
                {canSubmit && (
                  <button
                    type="button"
                    onClick={() => navigate('/onboarding/complete-profile?step=1')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer px-1.5 py-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('onboarding.reviewSubmit.editSectionButton')}</span>
                  </button>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.ownerSection.nameLabel')}</dt>
                <dd className="font-bold text-[#0F172A] mt-0.5">
                  {profile?.identityData?.fullName || profile?.fullName || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.ownerSection.docTypeLabel')}</dt>
                <dd className="font-bold text-[#0F172A] mt-0.5">
                  {profile?.identityData?.documentType === 'NationalId'
                    ? t('onboarding.reviewSubmit.ownerSection.nationalId')
                    : t('onboarding.reviewSubmit.ownerSection.passport')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.ownerSection.docNumberLabel')}</dt>
                <dd className="font-bold text-[#0F172A] font-mono tabular-nums mt-0.5" dir="ltr">
                  {profile?.identityData?.documentNumber || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.ownerSection.nationalityLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] mt-0.5">
                  {profile?.identityData?.nationality || t('common.dash')}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.ownerSection.issuingAuthorityLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] mt-0.5">
                  {profile?.identityData?.issuingAuthority || t('common.dash')}
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-2">
              {renderDocChip('PersonalPhoto', t('onboarding.reviewSubmit.ownerSection.personalPhoto'))}
              {renderDocChip('IdentityFront', t('onboarding.reviewSubmit.ownerSection.identityFront'))}
              {profile?.identityData?.documentType === 'NationalId' &&
                renderDocChip('IdentityBack', t('onboarding.reviewSubmit.ownerSection.identityBack'))}
            </div>
          </HamoolaCard>

          {/* SECTION 2: COMMERCIAL REGISTRY SUMMARY */}
          <HamoolaCard className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#D97706]" />
                <h2 className="text-sm font-bold text-[#0F172A]">{t('onboarding.reviewSubmit.crSection.title')}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    crReady ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {crReady ? t('onboarding.reviewSubmit.badgeComplete') : t('onboarding.reviewSubmit.badgeIncomplete')}
                </span>
                {canSubmit && (
                  <button
                    type="button"
                    onClick={() => navigate('/onboarding/complete-profile?step=2')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer px-1.5 py-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('onboarding.reviewSubmit.editSectionButton')}</span>
                  </button>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.crSection.officeNameLabel')}</dt>
                <dd className="font-bold text-[#0F172A] mt-0.5">
                  {profile?.transportOffice?.officeName || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.crSection.crNumberLabel')}</dt>
                <dd className="font-bold text-[#0F172A] font-mono tabular-nums mt-0.5" dir="ltr">
                  {profile?.transportOffice?.registryData?.registrationNumber || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.crSection.legalFormLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] mt-0.5">
                  {profile?.transportOffice?.registryData?.legalForm || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.crSection.issueDateLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] tabular-nums mt-0.5">
                  {profile?.transportOffice?.registryData?.registrationDate || t('common.dash')}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.crSection.addressLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] mt-0.5">
                  {profile?.transportOffice?.registryData?.registeredAddress || t('common.dash')}
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-2">
              {renderDocChip('CommercialRegistryPdf', t('onboarding.reviewSubmit.crSection.crPdfDoc'))}
              {hasDoc('TaxCard') && renderDocChip('TaxCard', t('onboarding.reviewSubmit.crSection.taxCardAttached'))}
            </div>
          </HamoolaCard>

          {/* SECTION 3: TRANSPORT LICENSE SUMMARY */}
          <HamoolaCard className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#2563EB]" />
                <h2 className="text-sm font-bold text-[#0F172A]">{t('onboarding.reviewSubmit.licenseSection.title')}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    licenseReady ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {licenseReady ? t('onboarding.reviewSubmit.badgeComplete') : t('onboarding.reviewSubmit.badgeIncomplete')}
                </span>
                {canSubmit && (
                  <button
                    type="button"
                    onClick={() => navigate('/onboarding/complete-profile?step=3')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer px-1.5 py-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('onboarding.reviewSubmit.editSectionButton')}</span>
                  </button>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.licenseSection.licenseNumberLabel')}</dt>
                <dd className="font-bold text-[#0F172A] font-mono tabular-nums mt-0.5" dir="ltr">
                  {profile?.transportOffice?.transportLicenseData?.licenseNumber || t('common.dash')}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t('onboarding.reviewSubmit.licenseSection.expiryDateLabel')}</dt>
                <dd className="font-semibold text-[#0F172A] tabular-nums mt-0.5">
                  {profile?.transportOffice?.transportLicenseData?.expiryDate || t('common.dash')}
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-2">
              {renderDocChip('TransportLicenseDocument', t('onboarding.reviewSubmit.licenseSection.licenseDoc'))}
            </div>
          </HamoolaCard>

          {/* Footer Action */}
          <div className="pt-3 flex items-center justify-between gap-3">
            <HamoolaButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/onboarding/complete-profile')}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {t('onboarding.reviewSubmit.backToEdit')}
            </HamoolaButton>

            <HamoolaButton
              type="button"
              variant="primary"
              size="lg"
              disabled={!isAllReady || !canSubmit}
              isLoading={isSubmitting}
              onClick={handleSubmitVerification}
              leftIcon={<Send className="w-4 h-4" />}
            >
              {t('onboarding.reviewSubmit.submitVerification')}
            </HamoolaButton>
          </div>
        </div>
      </main>
    </div>
  )
}
