import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EntityLogo3D, usePersistedBusinessLogo } from '@hamoola/web-ui'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { apiClient, deviceStorage } from '../../../core/api/apiClient'
import type { ApiResponse, DraftDocumentViewDto, UserProfileView } from '../../../core/api/types'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { CameraCaptureModal } from '../../../shared/components/CameraCaptureModal'
import {
  useOfficePreviewState,
  officePreviewStore,
} from '../../../shared/data/officeMockStore'
import { resolveOfficeDisplayName } from '../../../shared/utils/officeDisplay'
import {
  Building2,
  ShieldCheck,
  Monitor,
  Bell,
  Phone,
  Calendar,
  MapPin,
  Truck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  Check,
  Inbox,
  Route,
  Wallet,
  ArrowLeft,
  Upload,
  Camera,
  RotateCcw,
} from 'lucide-react'

type SettingsTab = 'profile' | 'verification' | 'devices' | 'preferences'

const VALID_TABS: SettingsTab[] = ['profile', 'verification', 'devices', 'preferences']

function detectBrowserLabel(fallback: string): string {
  if (typeof navigator === 'undefined' || !navigator.userAgent) return fallback
  const ua = navigator.userAgent
  let browser = fallback
  if (ua.includes('Edg/')) browser = 'Microsoft Edge'
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Google Chrome'
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox'
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari'

  let os = ''
  if (ua.includes('Windows')) os = 'Windows'
  else if (ua.includes('Mac OS')) os = 'macOS'
  else if (ua.includes('Android')) os = 'Android'
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS'
  else if (ua.includes('Linux')) os = 'Linux'

  return os ? `${browser} — ${os}` : browser
}

export const SettingsPage: React.FC = () => {
  const {
    user,
    refreshCurrentUser,
    changePassword,
    uploadBusinessLogo,
    deleteBusinessLogo,
    fetchBusinessLogoBlob,
  } = useAuth()
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const { preferences } = useOfficePreviewState()
  const persistedLogoUrl = usePersistedBusinessLogo(user?.businessLogoDocumentId, fetchBusinessLogoBlob)
  const [isUpdatingLogo, setIsUpdatingLogo] = useState(false)
  const [currentSessionInfo, setCurrentSessionInfo] = useState<{
    sessionId?: string
    refreshTokenExpiresAtUtc?: string | null
    expiresAtUtc?: string | null
  } | null>(null)

  const rawTab = searchParams.get('tab') as SettingsTab | null
  const activeTab: SettingsTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'profile'

  const [profile, setProfile] = useState<UserProfileView | null>(null)
  const [foundationData, setFoundationData] = useState<{
    legalEntityName?: string | null
    commercialRegistrationNumber?: string | null
    legalFormCode?: string | null
    registeredCommercialActivitiesText?: string | null
    commercialIssuingOffice?: string | null
    documents?: DraftDocumentViewDto[]
  } | null>(null)
  const [eligibility, setEligibility] = useState<{
    isIdentityApproved: boolean
    isFoundationApproved: boolean
    isOfficeApproved: boolean
    activities: Array<{
      activityKind: string
      authorizationStatus: string
      isApproved: boolean
      isOperationallyEligible: boolean
      licenseExpiryDate?: string | null
    }>
  } | null>(null)
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false)
  const [statusRefreshMessage, setStatusRefreshMessage] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const [currentPasswordInput, setCurrentPasswordInput] = useState('')
  const [newPasswordInput, setNewPasswordInput] = useState('')
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Office Profile & Preferences Form State
  const [officeNameInput, setOfficeNameInput] = useState(preferences.officeName)
  const [city, setCity] = useState(preferences.city)
  const [branches, setBranches] = useState(preferences.branches)
  const [operationalNotes, setOperationalNotes] = useState(preferences.operationalNotes)
  const [formError, setFormError] = useState<{ field?: 'officeName' | 'city'; message: string } | null>(null)

  useEffect(() => {
    setOfficeNameInput(preferences.officeName)
    setCity(preferences.city)
    setBranches(preferences.branches)
    setOperationalNotes(preferences.operationalNotes)
  }, [preferences.officeName, preferences.city, preferences.branches, preferences.operationalNotes])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const fetchProfile = useCallback(async () => {
    setIsLoadingProfile(true)
    try {
      const canQueryStage2 = Boolean(user?.isIdentityApproved || user?.verification?.status === 'Approved')
      const isUnifiedPartner = user?.accountType === 'TransportPartner'
      const isLegacyCompany = user?.accountType === 'TransportCompany'

      const foundationEndpoint = isUnifiedPartner
        ? '/api/user-management/transport-partners/me/draft/foundation'
        : isLegacyCompany
          ? '/api/user-management/transport-companies/me/draft/foundation'
          : '/api/user-management/transport-offices/me/draft/foundation'

      const eligibilityEndpoint = isUnifiedPartner
        ? '/api/user-management/transport-partners/me/eligibility'
        : isLegacyCompany
          ? '/api/user-management/transport-companies/me/eligibility'
          : '/api/user-management/transport-offices/me/operational-eligibility'

      const [profileRes, foundationRes, eligibilityRes] = await Promise.allSettled([
        apiClient.get<ApiResponse<UserProfileView>>('/api/user-management/profiles/me'),
        canQueryStage2 ? apiClient.get<ApiResponse<Record<string, unknown>>>(foundationEndpoint) : Promise.resolve(null),
        canQueryStage2 ? apiClient.get<ApiResponse<Record<string, unknown>>>(eligibilityEndpoint) : Promise.resolve(null),
      ])

      if (profileRes.status === 'fulfilled' && profileRes.value.succeeded && profileRes.value.data) {
        setProfile(profileRes.value.data)
      }
      try {
        const sessionRes = await apiClient.get<
          ApiResponse<{ sessionId?: string; refreshTokenExpiresAtUtc?: string | null; expiresAtUtc?: string | null }>
        >('/api/identity/sessions/current')
        if (sessionRes?.succeeded && sessionRes.data) {
          setCurrentSessionInfo(sessionRes.data)
        }
      } catch {
        // Optional session metadata
      }
      if (foundationRes.status === 'fulfilled' && foundationRes.value?.succeeded && foundationRes.value.data) {
        const raw = foundationRes.value.data
        const nestedFoundation = (raw.foundation as Record<string, unknown> | null | undefined) ?? raw
        setFoundationData({
          legalEntityName:
            (nestedFoundation.legalEntityName as string | null | undefined) ??
            (nestedFoundation.companyNameAr as string | null | undefined) ??
            null,
          commercialRegistrationNumber:
            (nestedFoundation.commercialRegistrationNumber as string | null | undefined) ?? null,
          legalFormCode:
            (nestedFoundation.legalFormCode as string | null | undefined) ??
            (nestedFoundation.legalFormNameAr as string | null | undefined) ??
            null,
          registeredCommercialActivitiesText:
            (nestedFoundation.registeredCommercialActivitiesText as string | null | undefined) ?? null,
          commercialIssuingOffice:
            (nestedFoundation.commercialIssuingOffice as string | null | undefined) ?? null,
          documents: raw.documents as DraftDocumentViewDto[] | undefined,
        })
      }
      if (
        eligibilityRes.status === 'fulfilled' &&
        eligibilityRes.value?.succeeded &&
        eligibilityRes.value.data
      ) {
        const elRaw = eligibilityRes.value.data
        const activeActivities = (elRaw.activeApprovedActivities as string[] | undefined) ?? []
        const rawActivities = elRaw.activities as
          | Array<{
              activityKind: string
              authorizationStatus: string
              isApproved: boolean
              isOperationallyEligible: boolean
              licenseExpiryDate?: string | null
            }>
          | undefined

        setEligibility({
          isIdentityApproved: Boolean(elRaw.isIdentityApproved),
          isFoundationApproved: Boolean(elRaw.isFoundationApproved),
          isOfficeApproved: Boolean(elRaw.isOfficeApproved ?? elRaw.isEligible),
          activities:
            rawActivities ??
            activeActivities.map((act) => ({
              activityKind: act,
              authorizationStatus: 'Approved',
              isApproved: true,
              isOperationallyEligible: true,
              licenseExpiryDate: null,
            })),
        })
      }
    } catch {
      // Fallback to AuthContext + dev preferences
    } finally {
      setIsLoadingProfile(false)
    }
  }, [user?.accountType, user?.isIdentityApproved, user?.verification?.status])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const handleTabChange = (tab: SettingsTab) => {
    setSearchParams({ tab })
  }

  const handleRefreshVerification = async () => {
    setIsRefreshingStatus(true)
    setStatusRefreshMessage(null)
    try {
      const [updated] = await Promise.all([refreshCurrentUser(), fetchProfile()])
      if (updated?.verification?.status === 'Approved') {
        setStatusRefreshMessage(t('dashboard.statusMessages.approved'))
      } else {
        const statusLabel =
          updated?.verification?.status === 'Submitted'
            ? t('dashboard.statusMessages.statusSubmitted')
            : updated?.verification?.status || t('dashboard.statusMessages.statusDraft')
        setStatusRefreshMessage(
          t('dashboard.statusMessages.refreshedPrefix', { status: statusLabel })
        )
      }
    } finally {
      setIsRefreshingStatus(false)
    }
  }

  const handleLogoFile = async (file: File) => {
    const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png'])
    if (!allowedTypes.has(file.type.toLowerCase())) {
      setToastMessage('يُسمح فقط بصور PNG أو JPG للشعار.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setToastMessage('الحد الأقصى لحجم الشعار 5 ميجابايت.')
      return
    }
    setIsUpdatingLogo(true)
    try {
      await uploadBusinessLogo(file)
      setToastMessage('تم حفظ شعار المنشأة في الخادم بنجاح.')
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : t('settings.profile.logoInvalidError'))
    } finally {
      setIsUpdatingLogo(false)
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const handleResetLogo = async () => {
    setIsUpdatingLogo(true)
    try {
      await deleteBusinessLogo()
      setToastMessage('تمت استعادة الشعار الافتراضي ثلاثي الأبعاد.')
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'تعذر حذف الشعار حالياً.')
    } finally {
      setIsUpdatingLogo(false)
    }
  }

  const handleSaveProfilePreferences = (e: React.FormEvent) => {
    e.preventDefault()
    if (!officeNameInput.trim()) {
      setFormError({ field: 'officeName', message: t('settings.profile.errors.officeNameRequired') })
      return
    }
    if (!city.trim()) {
      setFormError({ field: 'city', message: t('settings.profile.errors.cityRequired') })
      return
    }
    const latest = officePreviewStore.getState().preferences
    officePreviewStore.updatePreferences({
      ...latest,
      officeName: officeNameInput.trim(),
      city: city.trim(),
      branches: branches.trim(),
      operationalNotes: operationalNotes.trim(),
    })
    setFormError(null)
    setToastMessage(t('settings.profile.savedToast'))
  }

  const handleResetProfileForm = () => {
    setOfficeNameInput(preferences.officeName)
    setCity(preferences.city)
    setBranches(preferences.branches)
    setOperationalNotes(preferences.operationalNotes)
    setFormError(null)
  }

  const handleTogglePreference = (
    key: 'notifyNewOffers' | 'notifyTripUpdates' | 'notifyWalletChanges'
  ) => {
    const latest = officePreviewStore.getState().preferences
    officePreviewStore.updatePreferences({
      ...latest,
      [key]: !latest[key],
    })
    setToastMessage(t('settings.preferences.savedToast'))
  }

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return t('common.dash')
    try {
      return new Date(isoString).toLocaleDateString('ar-YE-u-ca-gregory-nu-latn', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return isoString
    }
  }

  const office = profile?.transportOffice
  const cr = office?.registryData
  const transportLicense = office?.transportLicenseData
  const verificationStatus = user?.verification?.status
  const officeDisplayName = resolveOfficeDisplayName({
    profileOfficeName: foundationData?.legalEntityName || office?.officeName,
    userFullName: user?.fullName,
    fallback: t('settings.profile.defaultOfficeName'),
  })
  const officeLogoUrl = persistedLogoUrl
  const isCustomLogo = Boolean(user?.businessLogoDocumentId)

  const isApproved = verificationStatus === 'Approved' || Boolean(eligibility?.isOfficeApproved)
  const isSubmitted = verificationStatus === 'Submitted' || verificationStatus === 'UnderReview'
  const isClarification =
    verificationStatus === 'ClarificationRequested' || verificationStatus === 'ActionRequired'
  const isRejected = verificationStatus === 'Rejected'

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordFeedback(null)
    if (!currentPasswordInput || !newPasswordInput) {
      setPasswordFeedback({ type: 'error', message: 'أدخل كلمة المرور الحالية والجديدة.' })
      return
    }
    if (newPasswordInput !== confirmNewPasswordInput) {
      setPasswordFeedback({ type: 'error', message: 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.' })
      return
    }
    setIsUpdatingPassword(true)
    try {
      await changePassword(currentPasswordInput, newPasswordInput, confirmNewPasswordInput)
      setCurrentPasswordInput('')
      setNewPasswordInput('')
      setConfirmNewPasswordInput('')
      setPasswordFeedback({ type: 'success', message: 'تم تحديث كلمة المرور بنجاح.' })
    } catch (err: unknown) {
      setPasswordFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور.',
      })
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const deviceId = deviceStorage.getDeviceId()
  const deviceName = deviceStorage.getDeviceName()
  const isTrustedDevice = Boolean(deviceStorage.getDeviceSecretToken())
  const browserLabel = detectBrowserLabel(t('settings.devices.unknownBrowser'))

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: t('settings.tabs.profile'), icon: <Building2 className="w-4 h-4" /> },
    { id: 'verification', label: t('settings.tabs.verification'), icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'devices', label: t('settings.tabs.devices'), icon: <Monitor className="w-4 h-4" /> },
    { id: 'preferences', label: t('settings.tabs.preferences'), icon: <Bell className="w-4 h-4" /> },
  ]

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-[#334155] flex items-center gap-2.5 text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div
          role="tablist"
          className="flex items-center gap-1 sm:gap-2 px-3 sm:px-6 overflow-x-auto border-b border-[#E2E8F0]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.id)}
                className={`min-h-[48px] px-3.5 py-3 text-xs sm:text-sm font-bold border-b-2 inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-[#FF6B00] text-[#FF6B00]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        <div className="p-4 sm:p-6">
          {/* TAB 1: Profile & Office Branding */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Identity & Logo Card */}
              <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-5 self-start">
                <div className="flex items-center gap-4">
                  <EntityLogo3D
                    entityKind="TransportOffice"
                    name={officeDisplayName}
                    logoUrl={officeLogoUrl}
                    size="lg"
                  />

                  <div className="min-w-0 space-y-1.5">
                    <h2 className="text-base sm:text-lg font-black text-[#0F172A] truncate">
                      {officeDisplayName}
                    </h2>
                    <div
                      className="text-xs font-mono tabular-nums text-[#64748B] flex items-center gap-1.5 justify-end"
                      dir="ltr"
                    >
                      <span>{user?.phoneNumber || t('common.dash')}</span>
                      <Phone className="w-3.5 h-3.5 text-[#94A3B8]" />
                    </div>
                    <StatusBadge status={verificationStatus} size="sm" />
                  </div>
                </div>

                {/* Office Logo Actions */}
                <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                  <span className="block text-xs font-bold text-[#334155]">
                    {t('settings.profile.logoTitle')}
                  </span>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => e.target.files?.[0] && handleLogoFile(e.target.files[0])}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isUpdatingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#FF6B00] hover:text-[#FF6B00] text-xs font-bold text-[#0F172A] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#FF6B00]" />
                      <span>{t('settings.profile.uploadLogoAction')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isUpdatingLogo}
                      onClick={() => setCameraOpen(true)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{t('settings.profile.cameraLogoAction')}</span>
                    </button>

                    {isCustomLogo && (
                      <button
                        type="button"
                        disabled={isUpdatingLogo}
                        onClick={handleResetLogo}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('settings.profile.resetLogoAction')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] text-xs">
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">{t('settings.profile.phoneLabel')}</dt>
                    <dd className="font-bold font-mono tabular-nums text-[#0F172A]" dir="ltr">
                      {user?.phoneNumber || t('common.dash')}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">{t('settings.profile.accountTypeLabel')}</dt>
                    <dd className="font-semibold text-[#0F172A]">
                      {user?.accountType === 'TransportOffice' || !user?.accountType
                        ? t('settings.profile.accountTypeTransportOffice')
                        : user.accountType}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">{t('settings.profile.createdAtLabel')}</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">
                      {formatDate(profile?.createdAtUtc)}
                    </dd>
                  </div>
                  <div className="pt-3 flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">{t('settings.profile.updatedAtLabel')}</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">
                      {formatDate(profile?.updatedAtUtc)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Office Profile Form */}
              <div className="lg:col-span-7 space-y-5">
                <h2 className="text-base font-bold text-[#0F172A] pb-3 border-b border-[#E2E8F0]">
                  {t('settings.profile.editFormTitle')}
                </h2>

                <form onSubmit={handleSaveProfilePreferences} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <HamoolaInput
                      id="settings-office-name"
                      label={t('settings.profile.officeNameLabel')}
                      type="text"
                      required
                      placeholder={t('settings.profile.officeNamePlaceholder')}
                      value={officeNameInput}
                      error={formError?.field === 'officeName' ? formError.message : undefined}
                      onChange={(e) => {
                        setOfficeNameInput(e.target.value)
                        if (formError?.field === 'officeName') setFormError(null)
                      }}
                    />

                    <HamoolaInput
                      id="settings-city"
                      label={t('settings.profile.cityLabel')}
                      type="text"
                      required
                      placeholder={t('settings.profile.cityPlaceholder')}
                      value={city}
                      error={formError?.field === 'city' ? formError.message : undefined}
                      onChange={(e) => {
                        setCity(e.target.value)
                        if (formError?.field === 'city') setFormError(null)
                      }}
                    />
                  </div>

                  <HamoolaInput
                    id="settings-branches"
                    label={t('settings.profile.branchesLabel')}
                    type="text"
                    placeholder={t('settings.profile.branchesPlaceholder')}
                    value={branches}
                    onChange={(e) => setBranches(e.target.value)}
                  />

                  <div>
                    <label
                      htmlFor="settings-notes"
                      className="block text-xs font-semibold text-[#334155] mb-1.5"
                    >
                      {t('settings.profile.notesLabel')}
                    </label>
                    <textarea
                      id="settings-notes"
                      rows={3}
                      value={operationalNotes}
                      onChange={(e) => setOperationalNotes(e.target.value)}
                      placeholder={t('settings.profile.notesPlaceholder')}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder-[#94A3B8] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <HamoolaButton
                      type="submit"
                      variant="primary"
                      size="md"
                      leftIcon={<Check className="w-4 h-4" />}
                    >
                      {t('settings.profile.saveAction')}
                    </HamoolaButton>

                    <HamoolaButton
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={handleResetProfileForm}
                    >
                      {t('settings.profile.resetAction')}
                    </HamoolaButton>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: Facility & Verification */}
          {activeTab === 'verification' && (
            <div className="space-y-6">
              {/* Verification Status Header Banner */}
              <div className="rounded-2xl bg-gradient-to-l from-[#0F172A] to-[#1E293B] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-bold text-white/75">
                      {t('settings.verification.sectionTitle')}
                    </span>
                    {isApproved ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10B981]/20 text-[#6EE7B7] border border-[#10B981]/40 text-xs font-bold">
                        <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                        <span>{t('dashboard.hero.badges.approved')}</span>
                      </span>
                    ) : isSubmitted ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/20 text-[#FCD34D] border border-[#F59E0B]/40 text-xs font-bold">
                        <Clock className="w-4 h-4 text-[#F59E0B]" />
                        <span>{t('dashboard.hero.badges.submitted')}</span>
                      </span>
                    ) : isClarification ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EA580C]/20 text-[#FDBA74] border border-[#EA580C]/40 text-xs font-bold">
                        <AlertTriangle className="w-4 h-4 text-[#EA580C]" />
                        <span>{t('dashboard.hero.badges.clarification')}</span>
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/40 text-xs font-bold">
                        <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
                        <span>{t('dashboard.hero.badges.rejected')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#94A3B8]/20 text-[#E2E8F0] border border-[#94A3B8]/40 text-xs font-bold">
                        <span>{t('dashboard.hero.badges.draft')}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {isApproved && (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-[#10B981]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t('dashboard.hero.activeBadge')}</span>
                    </span>
                  )}

                  <HamoolaButton
                    type="button"
                    variant="outline"
                    size="md"
                    isLoading={isRefreshingStatus}
                    onClick={handleRefreshVerification}
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    className="bg-white/10 border-white/25 text-white hover:bg-white/20"
                  >
                    {isRefreshingStatus
                      ? t('settings.verification.refreshingAction')
                      : t('settings.verification.refreshAction')}
                  </HamoolaButton>

                  {(isClarification || !verificationStatus || verificationStatus === 'Draft') && (
                    <Link
                      to="/onboarding/complete-profile"
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B00] hover:bg-[#E85D04] text-white text-xs font-bold transition-colors"
                    >
                      <span>{t('settings.verification.completeProfileAction')}</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  )}

                  {isRejected && (
                    <Link
                      to="/verification/rejected"
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-colors"
                    >
                      <span>{t('settings.verification.viewRejectionAction')}</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>

              {statusRefreshMessage && (
                <div
                  role="status"
                  className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs font-semibold text-[#065F46] flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>{statusRefreshMessage}</span>
                </div>
              )}

              {user?.verification && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#64748B]">
                      {t('settings.verification.submissionNumberLabel')}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#0F172A]" dir="ltr">
                      #{user.verification.submissionNumber}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#64748B]">
                      {t('settings.verification.submittedAtLabel')}
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {formatDate(user.verification.submittedAtUtc)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#64748B]">
                      {t('settings.verification.reviewedAtLabel')}
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {formatDate(user.verification.reviewedAtUtc)}
                    </span>
                  </div>
                </div>
              )}

              {(isClarification || isRejected) && user?.verification?.publicNotes && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] space-y-2">
                  <span className="text-xs font-bold block">
                    {t('dashboard.reviewerNotes.heading')}
                  </span>
                  <p className="text-xs font-semibold leading-relaxed">
                    {t('dashboard.reviewerNotes.quote', {
                      notes: user.verification.publicNotes,
                    })}
                  </p>
                  {isClarification ? (
                    <Link
                      to="/onboarding/complete-profile"
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#D97706] text-white text-xs font-bold rounded-lg hover:bg-[#B45309]"
                    >
                      <span>{t('dashboard.reviewerNotes.editLink')}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <p className="text-[11px] font-medium text-[#991B1B]">
                      {t('dashboard.reviewerNotes.rejectedLockedHint')}
                    </p>
                  )}
                </div>
              )}

              {isLoadingProfile && !profile ? (
                <div className="py-10 text-center space-y-3">
                  <div className="inline-block w-7 h-7 border-4 border-[#FF6B00] border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-semibold text-[#64748B]">
                    {t('settings.verification.loadingProfile')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Commercial Registry Data Card */}
                  <div className="lg:col-span-2 rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <h2 className="text-sm font-bold text-[#0F172A]">
                          {t('dashboard.commercialCard.title')}
                        </h2>
                      </div>

                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                          isApproved
                            ? 'text-[#065F46] bg-[#ECFDF5] border-[#BBF7D0]'
                            : isSubmitted
                            ? 'text-[#92400E] bg-[#FEF3C7] border-[#FDE68A]'
                            : 'text-[#334155] bg-[#F1F5F9] border-[#CBD5E1]'
                        }`}
                      >
                        {isApproved
                          ? t('dashboard.commercialCard.statusVerified')
                          : isSubmitted
                          ? t('dashboard.commercialCard.statusPending')
                          : t('dashboard.commercialCard.statusDraft')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.commercialCard.officeNameLabel')}
                        </span>
                        <span className="font-bold text-sm text-[#0F172A]">
                          {officeDisplayName}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.commercialCard.crNumberLabel')}
                        </span>
                        <span className="font-bold text-sm text-[#0F172A] font-mono tabular-nums" dir="ltr">
                          {foundationData?.commercialRegistrationNumber ||
                            cr?.registrationNumber ||
                            t('common.dash')}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.commercialCard.legalFormLabel')}
                        </span>
                        <span className="font-semibold text-[#0F172A]">
                          {foundationData?.legalFormCode ||
                            cr?.legalForm ||
                            t('dashboard.commercialCard.defaultLegalForm')}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.commercialCard.businessActivityLabel')}
                        </span>
                        <span className="font-semibold text-[#0F172A]">
                          {foundationData?.registeredCommercialActivitiesText ||
                            cr?.businessActivity ||
                            t('dashboard.commercialCard.defaultBusinessActivity')}
                        </span>
                      </div>

                      <div className="sm:col-span-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.commercialCard.registeredAddressLabel')}
                        </span>
                        <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
                          <span>
                            {foundationData?.commercialIssuingOffice ||
                              cr?.registeredAddress ||
                              t('common.dash')}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Transport License Card */}
                  <div className="rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-[#E2E8F0]">
                      <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                        <Truck className="w-5 h-5" />
                      </div>
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        {t('dashboard.licenseCard.title')}
                      </h2>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.licenseCard.licenseNumberLabel')}
                        </span>
                        <span className="font-bold text-sm text-[#0F172A] font-mono tabular-nums" dir="ltr">
                          {transportLicense?.licenseNumber || t('common.dash')}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B] block mb-1">
                          {t('dashboard.licenseCard.expiryDateLabel')}
                        </span>
                        <span className="font-bold text-[#0F172A] flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                          <span>
                            {transportLicense?.expiryDate ||
                              t('dashboard.licenseCard.validDefault')}
                          </span>
                        </span>
                      </div>

                      <div
                        className={`p-3 rounded-xl border flex items-center gap-2 ${
                          isApproved
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                            : isSubmitted
                            ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            isApproved ? 'text-[#10B981]' : 'text-[#D97706]'
                          }`}
                        />
                        <span className="font-semibold">
                          {isApproved
                            ? t('dashboard.licenseCard.statusApproved')
                            : isSubmitted
                            ? t('dashboard.licenseCard.statusSubmitted')
                            : t('dashboard.licenseCard.statusDraft')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Devices & Sessions */}
          {activeTab === 'devices' && (
            <div className="space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F172A]">
                  {t('settings.devices.title')}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F0F9FF] text-[#075985] border border-[#BAE6FD]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>{t('settings.devices.singleSessionBadge')}</span>
                </span>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">{deviceName}</div>
                      <div className="text-xs text-[#64748B] mt-0.5" dir="ltr">
                        {browserLabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>{t('settings.devices.activeSessionBadge')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white text-[#334155] border border-[#CBD5E1]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#FF6B00]" />
                      <span>
                        {isTrustedDevice
                          ? t('settings.devices.trustedDeviceBadge')
                          : t('settings.devices.currentBrowserBadge')}
                      </span>
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#E2E8F0] text-xs">
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
                    <dt className="text-[#64748B]">{t('settings.devices.platformLabel')}</dt>
                    <dd className="font-bold text-[#0F172A] mt-1">
                      {t('settings.devices.platformValue')}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
                    <dt className="text-[#64748B]">{t('settings.devices.sessionStatusLabel')}</dt>
                    <dd className="font-bold text-[#065F46] mt-1">
                      {t('settings.devices.sessionStatusValue')}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
                    <dt className="text-[#64748B]">{t('settings.devices.browserLabel')}</dt>
                    <dd className="font-semibold text-[#0F172A] mt-1" dir="ltr">
                      {browserLabel}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
                    <dt className="text-[#64748B]">{t('settings.devices.deviceIdLabel')}</dt>
                    <dd
                      className="font-mono tabular-nums font-semibold text-[#0F172A] mt-1 truncate"
                      dir="ltr"
                      title={deviceId}
                    >
                      {deviceId}
                    </dd>
                  </div>
                  {(currentSessionInfo?.refreshTokenExpiresAtUtc || currentSessionInfo?.expiresAtUtc) && (
                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-3 sm:col-span-2">
                      <dt className="text-[#64748B]">صلاحية الجلسة الحالية</dt>
                      <dd className="font-semibold text-[#0F172A] mt-1 tabular-nums">
                        مستمرة حتى {formatDate(currentSessionInfo.refreshTokenExpiresAtUtc || currentSessionInfo.expiresAtUtc)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <form
                onSubmit={handleChangePassword}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4"
              >
                <h3 className="text-sm font-bold text-[#0F172A]">تغيير كلمة المرور</h3>
                {passwordFeedback && (
                  <div
                    role="alert"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                      passwordFeedback.type === 'success'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                    }`}
                  >
                    {passwordFeedback.message}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <HamoolaInput
                    id="office-current-password"
                    label="كلمة المرور الحالية"
                    type="password"
                    dir="ltr"
                    className="text-left"
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                  />
                  <HamoolaInput
                    id="office-new-password"
                    label="كلمة المرور الجديدة"
                    type="password"
                    dir="ltr"
                    className="text-left"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                  />
                  <HamoolaInput
                    id="office-confirm-new-password"
                    label="تأكيد كلمة المرور"
                    type="password"
                    dir="ltr"
                    className="text-left"
                    value={confirmNewPasswordInput}
                    onChange={(e) => setConfirmNewPasswordInput(e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <HamoolaButton type="submit" variant="primary" size="sm" isLoading={isUpdatingPassword}>
                    حفظ كلمة المرور
                  </HamoolaButton>
                </div>
              </form>
            </div>
          )}

          {/* TAB 4: Notification Preferences */}
          {activeTab === 'preferences' && (
            <div className="space-y-4 max-w-3xl">
              <h2 className="text-base font-bold text-[#0F172A]">
                {t('settings.preferences.title')}
              </h2>

              <div className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] overflow-hidden">
                <div className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center shrink-0">
                      <Inbox className="w-5 h-5" />
                    </div>
                    <span id="pref-offers-label" className="text-sm font-bold text-[#0F172A]">
                      {t('settings.preferences.offersTitle')}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyNewOffers}
                    aria-labelledby="pref-offers-label"
                    onClick={() => handleTogglePreference('notifyNewOffers')}
                    className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <span
                      dir="ltr"
                      className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition-colors ${
                        preferences.notifyNewOffers ? 'bg-[#FF6B00]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          preferences.notifyNewOffers ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Route className="w-5 h-5" />
                    </div>
                    <span id="pref-trips-label" className="text-sm font-bold text-[#0F172A]">
                      {t('settings.preferences.tripsTitle')}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyTripUpdates}
                    aria-labelledby="pref-trips-label"
                    onClick={() => handleTogglePreference('notifyTripUpdates')}
                    className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <span
                      dir="ltr"
                      className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition-colors ${
                        preferences.notifyTripUpdates ? 'bg-[#FF6B00]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          preferences.notifyTripUpdates ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <span id="pref-wallet-label" className="text-sm font-bold text-[#0F172A]">
                      {t('settings.preferences.walletTitle')}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyWalletChanges}
                    aria-labelledby="pref-wallet-label"
                    onClick={() => handleTogglePreference('notifyWalletChanges')}
                    className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <span
                      dir="ltr"
                      className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition-colors ${
                        preferences.notifyWalletChanges ? 'bg-[#FF6B00]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          preferences.notifyWalletChanges ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <CameraCaptureModal
        isOpen={cameraOpen}
        title={t('settings.profile.logoModalTitle')}
        filePrefix="office-logo"
        onCapture={handleLogoFile}
        onClose={() => setCameraOpen(false)}
      />
    </div>
  )
}
