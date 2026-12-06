import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  createUnifiedAuthService,
  isExactAccessTokenCleared,
  localizeApiError,
  resolveApiMode,
  SHARED_WEB_STORAGE_PREFIX,
  type ApiMode,
  type CurrentUserInfo,
  type MockDemoPersonaKey,
  type SessionEvictionDetails,
  type StartRegistrationRequest,
  type StartRegistrationResponse,
  type SuspensionAppealSubmissionView,
} from '@hamoola/web-core'
import { SessionEvictionModal } from '@hamoola/web-ui'
import { apiClient, tokenStorage } from '../core/api/apiClient'

export interface CommercialRegistrationSession {
  registrationBindingId: string
  registrationAccessToken: string
  maskedPhoneNumber: string
  fullName: string
  phoneNumber: string
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
}

const REG_SESSION_KEY = 'hamoola_shipper_registration_session'

interface CommercialAuthContextValue {
  apiMode: ApiMode
  user: CurrentUserInfo | null
  isAuthenticated: boolean
  isLoading: boolean
  isCommercialApproved: boolean
  login: (phoneNumber: string, password: string) => Promise<CurrentUserInfo>
  loginDemoPersona: (persona: MockDemoPersonaKey) => Promise<CurrentUserInfo>
  logout: () => Promise<void>
  refreshCurrentUser: () => Promise<CurrentUserInfo | null>
  submitSuspensionAppeal: (
    message: string,
    contactPhone?: string
  ) => Promise<SuspensionAppealSubmissionView>
  changePassword: (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string
  ) => Promise<void>
  startPasswordRecovery: (phoneNumber: string) => Promise<{ recoveryRequestId: string }>
  verifyPasswordRecoveryOtp: (
    recoveryRequestId: string,
    otp: string
  ) => Promise<{ recoveryToken: string }>
  completePasswordRecovery: (
    recoveryToken: string,
    newPassword: string,
    confirmNewPassword: string
  ) => Promise<void>
  validateRegistrationPhone: (phoneNumber: string) => Promise<{
    isValid: boolean
    isAvailable: boolean
    phoneNumberE164?: string | null
  }>
  startRegistration: (payload: StartRegistrationRequest) => Promise<StartRegistrationResponse>
  verifyRegistrationOtp: (bindingId: string, otp: string, token: string) => Promise<void>
  resendRegistrationOtp: (bindingId: string, token: string) => Promise<void>
  completeRegistration: (bindingId: string, password: string, token: string) => Promise<void>
  deferVerification: () => Promise<{ profileId: string; verificationDeferredAtUtc: string }>
  uploadBusinessLogo: (file: File) => Promise<{ profileId: string; businessLogoDocumentId: string; fileName: string; fileSizeBytes: number; contentType: string }>
  deleteBusinessLogo: () => Promise<void>
  fetchBusinessLogoBlob: () => Promise<{ blob: Blob; objectUrl: string; contentType: string } | null>
  registrationSession: CommercialRegistrationSession | null
  saveRegistrationSession: (session: CommercialRegistrationSession) => void
  clearRegistrationSession: () => void
}

const CommercialAuthContext = createContext<CommercialAuthContextValue | null>(null)

export const CommercialAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const apiMode = resolveApiMode(import.meta.env.VITE_API_MODE)
  const [user, setUser] = useState<CurrentUserInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [eviction, setEviction] = useState<SessionEvictionDetails | null>(null)
  const [registrationSession, setRegistrationSession] =
    useState<CommercialRegistrationSession | null>(() => {
      try {
        const stored = sessionStorage.getItem(REG_SESSION_KEY)
        return stored ? JSON.parse(stored) : null
      } catch {
        return null
      }
    })

  const unifiedAuth = useMemo(
    () =>
      createUnifiedAuthService({
        apiClient,
        tokenStorage,
        mode: apiMode,
      }),
    [apiMode]
  )

  const saveRegistrationSession = useCallback((session: CommercialRegistrationSession) => {
    setRegistrationSession(session)
    sessionStorage.setItem(REG_SESSION_KEY, JSON.stringify(session))
  }, [])

  const clearRegistrationSession = useCallback(() => {
    setRegistrationSession(null)
    sessionStorage.removeItem(REG_SESSION_KEY)
  }, [])

  const refreshCurrentUser = useCallback(async (): Promise<CurrentUserInfo | null> => {
    if (!tokenStorage.getAccessToken() && !tokenStorage.getRefreshToken()) {
      setUser(null)
      setIsLoading(false)
      return null
    }
    try {
      const current = await unifiedAuth.fetchCurrentUser()
      setUser(current)
      if (!current) tokenStorage.clearTokens()
      return current
    } catch {
      setUser(null)
      tokenStorage.clearTokens()
      return null
    } finally {
      setIsLoading(false)
    }
  }, [unifiedAuth])

  useEffect(() => {
    void refreshCurrentUser()

    const handleLogout = () => {
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
    }
    const handleStorageSync = (e: StorageEvent) => {
      if (isExactAccessTokenCleared(e.key, e.newValue, SHARED_WEB_STORAGE_PREFIX)) {
        handleLogout()
      }
    }
    const handleEviction = (e: Event) => {
      const customEvent = e as CustomEvent<SessionEvictionDetails>
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
      setEviction(customEvent.detail)
    }

    window.addEventListener('hamoola:auth:logout', handleLogout)
    window.addEventListener('hamoola:session:evicted', handleEviction)
    window.addEventListener('storage', handleStorageSync)
    return () => {
      window.removeEventListener('hamoola:auth:logout', handleLogout)
      window.removeEventListener('hamoola:session:evicted', handleEviction)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [refreshCurrentUser])

  const login = useCallback(
    async (phoneNumber: string, password: string) => {
      try {
        const current = await unifiedAuth.login(phoneNumber, password)
        setUser(current)
        return current
      } catch (err) {
        throw new Error(localizeApiError(err, 'بيانات الدخول غير صحيحة.'))
      }
    },
    [unifiedAuth]
  )

  const loginDemoPersona = useCallback(
    async (persona: MockDemoPersonaKey) => {
      const current = await unifiedAuth.loginDemoPersona(persona)
      setUser(current)
      return current
    },
    [unifiedAuth]
  )

  const logout = useCallback(async () => {
    try {
      await unifiedAuth.logout()
    } finally {
      setUser(null)
      clearRegistrationSession()
    }
  }, [unifiedAuth, clearRegistrationSession])

  const submitSuspensionAppeal = useCallback(
    async (message: string, contactPhone?: string) => {
      try {
        return await unifiedAuth.submitSuspensionAppeal(message, contactPhone)
      } catch (err) {
        throw new Error(localizeApiError(err, 'تعذر إرسال طلب المراجعة.'))
      }
    },
    [unifiedAuth]
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string, confirmNewPassword: string) => {
      try {
        await unifiedAuth.changePassword(currentPassword, newPassword, confirmNewPassword)
      } catch (err) {
        throw new Error(localizeApiError(err, 'تعذر تحديث كلمة المرور.'))
      }
    },
    [unifiedAuth]
  )

  const fetchBusinessLogoBlob = useCallback(
    () => unifiedAuth.fetchBusinessLogoBlob(),
    [unifiedAuth]
  )

  const isCommercialApproved = Boolean(
    user?.commercialProfile?.status === 'Approved' ||
      user?.accountType === 'CompanyMerchant' ||
      user?.accountType === 'BusinessShipper'
  )

  return (
    <CommercialAuthContext.Provider
      value={{
        apiMode,
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        isCommercialApproved,
        login,
        loginDemoPersona,
        logout,
        refreshCurrentUser,
        submitSuspensionAppeal,
        changePassword,
        startPasswordRecovery: (phone) => unifiedAuth.startPasswordRecovery(phone),
        verifyPasswordRecoveryOtp: (id, otp) => unifiedAuth.verifyPasswordRecoveryOtp(id, otp),
        completePasswordRecovery: (tok, np, cnp) => unifiedAuth.completePasswordRecovery(tok, np, cnp),
        validateRegistrationPhone: (phone) => unifiedAuth.validateRegistrationPhone(phone),
        startRegistration: (payload) => unifiedAuth.startRegistration(payload),
        verifyRegistrationOtp: async (id, otp, token) => {
          await unifiedAuth.verifyRegistrationOtp(id, otp, token)
        },
        resendRegistrationOtp: async (id, token) => {
          await unifiedAuth.resendRegistrationOtp(id, token)
        },
        completeRegistration: async (id, password, token) => {
          await unifiedAuth.completeRegistration(id, password, token)
        },
        deferVerification: async () => {
          const result = await unifiedAuth.deferVerification()
          await refreshCurrentUser()
          return result
        },
        uploadBusinessLogo: async (file) => {
          const result = await unifiedAuth.uploadBusinessLogo(file)
          await refreshCurrentUser()
          return result
        },
        deleteBusinessLogo: async () => {
          await unifiedAuth.deleteBusinessLogo()
          await refreshCurrentUser()
        },
        fetchBusinessLogoBlob,
        registrationSession,
        saveRegistrationSession,
        clearRegistrationSession,
      }}
    >
      {children}
      {eviction && (
        <SessionEvictionModal
          eviction={eviction}
          onConfirm={() => {
            setEviction(null)
            window.location.href = '/auth/login'
          }}
        />
      )}
    </CommercialAuthContext.Provider>
  )
}

export function useCommercialAuth(): CommercialAuthContextValue {
  const ctx = useContext(CommercialAuthContext)
  if (!ctx) {
    throw new Error('useCommercialAuth must be used inside CommercialAuthProvider')
  }
  return ctx
}
