import type {
  ApiMode,
  ApiResponse,
  BusinessShipperKind,
  CompleteRegistrationResponse,
  CurrentUserInfo,
  DraftDocumentViewDto,
  DraftReadinessDto,
  IdentityCurrentUserView,
  PersonalIdentityDraftData,
  ProfileVerificationStatusView,
  RegistrationAccountTypeOption,
  RegistrationPhoneOperationResponse,
  RegistrationPhoneValidationResponse,
  StartRegistrationRequest,
  StartRegistrationResponse,
  SubmitDraftResponse,
  SuspendedAccountStatusView,
  SuspensionAppealSubmissionView,
  TokenPairResponse,
  TransportPartnerType,
  UserProfileDraftViewDto,
} from '../types/common'
import type { ApiRequestOptions } from './createApiClient'
import { buildDemoUser, mockSessionStore, type MockDemoPersonaKey } from './mockSessionStore'

export interface UnifiedApiClient {
  get: <T>(url: string, options?: ApiRequestOptions) => Promise<T>
  post: <T>(url: string, body?: unknown, options?: ApiRequestOptions) => Promise<T>
  put: <T>(url: string, body?: unknown, options?: ApiRequestOptions) => Promise<T>
  delete: <T>(url: string, options?: ApiRequestOptions) => Promise<T>
  upload: <T>(url: string, formData: FormData, options?: ApiRequestOptions) => Promise<T>
  getBlob?: (url: string, options?: ApiRequestOptions) => Promise<{
    blob: Blob
    objectUrl: string
    contentType: string
  }>
  refreshSession?: () => Promise<boolean>
}

export interface UnifiedTokenStorage {
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  setTokens: (accessToken: string, refreshToken: string) => void
  clearTokens: () => void
}

function unwrapApiData<T>(res: ApiResponse<T> | T, fallbackMsg: string): T {
  if (res && typeof res === 'object' && 'succeeded' in res) {
    const wrapped = res as ApiResponse<T>
    if (!wrapped.succeeded || wrapped.data === null || wrapped.data === undefined) {
      throw new Error(wrapped.message || fallbackMsg)
    }
    return wrapped.data
  }
  return res as T
}

export function resolveApiMode(explicit?: string | null): ApiMode {
  return explicit === 'live' ? 'live' : 'mock'
}

export function createUnifiedAuthService(deps: {
  apiClient: UnifiedApiClient
  tokenStorage: UnifiedTokenStorage
  mode?: ApiMode
}) {
  const { apiClient, tokenStorage, mode = 'mock' } = deps

  const fetchCurrentUser = async (): Promise<CurrentUserInfo | null> => {
    let token = tokenStorage.getAccessToken()
    if (mode === 'mock') {
      if (!token) return null
      return mockSessionStore.getStoredUser()
    }

    if (!token && tokenStorage.getRefreshToken() && apiClient.refreshSession) {
      const refreshed = await apiClient.refreshSession()
      if (refreshed) {
        token = tokenStorage.getAccessToken()
      }
    }
    if (!token) return null

    const identityRes = await apiClient.get<ApiResponse<IdentityCurrentUserView>>('/api/identity/auth/me')
    const identity = unwrapApiData(identityRes, 'تعذر التحقق من هوية المستخدم.')

    if (identity.isRestrictedAccess || identity.accountStatus === 'Suspended') {
      let suspension: SuspendedAccountStatusView | null = null
      try {
        const suspRes = await apiClient.get<ApiResponse<SuspendedAccountStatusView>>(
          '/api/identity/auth/suspension'
        )
        if (suspRes.succeeded && suspRes.data) {
          suspension = suspRes.data
        }
      } catch {
        suspension = null
      }

      return {
        userId: identity.userId,
        phoneNumber: '',
        fullName: null,
        accountType: null,
        profileType: null,
        roles: [],
        canEdit: false,
        profileCompleted: false,
        verification: null,
        accountStatus: identity.accountStatus,
        isRestrictedAccess: true,
        suspension,
      }
    }

    const profileRes = await apiClient.get<ApiResponse<Record<string, unknown>>>(
      '/api/user-management/profiles/me'
    )
    const profile = unwrapApiData(profileRes, 'تعذر تحميل ملف الحساب.')

    let verification = (profile.verification as ProfileVerificationStatusView | null | undefined) ?? null
    if (!verification) {
      try {
        const verRes = await apiClient.get<ApiResponse<ProfileVerificationStatusView>>(
          '/api/user-management/verifications/me'
        )
        if (verRes.succeeded && verRes.data) {
          verification = verRes.data
        }
      } catch {
        verification = null
      }
    }

    const accountType = (profile.accountType as string | null) ?? null
    const partnerTypeRaw = (profile.partnerType as string | null | undefined) ?? null
    const shipperKindRaw = (profile.shipperKind as string | null | undefined) ?? null

    let partnerType: TransportPartnerType | null =
      partnerTypeRaw === 'Company' || partnerTypeRaw === 'Office'
        ? partnerTypeRaw
        : accountType === 'TransportCompany'
          ? 'Company'
          : accountType === 'TransportOffice'
            ? 'Office'
            : null

    let shipperKind: BusinessShipperKind | null =
      shipperKindRaw === 'Individual' || shipperKindRaw === 'Establishment'
        ? shipperKindRaw
        : shipperKindRaw === 'Company'
          ? 'Establishment'
          : accountType === 'IndividualMerchant'
            ? 'Individual'
            : accountType === 'CompanyMerchant'
              ? 'Establishment'
              : null

    if (accountType === 'TransportPartner' && !partnerType) {
      try {
        const tpRes = await apiClient.get<ApiResponse<{ partnerType?: string }>>(
          '/api/user-management/transport-partners/me'
        )
        const rawPt = tpRes?.data?.partnerType
        if (rawPt === 'Company' || rawPt === 'Office') {
          partnerType = rawPt
        }
      } catch {
        partnerType = null
      }
    }

    if ((accountType === 'Shipper' || accountType === 'BusinessShipper') && !shipperKind) {
      try {
        const bsRes = await apiClient.get<ApiResponse<{ shipperKind?: string }>>(
          '/api/user-management/business-shippers/me/draft/commercial'
        )
        const rawSk = bsRes?.data?.shipperKind
        if (rawSk === 'Individual') shipperKind = 'Individual'
        else if (rawSk === 'Company' || rawSk === 'Establishment') shipperKind = 'Establishment'
      } catch {
        shipperKind = null
      }
    }

    return {
      userId: String(profile.userId || identity.userId),
      ownerAccountId: String(profile.ownerAccountId || profile.userId || identity.userId),
      phoneNumber: String(profile.phoneNumber || ''),
      fullName: (profile.fullName as string | null) ?? null,
      accountType,
      profileType: (profile.profileType as string | null) ?? null,
      partnerType,
      shipperKind,
      roles: Array.isArray(profile.roles) ? (profile.roles as string[]) : [],
      canEdit: Boolean(verification?.canEdit ?? profile.canEdit ?? true),
      profileCompleted: Boolean(profile.profileCompleted ?? profile.isIdentityApproved ?? false),
      verification,
      isIdentityApproved: Boolean(profile.isIdentityApproved ?? false),
      accountStatus: identity.accountStatus,
      isRestrictedAccess: false,
      suspension: null,
      businessLogoDocumentId: (profile.businessLogoDocumentId as string | null) ?? null,
      verificationDeferredAtUtc: (profile.verificationDeferredAtUtc as string | null) ?? null,
      profileRaw: profile,
    }
  }

  const login = async (
    phoneNumber: string,
    password: string,
    preferredPortal?: 'shipper' | 'partner'
  ): Promise<CurrentUserInfo> => {
    if (mode === 'mock') {
      const demoUser = mockSessionStore.loginByPhone(phoneNumber, preferredPortal)
      tokenStorage.setTokens('mock-access-token', 'mock-refresh-token')
      mockSessionStore.setStoredUser(demoUser)
      return demoUser
    }

    const res = await apiClient.post<ApiResponse<TokenPairResponse>>(
      '/api/identity/auth/login',
      { phoneNumber: phoneNumber.trim(), password },
      { skipAuth: true }
    )
    const tokens = unwrapApiData(res, 'بيانات الدخول غير صحيحة.')
    tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken)

    const currentUser = await fetchCurrentUser()
    if (!currentUser) {
      tokenStorage.clearTokens()
      throw new Error('تعذر جلب بيانات الحساب بعد تسجيل الدخول.')
    }
    return currentUser
  }

  const loginDemoPersona = async (persona: MockDemoPersonaKey): Promise<CurrentUserInfo> => {
    const demoUser = buildDemoUser(persona)
    tokenStorage.setTokens(`mock-${persona}-token`, `mock-${persona}-refresh`)
    mockSessionStore.setStoredUser(demoUser)
    return demoUser
  }

  const logout = async (): Promise<void> => {
    if (mode === 'live') {
      try {
        await apiClient.post('/api/identity/auth/logout', {})
      } catch {
        // Clear local session regardless of server network failure
      }
    }
    mockSessionStore.setStoredUser(null)
    tokenStorage.clearTokens()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hamoola:auth:logout'))
    }
  }

  const submitSuspensionAppeal = async (message: string, contactPhone?: string) => {
    if (mode === 'mock') {
      return {
        appealReferenceId: `APL-${Date.now()}`,
        userId: mockSessionStore.getStoredUser()?.userId || 'usr-mock',
        submittedAtUtc: new Date().toISOString(),
        supportChannel: 'WebPortal',
        status: 'Submitted',
      }
    }
    const res = await apiClient.post<ApiResponse<SuspensionAppealSubmissionView>>(
      '/api/identity/auth/suspension/appeal',
      { message: message.trim(), contactPhone: contactPhone?.trim() || null }
    )
    return unwrapApiData(res, 'تعذر إرسال طلب التوضيح.')
  }

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string
  ): Promise<void> => {
    if (mode === 'mock') return
    await apiClient.post('/api/identity/password/change', {
      currentPassword,
      newPassword,
      confirmNewPassword,
    })
  }

  const startPasswordRecovery = async (phoneNumber: string) => {
    if (mode === 'mock') {
      return {
        recoveryRequestId: `rec-mock-${Date.now()}`,
        expiresAtUtc: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      }
    }
    const res = await apiClient.post<ApiResponse<{ recoveryRequestId: string; expiresAtUtc: string }>>(
      '/api/identity/password/recovery/start',
      { phoneNumber: phoneNumber.trim() },
      { skipAuth: true }
    )
    return unwrapApiData(res, 'تعذر بدء استعادة كلمة المرور.')
  }

  const verifyPasswordRecoveryOtp = async (recoveryRequestId: string, otp: string) => {
    if (mode === 'mock') {
      return {
        recoveryToken: `rectok-mock-${recoveryRequestId}-${otp.trim()}`,
        expiresAtUtc: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }
    }
    const res = await apiClient.post<ApiResponse<{ recoveryToken: string; expiresAtUtc: string }>>(
      '/api/identity/password/recovery/verify',
      { recoveryRequestId, otp: otp.trim() },
      { skipAuth: true }
    )
    return unwrapApiData(res, 'رمز التحقق غير صحيح أو منتهي الصلاحية.')
  }

  const completePasswordRecovery = async (
    recoveryToken: string,
    newPassword: string,
    confirmNewPassword: string
  ): Promise<void> => {
    if (mode === 'mock') return
    await apiClient.post(
      '/api/identity/password/recovery/complete',
      { recoveryToken, newPassword, confirmNewPassword },
      { skipAuth: true }
    )
  }

  const getAccountTypes = async (channel?: string) => {
    if (mode === 'mock') {
      return {
        options: [
          { code: 'Shipper', displayName: 'شاحن (عادي أو بملف تجاري)' },
          { code: 'TransportPartner', displayName: 'شريك نقل (شركة أو مكتب نقل)' },
        ],
      }
    }
    const q = channel ? `?channel=${encodeURIComponent(channel)}` : ''
    return apiClient.get<{ options?: RegistrationAccountTypeOption[] }>(
      `/api/user-management/account-types${q}`,
      { skipAuth: true }
    )
  }

  const validateRegistrationPhone = async (phoneNumber: string) => {
    if (mode === 'mock') {
      const clean = phoneNumber.replace(/[\s()-]/g, '').trim()
      return { isValid: clean.length >= 9, isAvailable: true, phoneNumberE164: clean }
    }
    return apiClient.post<RegistrationPhoneValidationResponse>(
      '/api/user-management/registrations/phone/validate',
      { phoneNumber: phoneNumber.trim() },
      { skipAuth: true }
    )
  }

  const startRegistration = async (payload: StartRegistrationRequest): Promise<StartRegistrationResponse> => {
    if (mode === 'mock') {
      mockSessionStore.savePendingRegistration(payload.fullName, payload.phoneNumber, payload.accountType)
      const tail = payload.phoneNumber.slice(-4) || '0000'
      return {
        registrationBindingId: `reg-mock-${Date.now()}`,
        registrationAccessToken: 'mock-reg-token',
        registrationAccessTokenExpiresAtUtc: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        status: 'OtpSent',
        maskedPhoneNumber: `****${tail}`,
        otpExpiresAtUtc: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        resendAvailableAtUtc: new Date(Date.now() + 30 * 1000).toISOString(),
      }
    }
    return apiClient.post<StartRegistrationResponse>('/api/user-management/registrations', payload, {
      skipAuth: true,
    })
  }

  const recoverRegistration = async (payload: StartRegistrationRequest) => {
    if (mode === 'mock') return startRegistration(payload)
    return apiClient.post<StartRegistrationResponse>(
      '/api/user-management/registrations/recover',
      { registration: payload },
      { skipAuth: true }
    )
  }

  const verifyRegistrationOtp = async (bindingId: string, otp: string, registrationToken: string) => {
    if (mode === 'mock') {
      return {
        registrationBindingId: bindingId,
        status: 'PhoneVerified',
        maskedPhoneNumber: '****0000',
        failedAttempts: 0,
      } satisfies RegistrationPhoneOperationResponse
    }
    return apiClient.post<RegistrationPhoneOperationResponse>(
      `/api/user-management/registrations/${bindingId}/otp/verify`,
      { otp: otp.trim() },
      { registrationToken }
    )
  }

  const resendRegistrationOtp = async (bindingId: string, registrationToken: string) => {
    if (mode === 'mock') {
      return {
        registrationBindingId: bindingId,
        status: 'OtpSent',
        maskedPhoneNumber: '****0000',
        otpExpiresAtUtc: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        resendAvailableAtUtc: new Date(Date.now() + 30 * 1000).toISOString(),
        failedAttempts: 0,
      } satisfies RegistrationPhoneOperationResponse
    }
    return apiClient.post<RegistrationPhoneOperationResponse>(
      `/api/user-management/registrations/${bindingId}/otp/resend`,
      {},
      { registrationToken }
    )
  }

  const completeRegistration = async (bindingId: string, password: string, registrationToken: string) => {
    if (mode === 'mock') {
      const created = mockSessionStore.buildUserFromRegistration()
      mockSessionStore.setStoredUser(created)
      tokenStorage.setTokens('mock-access-token', 'mock-refresh-token')
      return {
        registrationBindingId: bindingId,
        status: 'Completed',
        identityUserId: created.userId,
        retryCount: 0,
      } satisfies CompleteRegistrationResponse
    }
    return apiClient.post<CompleteRegistrationResponse>(
      `/api/user-management/registrations/${bindingId}/complete`,
      { password },
      { registrationToken }
    )
  }

  const getPersonalIdentityDraft = async () => {
    const res = await apiClient.get<ApiResponse<UserProfileDraftViewDto>>(
      '/api/user-management/profiles/me/draft'
    )
    return unwrapApiData(res, 'تعذر تحميل مسودة الهوية الشخصية.')
  }

  const updatePersonalIdentityDraft = async (
    expectedEditVersion: number,
    data: PersonalIdentityDraftData
  ) => {
    const res = await apiClient.put<ApiResponse<UserProfileDraftViewDto>>(
      '/api/user-management/profiles/me/draft/identity',
      { expectedEditVersion, ...data }
    )
    return unwrapApiData(res, 'تعذر حفظ بيانات الهوية الشخصية.')
  }

  const getPersonalIdentityReadiness = async () => {
    const res = await apiClient.get<ApiResponse<DraftReadinessDto>>(
      '/api/user-management/profiles/me/draft/readiness'
    )
    return unwrapApiData(res, 'تعذر فحص جاهزية الهوية الشخصية.')
  }

  const submitPersonalIdentityDraft = async (expectedEditVersion: number) => {
    const res = await apiClient.post<ApiResponse<SubmitDraftResponse>>(
      '/api/user-management/profiles/me/draft/submit',
      { expectedEditVersion }
    )
    return unwrapApiData(res, 'تعذر إرسال الهوية الشخصية للمراجعة.')
  }

  const resumePersonalIdentityDraft = async (expectedEditVersion?: number) => {
    const res = await apiClient.post<ApiResponse<UserProfileDraftViewDto>>(
      '/api/user-management/profiles/me/draft/resume',
      { expectedEditVersion: expectedEditVersion ?? null }
    )
    return unwrapApiData(res, 'تعذر استئناف تحرير المسودة.')
  }

  const uploadPersonalIdentityDocument = async (
    documentType: string,
    expectedEditVersion: number,
    file: File
  ) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('documentType', documentType)
    fd.append('expectedEditVersion', String(expectedEditVersion))
    const res = await apiClient.upload<ApiResponse<DraftDocumentViewDto>>(
      '/api/user-management/profiles/me/draft/documents',
      fd
    )
    return unwrapApiData(res, 'تعذر رفع المستند.')
  }

  const replacePersonalIdentityDocument = async (
    documentId: string,
    expectedEditVersion: number,
    file: File
  ) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('expectedEditVersion', String(expectedEditVersion))
    const res = await apiClient.put<ApiResponse<DraftDocumentViewDto>>(
      `/api/user-management/profiles/me/draft/documents/${documentId}`,
      fd
    )
    return unwrapApiData(res, 'تعذر استبدال المستند.')
  }

  const deletePersonalIdentityDocument = async (documentId: string, expectedEditVersion: number) => {
    await apiClient.delete(
      `/api/user-management/profiles/me/draft/documents/${documentId}?expectedEditVersion=${expectedEditVersion}`
    )
  }

  const deferVerification = async () => {
    if (mode === 'mock') {
      const user = mockSessionStore.getStoredUser()
      const ts = new Date().toISOString()
      if (user) {
        mockSessionStore.setStoredUser({ ...user, verificationDeferredAtUtc: ts })
      }
      return { profileId: user?.userId || 'usr-mock', verificationDeferredAtUtc: ts }
    }
    const res = await apiClient.post<
      ApiResponse<{ profileId: string; verificationDeferredAtUtc: string }>
    >('/api/user-management/profiles/me/verification/defer', {})
    return unwrapApiData(res, 'تعذر تأجيل استكمال التوثيق.')
  }

  const uploadBusinessLogo = async (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    const res = await apiClient.put<
      ApiResponse<{ profileId: string; businessLogoDocumentId: string; fileName: string; fileSizeBytes: number; contentType: string }>
    >('/api/user-management/profiles/me/business-logo', fd)
    return unwrapApiData(res, 'تعذر رفع شعار المنشأة.')
  }

  const deleteBusinessLogo = async () => {
    await apiClient.delete('/api/user-management/profiles/me/business-logo')
  }

  const fetchBusinessLogoBlob = async () => {
    if (!apiClient.getBlob) return null
    return apiClient.getBlob('/api/user-management/profiles/me/business-logo/content')
  }

  const setTransportPartnerType = async (partnerType: TransportPartnerType) => {
    if (mode === 'mock') {
      mockSessionStore.updatePartnerType(partnerType)
      return { partnerType }
    }
    const res = await apiClient.put<ApiResponse<{ partnerType?: string }>>(
      '/api/user-management/transport-partners/me/partner-type',
      { partnerType }
    )
    return unwrapApiData(res, 'تعذر تحديد تصنيف شريك النقل.')
  }

  const initializeBusinessShipperKind = async (
    shipperKind: BusinessShipperKind,
    establishmentName?: string | null,
    commercialRegisterNumber?: string | null
  ) => {
    if (mode === 'mock') {
      mockSessionStore.upgradeShipperCommercialProfile(
        shipperKind,
        establishmentName,
        commercialRegisterNumber
      )
      return { shipperKind, status: 'Submitted' }
    }
    const res = await apiClient.put<ApiResponse<Record<string, unknown>>>(
      '/api/user-management/business-shippers/me/draft/commercial',
      {
        shipperKind,
        establishmentName: establishmentName?.trim() || null,
        commercialRegisterNumber: commercialRegisterNumber?.trim() || null,
      }
    )
    return unwrapApiData(res, 'تعذر تهيئة الملف التجاري للشاحن.')
  }

  return {
    mode,
    fetchCurrentUser,
    login,
    loginDemoPersona,
    logout,
    submitSuspensionAppeal,
    changePassword,
    startPasswordRecovery,
    verifyPasswordRecoveryOtp,
    completePasswordRecovery,
    getAccountTypes,
    validateRegistrationPhone,
    startRegistration,
    recoverRegistration,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    completeRegistration,
    getPersonalIdentityDraft,
    updatePersonalIdentityDraft,
    getPersonalIdentityReadiness,
    submitPersonalIdentityDraft,
    resumePersonalIdentityDraft,
    uploadPersonalIdentityDocument,
    replacePersonalIdentityDocument,
    deletePersonalIdentityDocument,
    deferVerification,
    uploadBusinessLogo,
    deleteBusinessLogo,
    fetchBusinessLogoBlob,
    setTransportPartnerType,
    initializeBusinessShipperKind,
  }
}
