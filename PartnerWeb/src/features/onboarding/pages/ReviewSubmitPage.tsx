import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { translateBackendFieldKey } from '@hamoola/web-core'
import { useAuth } from '../../../core/auth/AuthContext'
import type { DraftReadinessDto, UserProfileDraftViewDto } from '../../../core/api/types'
import {
  officeOnboardingService,
  type TransportOfficeFoundationDraftView,
  type TransportOfficeLicenseDraftView,
} from '../services/officeOnboardingService'
import {
  partnerOnboardingService,
  type TransportPartnerFoundationDraftDto,
  type TransportPartnerLicenseDraftDto,
} from '../services/partnerOnboardingService'
import { PortalHeader } from '../../../shared/components/PortalHeader'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { OnboardingStepper, type StepIndicatorItem } from '../components/OnboardingStepper'
import { CheckCircle2, AlertCircle, Send, Edit3, ArrowRight } from 'lucide-react'

export const ReviewSubmitPage: React.FC = () => {
  const { user, partnerType, refreshCurrentUser } = useAuth()
  const navigate = useNavigate()

  const isLegacyOffice = user?.accountType === 'TransportOffice'
  const isCompany = partnerType === 'Company'

  const [isLoading, setIsLoading] = useState(true)
  const [submittingStage, setSubmittingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [identityDraft, setIdentityDraft] = useState<UserProfileDraftViewDto | null>(null)
  const [identityReadiness, setIdentityReadiness] = useState<DraftReadinessDto | null>(null)

  // Unified TransportPartner
  const [partnerFoundation, setPartnerFoundation] = useState<TransportPartnerFoundationDraftDto | null>(null)
  const [partnerLicenses, setPartnerLicenses] = useState<TransportPartnerLicenseDraftDto[]>([])

  // Legacy Office compat
  const [legacyFoundation, setLegacyFoundation] = useState<TransportOfficeFoundationDraftView | null>(null)
  const [legacyFoundationReadiness, setLegacyFoundationReadiness] = useState<DraftReadinessDto | null>(null)
  const [legacyLicense, setLegacyLicense] = useState<TransportOfficeLicenseDraftView | null>(null)
  const [legacyLicenseReadiness, setLegacyLicenseReadiness] = useState<DraftReadinessDto | null>(null)

  const loadReadiness = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [idD, idR] = await Promise.allSettled([
        partnerOnboardingService.getIdentityDraft(),
        partnerOnboardingService.getIdentityReadiness(),
      ])
      if (idD.status === 'fulfilled') setIdentityDraft(idD.value)
      if (idR.status === 'fulfilled') setIdentityReadiness(idR.value)

      if (isLegacyOffice) {
        const [fD, fR, lD, lR] = await Promise.allSettled([
          officeOnboardingService.getFoundationDraft(),
          officeOnboardingService.getFoundationReadiness(),
          officeOnboardingService.getLicenseDraft('CargoTransportOffice'),
          officeOnboardingService.getLicenseReadiness('CargoTransportOffice'),
        ])
        if (fD.status === 'fulfilled') setLegacyFoundation(fD.value)
        if (fR.status === 'fulfilled') setLegacyFoundationReadiness(fR.value)
        if (lD.status === 'fulfilled') setLegacyLicense(lD.value)
        if (lR.status === 'fulfilled') setLegacyLicenseReadiness(lR.value)
      } else {
        const [fD, lD] = await Promise.allSettled([
          partnerOnboardingService.getPartnerFoundationDraft(),
          partnerOnboardingService.getPartnerLicenseDrafts(),
        ])
        if (fD.status === 'fulfilled') setPartnerFoundation(fD.value)
        if (lD.status === 'fulfilled') setPartnerLicenses(lD.value)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل حالة الجاهزية.')
    } finally {
      setIsLoading(false)
    }
  }, [isLegacyOffice])

  useEffect(() => {
    void loadReadiness()
  }, [loadReadiness])

  const steps: StepIndicatorItem[] = [
    { key: 'owner', number: 1, label: 'الهوية الشخصية', isComplete: identityDraft?.draftStatus === 'Approved' },
    {
      key: 'commercial',
      number: 2,
      label: isCompany ? 'تأسيس الشركة' : 'التأسيس والسجل',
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

  const renderMissing = (readiness: DraftReadinessDto | null) => {
    if (!readiness || readiness.isReady) return null
    const items = [
      ...readiness.missingFields.map((f) => translateBackendFieldKey(f)),
      ...readiness.missingDocuments.map((d) => translateBackendFieldKey(d)),
      ...readiness.validationErrors,
    ]
    if (items.length === 0) return null
    return (
      <ul className="mt-2 space-y-1 text-xs text-[#991B1B] list-disc pr-5">
        {items.slice(0, 6).map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] pb-16">
      <PortalHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-black text-[#0F172A]">مراجعة وإرسال طلبات التوثيق</h1>
          <HamoolaButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/onboarding/complete-profile')}
            leftIcon={<ArrowRight className="w-4 h-4" />}
          >
            العودة للتعديل
          </HamoolaButton>
        </div>

        <OnboardingStepper
          activeStep="review"
          steps={steps}
          onStepClick={(key) => {
            if (key !== 'review') navigate('/onboarding/complete-profile')
          }}
        />

        {error && (
          <div role="alert" className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div role="status" className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-2 text-xs text-[#065F46] font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {isLoading ? (
          <HamoolaCard className="p-10 text-center text-xs text-[#64748B]">جاري فحص الجاهزية...</HamoolaCard>
        ) : (
          <div className="space-y-4">
            <HamoolaCard className="p-5 border-[#E2E8F0] bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">1. ملف الهوية الشخصية</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">الحالة: {identityDraft?.draftStatus || '—'}</p>
                </div>
                <HamoolaButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={
                    !identityDraft ||
                    !identityReadiness?.isReady ||
                    identityDraft.draftStatus === 'Submitted' ||
                    identityDraft.draftStatus === 'Approved'
                  }
                  isLoading={submittingStage === 'identity'}
                  onClick={async () => {
                    if (!identityDraft) return
                    setSubmittingStage('identity')
                    setError(null)
                    try {
                      await partnerOnboardingService.submitIdentityDraft(identityDraft.editVersion)
                      await refreshCurrentUser()
                      await loadReadiness()
                      setSuccessMsg('تم إرسال ملف الهوية الشخصية للمراجعة.')
                    } catch (err: unknown) {
                      setError(err instanceof Error ? err.message : 'تعذر إرسال الهوية.')
                    } finally {
                      setSubmittingStage(null)
                    }
                  }}
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  إرسال الهوية
                </HamoolaButton>
              </div>
              {renderMissing(identityReadiness)}
            </HamoolaCard>

            <HamoolaCard className="p-5 border-[#E2E8F0] bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">2. ملف التأسيس والسجل التجاري</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    الحالة: {(isLegacyOffice ? legacyFoundation?.draftStatus : partnerFoundation?.status) || '—'}
                  </p>
                </div>
                <HamoolaButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={
                    isLegacyOffice
                      ? !legacyFoundation ||
                        !legacyFoundationReadiness?.isReady ||
                        legacyFoundation.draftStatus === 'Submitted' ||
                        legacyFoundation.isFoundationApproved
                      : !partnerFoundation ||
                        !partnerFoundation.legalEntityName ||
                        !partnerFoundation.commercialRegistrationNumber ||
                        partnerFoundation.status === 'Submitted' ||
                        partnerFoundation.status === 'Approved'
                  }
                  isLoading={submittingStage === 'foundation'}
                  onClick={async () => {
                    setSubmittingStage('foundation')
                    setError(null)
                    try {
                      if (isLegacyOffice && legacyFoundation) {
                        await officeOnboardingService.submitFoundationDraft(legacyFoundation.editVersion)
                      } else {
                        await partnerOnboardingService.submitPartnerFoundationDraft()
                      }
                      await refreshCurrentUser()
                      await loadReadiness()
                      setSuccessMsg('تم إرسال ملف التأسيس للمراجعة.')
                    } catch (err: unknown) {
                      setError(err instanceof Error ? err.message : 'تعذر إرسال التأسيس.')
                    } finally {
                      setSubmittingStage(null)
                    }
                  }}
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  إرسال التأسيس
                </HamoolaButton>
              </div>
              {isLegacyOffice && renderMissing(legacyFoundationReadiness)}
            </HamoolaCard>

            {isLegacyOffice ? (
              <HamoolaCard className="p-5 border-[#E2E8F0] bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">3. ملف ترخيص النشاط</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">الحالة: {legacyLicense?.draftStatus || '—'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <HamoolaButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/onboarding/complete-profile')}
                      leftIcon={<Edit3 className="w-4 h-4" />}
                    >
                      تعديل
                    </HamoolaButton>
                    <HamoolaButton
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={
                        !legacyLicense ||
                        !legacyLicenseReadiness?.isReady ||
                        legacyLicense.draftStatus === 'Submitted' ||
                        legacyLicense.currentAuthorizationStatus === 'Approved'
                      }
                      isLoading={submittingStage === 'license'}
                      onClick={async () => {
                        if (!legacyLicense) return
                        setSubmittingStage('license')
                        setError(null)
                        try {
                          await officeOnboardingService.submitLicenseDraft(
                            'CargoTransportOffice',
                            legacyLicense.editVersion
                          )
                          await refreshCurrentUser()
                          navigate('/verification/pending', { replace: true })
                        } catch (err: unknown) {
                          setError(err instanceof Error ? err.message : 'تعذر إرسال الترخيص.')
                        } finally {
                          setSubmittingStage(null)
                        }
                      }}
                      leftIcon={<Send className="w-4 h-4" />}
                    >
                      إرسال الترخيص
                    </HamoolaButton>
                  </div>
                </div>
                {renderMissing(legacyLicenseReadiness)}
              </HamoolaCard>
            ) : (
              <HamoolaCard className="p-5 border-[#E2E8F0] bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">3. تراخيص النشاط ({isCompany ? 'شركة نقل' : 'مكتب نقل'})</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      عدد المسودات المسجلة: {partnerLicenses.length}
                    </p>
                  </div>
                  <HamoolaButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/onboarding/complete-profile')}
                    leftIcon={<Edit3 className="w-4 h-4" />}
                  >
                    إدارة التراخيص
                  </HamoolaButton>
                </div>
                {partnerLicenses.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                    {partnerLicenses.map((lic) => (
                      <div
                        key={lic.draftId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#0F172A]">{lic.activityKind}</div>
                          <div className="text-[11px] text-[#64748B]">
                            الرقم: {lic.licenseNumber || '—'} — الحالة: {lic.status}
                          </div>
                        </div>
                        <HamoolaButton
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={
                            !lic.licenseNumber ||
                            !lic.issuingAuthority ||
                            lic.status === 'Submitted' ||
                            lic.status === 'Approved'
                          }
                          isLoading={submittingStage === lic.draftId}
                          onClick={async () => {
                            setSubmittingStage(lic.draftId)
                            setError(null)
                            try {
                              await partnerOnboardingService.submitPartnerLicenseDraft(lic.draftId)
                              await refreshCurrentUser()
                              await loadReadiness()
                              setSuccessMsg('تم إرسال مسودة الترخيص للمراجعة.')
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'تعذر إرسال الترخيص.')
                            } finally {
                              setSubmittingStage(null)
                            }
                          }}
                          leftIcon={<Send className="w-4 h-4" />}
                        >
                          إرسال للمراجعة
                        </HamoolaButton>
                      </div>
                    ))}
                  </div>
                )}
              </HamoolaCard>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
