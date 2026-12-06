import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  translateBackendFieldKey,
  type DraftDocumentViewDto,
  type DraftReadinessDto,
  type PersonalIdentityDraftData,
  type UserProfileDraftViewDto,
} from '@hamoola/web-core'
import { AlertCircle, ArrowLeft, ArrowRight, Building2, CheckCircle2, Save, Send, User } from 'lucide-react'
import { Button, Card, Input } from '@hamoola/web-ui'
import { DraftDocumentSlot } from '../components/DraftDocumentSlot'
import {
  commercialOnboardingService,
  type CommercialActivityOption,
  type CommercialMerchantDraftViewDto,
  type CompanyLegalFormOption,
} from '../services/commercialOnboardingService'
import { useCommercialAuth } from '../state/CommercialAuthContext'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, refreshCurrentUser, deferVerification } = useCommercialAuth()
  const { refreshWorkspace } = useCommercialWorkspace()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [identityDraft, setIdentityDraft] = useState<UserProfileDraftViewDto | null>(null)
  const [identityReadiness, setIdentityReadiness] = useState<DraftReadinessDto | null>(null)
  const [commercialDraft, setCommercialDraft] = useState<CommercialMerchantDraftViewDto | null>(null)
  const [commercialReadiness, setCommercialReadiness] = useState<DraftReadinessDto | null>(null)
  const [legalForms, setLegalForms] = useState<CompanyLegalFormOption[]>([])
  const [activities, setActivities] = useState<CommercialActivityOption[]>([])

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

  const [companyLegalName, setCompanyLegalName] = useState('')
  const [tradeName, setTradeName] = useState('')
  const [legalFormCode, setLegalFormCode] = useState('')
  const [crNumber, setCrNumber] = useState('')
  const [taxNumber, setTaxNumber] = useState('')
  const [issuingOffice, setIssuingOffice] = useState('')
  const [registrationDate, setRegistrationDate] = useState('')
  const [renewalOrExpiryDate, setRenewalOrExpiryDate] = useState('')
  const [governorate, setGovernorate] = useState('')
  const [registeredAddress, setRegisteredAddress] = useState('')
  const [officialEmail, setOfficialEmail] = useState('')
  const [officialPhone, setOfficialPhone] = useState('')
  const [registeredActivitiesText, setRegisteredActivitiesText] = useState('')
  const [representativeCapacity, setRepresentativeCapacity] = useState('المدير العام')
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>([])

  const loadAll = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const canQueryStage2 = Boolean(user?.isIdentityApproved || user?.verification?.status === 'Approved')
      const [idD, idR, cD, cR, lf, act] = await Promise.allSettled([
        commercialOnboardingService.getIdentityDraft(),
        commercialOnboardingService.getIdentityReadiness(),
        canQueryStage2 ? commercialOnboardingService.getCommercialDraft() : Promise.resolve(null),
        canQueryStage2 ? commercialOnboardingService.getCommercialReadiness() : Promise.resolve(null),
        commercialOnboardingService.getLegalForms(),
        commercialOnboardingService.getCommercialActivities(),
      ])

      if (lf.status === 'fulfilled') setLegalForms(lf.value)
      if (act.status === 'fulfilled') setActivities(act.value)
      if (idR.status === 'fulfilled') setIdentityReadiness(idR.value)
      if (cR.status === 'fulfilled') setCommercialReadiness(cR.value)

      if (idD.status === 'fulfilled') {
        const d = idD.value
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

      if (cD.status === 'fulfilled' && cD.value) {
        const cd = cD.value
        setCommercialDraft(cd)
        setSelectedActivityIds(cd.selectedActivityIds || [])
        const cm = cd.companyMerchant
        if (cm) {
          setCompanyLegalName(cm.companyLegalName || '')
          setTradeName(cm.tradeName || '')
          setLegalFormCode(cm.legalFormCode || cm.legalForm || '')
          setCrNumber(cm.commercialRegistrationNumber || '')
          setTaxNumber(cm.taxNumber || '')
          setIssuingOffice(cm.issuingOffice || '')
          setRegistrationDate(cm.registrationDate || '')
          setRenewalOrExpiryDate(cm.renewalOrExpiryDate || '')
          setGovernorate(cm.governorate || '')
          setRegisteredAddress(cm.registeredAddress || '')
          setOfficialEmail(cm.officialEmail || '')
          setOfficialPhone(cm.officialPhone || '')
          setRegisteredActivitiesText(cm.registeredActivitiesText || '')
          setRepresentativeCapacity(cm.representative?.representativeCapacity || 'المدير العام')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل البيانات.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const identityLocked =
    identityDraft?.draftStatus === 'Submitted' ||
    identityDraft?.draftStatus === 'UnderReview' ||
    identityDraft?.draftStatus === 'Approved'
  const commercialLocked =
    commercialDraft?.draftStatus === 'Submitted' ||
    commercialDraft?.draftStatus === 'UnderReview' ||
    commercialDraft?.isCommercialApproved === true

  const findDoc = (docs: DraftDocumentViewDto[] | undefined, type: string) =>
    docs?.find((d) => d.documentType.toLowerCase() === type.toLowerCase()) || null

  const saveStep = async () => {
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    try {
      if (step === 1 && identityDraft && !identityLocked) {
        const updated = await commercialOnboardingService.saveIdentityDraft(identityDraft.editVersion, {
          ...identityForm,
          issueDate: identityForm.issueDate || null,
          expiryDate: identityForm.expiryDate || null,
          dateOfBirth: identityForm.dateOfBirth || null,
        })
        setIdentityDraft(updated)
        setIdentityReadiness(await commercialOnboardingService.getIdentityReadiness())
        setSuccessMsg('تم حفظ الهوية الشخصية.')
      } else if (step === 2 && commercialDraft && !commercialLocked) {
        const updated = await commercialOnboardingService.saveCompanyDraft({
          expectedEditVersion: commercialDraft.editVersion,
          companyLegalName: companyLegalName.trim() || null,
          tradeName: tradeName.trim() || null,
          legalFormCode: legalFormCode || null,
          commercialRegistrationNumber: crNumber.trim() || null,
          taxNumber: taxNumber.trim() || null,
          issuingOffice: issuingOffice.trim() || null,
          registrationDate: registrationDate || null,
          renewalOrExpiryDate: renewalOrExpiryDate || null,
          governorate: governorate.trim() || null,
          registeredAddress: registeredAddress.trim() || null,
          officialEmail: officialEmail.trim() || null,
          officialPhone: officialPhone.trim() || null,
          registeredActivitiesText: registeredActivitiesText.trim() || null,
          representativeCapacity: representativeCapacity.trim() || null,
          representationBasis: 'CompanyDocuments',
          selectedActivityIds,
        })
        setCommercialDraft(updated)
        setCommercialReadiness(await commercialOnboardingService.getCommercialReadiness())
        await refreshWorkspace()
        setSuccessMsg('تم حفظ بيانات المنشأة.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الحفظ.')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-8 text-center text-xs font-semibold text-[#64748B]">
        جاري التحميل...
      </div>
    )
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-[#0F172A]">توثيق المنشأة التجارية</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
            لوحة التحكم
          </Button>
          {step !== 3 && (
            <Button variant="outline" size="sm" isLoading={isSaving} onClick={saveStep} leftIcon={<Save className="w-4 h-4" />}>
              حفظ المسودة
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs font-bold">
        {[
          { n: 1 as const, label: '1. هوية المفوض' },
          { n: 2 as const, label: '2. بيانات المنشأة' },
          { n: 3 as const, label: '3. الإرسال' },
        ].map((item) => (
          <button
            key={item.n}
            type="button"
            onClick={() => setStep(item.n)}
            className={`py-2.5 px-3 rounded-xl border cursor-pointer transition-colors ${
              step === item.n
                ? 'bg-[#ECFDF5] border-[#047857] text-[#047857]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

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

      <Card className="p-5 sm:p-7 space-y-6">
        {step === 1 && (
          <>
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E2E8F0]">
              <User className="w-5 h-5 text-[#047857]" />
              <h2 className="text-base font-bold text-[#0F172A]">هوية المفوض بالتوقيع</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <Input label="الاسم الأول *" disabled={identityLocked} value={identityForm.firstName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, firstName: e.target.value }))} />
              <Input label="اسم الأب *" disabled={identityLocked} value={identityForm.fatherName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, fatherName: e.target.value }))} />
              <Input label="اسم الجد *" disabled={identityLocked} value={identityForm.grandfatherName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, grandfatherName: e.target.value }))} />
              <Input label="اللقب *" disabled={identityLocked} value={identityForm.familyName || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, familyName: e.target.value }))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">نوع الوثيقة</label>
                <select
                  disabled={identityLocked}
                  value={identityForm.identityType || 'NationalIdCard'}
                  onChange={(e) => setIdentityForm((p) => ({ ...p, identityType: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm bg-white"
                >
                  <option value="NationalIdCard">بطاقة شخصية</option>
                  <option value="Passport">جواز سفر</option>
                </select>
              </div>
              <Input label="رقم الهوية *" dir="ltr" className="text-left font-mono" disabled={identityLocked} value={identityForm.nationalId || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, nationalId: e.target.value }))} />
              <Input label="جهة الإصدار *" disabled={identityLocked} value={identityForm.issuingAuthority || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, issuingAuthority: e.target.value }))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <Input label="مكان الميلاد *" disabled={identityLocked} value={identityForm.placeOfBirth || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, placeOfBirth: e.target.value }))} />
              <Input label="تاريخ الميلاد *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.dateOfBirth || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, dateOfBirth: e.target.value }))} />
              <Input label="تاريخ الإصدار *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.issueDate || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, issueDate: e.target.value }))} />
              <Input label="تاريخ الانتهاء *" type="date" dir="ltr" disabled={identityLocked} value={identityForm.expiryDate || ''} onChange={(e) => setIdentityForm((p) => ({ ...p, expiryDate: e.target.value }))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E2E8F0]">
              {(['PersonalPhoto', 'IdentityFront', 'IdentityBack', 'IdentitySelfie'] as const).map((docType) => (
                <DraftDocumentSlot
                  key={docType}
                  title={translateBackendFieldKey(docType)}
                  required
                  accept="image/jpeg,image/png"
                  disabled={identityLocked || !identityDraft}
                  currentDocument={findDoc(identityDraft?.documents, docType)}
                  onUpload={async (file) => {
                    if (!identityDraft) return
                    await commercialOnboardingService.uploadIdentityDoc(docType, identityDraft.editVersion, file)
                    setIdentityDraft(await commercialOnboardingService.getIdentityDraft())
                  }}
                  onDelete={async (id) => {
                    if (!identityDraft) return
                    await commercialOnboardingService.deleteIdentityDoc(id, identityDraft.editVersion)
                    setIdentityDraft(await commercialOnboardingService.getIdentityDraft())
                  }}
                />
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E2E8F0]">
              <Building2 className="w-5 h-5 text-[#047857]" />
              <h2 className="text-base font-bold text-[#0F172A]">السجل التجاري والمنشأة</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input label="الاسم القانوني *" disabled={commercialLocked} value={companyLegalName} onChange={(e) => setCompanyLegalName(e.target.value)} />
              <Input label="الاسم التجاري" disabled={commercialLocked} value={tradeName} onChange={(e) => setTradeName(e.target.value)} />
              <Input label="رقم السجل التجاري *" dir="ltr" className="text-left font-mono" disabled={commercialLocked} value={crNumber} onChange={(e) => setCrNumber(e.target.value)} />
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">الشكل القانوني *</label>
                <select
                  disabled={commercialLocked}
                  value={legalFormCode}
                  onChange={(e) => setLegalFormCode(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm bg-white"
                >
                  <option value="">اختر الشكل القانوني</option>
                  {legalForms.map((lf) => (
                    <option key={lf.id} value={lf.code}>
                      {lf.arabicName || lf.nameAr || lf.code}
                    </option>
                  ))}
                </select>
              </div>
              <Input label="الرقم الضريبي" dir="ltr" className="text-left font-mono" disabled={commercialLocked} value={taxNumber} onChange={(e) => setTaxNumber(e.target.value)} />
              <Input label="جهة إصدار السجل *" disabled={commercialLocked} value={issuingOffice} onChange={(e) => setIssuingOffice(e.target.value)} />
              <Input label="تاريخ الإصدار *" type="date" dir="ltr" disabled={commercialLocked} value={registrationDate} onChange={(e) => setRegistrationDate(e.target.value)} />
              <Input label="تاريخ الانتهاء" type="date" dir="ltr" disabled={commercialLocked} value={renewalOrExpiryDate} onChange={(e) => setRenewalOrExpiryDate(e.target.value)} />
              <Input label="المحافظة *" disabled={commercialLocked} value={governorate} onChange={(e) => setGovernorate(e.target.value)} />
              <Input label="العنوان الرسمي *" disabled={commercialLocked} value={registeredAddress} onChange={(e) => setRegisteredAddress(e.target.value)} />
              <Input label="البريد الرسمي" type="email" dir="ltr" className="text-left" disabled={commercialLocked} value={officialEmail} onChange={(e) => setOfficialEmail(e.target.value)} />
              <Input label="الهاتف الرسمي" type="tel" dir="ltr" className="text-left font-mono" disabled={commercialLocked} value={officialPhone} onChange={(e) => setOfficialPhone(e.target.value)} />
              <Input label="صفة المفوض *" disabled={commercialLocked} value={representativeCapacity} onChange={(e) => setRepresentativeCapacity(e.target.value)} />
              <Input label="النشاط التجاري *" disabled={commercialLocked} value={registeredActivitiesText} onChange={(e) => setRegisteredActivitiesText(e.target.value)} />
            </div>

            {activities.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-xs font-bold text-[#0F172A] block">الأنشطة التجارية</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activities.map((a) => {
                    const checked = selectedActivityIds.includes(a.id)
                    return (
                      <label
                        key={a.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          checked ? 'border-[#047857] bg-[#ECFDF5] text-[#065F46]' : 'border-[#E2E8F0] bg-white text-[#334155]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={commercialLocked}
                          checked={checked}
                          onChange={(e) =>
                            setSelectedActivityIds((prev) =>
                              e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id)
                            )
                          }
                        />
                        <span>{a.arabicName || a.nameAr || a.code}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E2E8F0]">
              {(['CommercialRegistryPdf', 'TaxCard', 'CombinedFormationDocument', 'RepresentativeAuthorization'] as const).map((docType) => (
                <DraftDocumentSlot
                  key={docType}
                  title={translateBackendFieldKey(docType)}
                  required={docType === 'CommercialRegistryPdf'}
                  disabled={commercialLocked || !commercialDraft}
                  currentDocument={findDoc(commercialDraft?.documents, docType)}
                  onUpload={async (file) => {
                    if (!commercialDraft) return
                    await commercialOnboardingService.uploadCommercialDoc(docType, commercialDraft.editVersion, file)
                    setCommercialDraft(await commercialOnboardingService.getCommercialDraft())
                  }}
                  onDelete={async (id) => {
                    if (!commercialDraft) return
                    await commercialOnboardingService.deleteCommercialDoc(id, commercialDraft.editVersion)
                    setCommercialDraft(await commercialOnboardingService.getCommercialDraft())
                  }}
                />
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">مراجعة وإرسال التوثيق</h2>

            <div className="rounded-xl border border-[#E2E8F0] p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">1. الهوية الشخصية</p>
                <p className="text-xs text-[#64748B] mt-0.5">الحالة: {identityDraft?.draftStatus || '—'}</p>
              </div>
              <Button
                variant="emerald"
                size="sm"
                disabled={!identityDraft || !identityReadiness?.isReady || identityLocked}
                isLoading={isSubmitting}
                onClick={async () => {
                  if (!identityDraft) return
                  setIsSubmitting(true)
                  setError(null)
                  try {
                    await commercialOnboardingService.submitIdentityDraft(identityDraft.editVersion)
                    await refreshCurrentUser()
                    await loadAll()
                    setSuccessMsg('تم إرسال ملف الهوية للمراجعة.')
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'تعذر الإرسال.')
                  } finally {
                    setIsSubmitting(false)
                  }
                }}
                leftIcon={<Send className="w-4 h-4" />}
              >
                إرسال الهوية
              </Button>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">2. ملف المنشأة التجارية</p>
                  <p className="text-xs text-[#64748B] mt-0.5">الحالة: {commercialDraft?.draftStatus || '—'}</p>
                </div>
                <Button
                  variant="emerald"
                  size="sm"
                  disabled={!commercialDraft || !commercialReadiness?.isReady || commercialLocked}
                  isLoading={isSubmitting}
                  onClick={async () => {
                    if (!commercialDraft) return
                    setIsSubmitting(true)
                    setError(null)
                    try {
                      await commercialOnboardingService.submitCommercialDraft(commercialDraft.editVersion)
                      await refreshCurrentUser()
                      navigate('/verification/pending', { replace: true })
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'تعذر الإرسال.')
                    } finally {
                      setIsSubmitting(false)
                    }
                  }}
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  إرسال المنشأة
                </Button>
              </div>
              {commercialReadiness && !commercialReadiness.isReady && (
                <p className="text-xs text-[#991B1B]">
                  نواقص: {[...commercialReadiness.missingFields, ...commercialReadiness.missingDocuments].map((f) => translateBackendFieldKey(f)).join('، ')}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
          {step > 1 ? (
            <Button variant="outline" onClick={() => setStep((s) => (s === 3 ? 2 : 1))} leftIcon={<ArrowRight className="w-4 h-4" />}>
              السابق
            </Button>
          ) : (
            <Button
              variant="ghost"
              onClick={async () => {
                try {
                  await deferVerification()
                } finally {
                  navigate('/dashboard', { replace: true })
                }
              }}
            >
              استكمال لاحقاً (الذهاب للوحة التحكم)
            </Button>
          )}
          {step < 3 && (
            <Button
              variant="emerald"
              onClick={async () => {
                await saveStep()
                setStep((s) => (s === 1 ? 2 : 3))
              }}
              rightIcon={<ArrowLeft className="w-4 h-4" />}
            >
              التالي
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
