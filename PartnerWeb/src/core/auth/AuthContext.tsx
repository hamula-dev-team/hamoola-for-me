import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import {
  createUnifiedAuthService,
  isExactAccessTokenCleared,
  localizeApiError,
  resolveApiMode,
  SHARED_WEB_STORAGE_PREFIX,
  type TransportPartnerType,
} from '@hamoola/web-core'
import { apiClient, tokenStorage } from '../api/apiClient'
import type { CurrentUserInfo, SuspensionAppealSubmissionView } from '../api/types'
import { SessionEvictionModal, type SessionEvictionDetails } from '../../shared/components/SessionEvictionModal'
import { resolveMainAuthEntryUrl } from '../../shared/utils/partnerNavigation'

export interface RegistrationSession {
  registrationBindingId: string
  registrationAccessToken: string
  maskedPhoneNumber: string
  fullName: string
  phoneNumber: string
  accountType?: 'TransportPartner' | 'TransportOffice' | 'TransportCompany'
  partnerType?: TransportPartnerType
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
}

const REGISTRATION_SESSION_KEY = `${SHARED_WEB_STORAGE_PREFIX}_registration_session`

export function resolveEffectivePartnerType(user: CurrentUserInfo | null): TransportPartnerType | null {
  if (!user) return null
  if (user.partnerType === 'Company' || user.partnerType === 'Office') {
    return user.partnerType
  }
  if (user.accountType === 'TransportCompany') return 'Company'
  if (user.accountType === 'TransportOffice') return 'Office'
  return null
}

interface AuthContextType {
  user: CurrentUserInfo | null
  partnerType: TransportPartnerType | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (phoneNumber: string, password: string) => Promise<CurrentUserInfo>
  logout: () => Promise<void>
  refreshCurrentUser: () => Promise<CurrentUserInfo | null>
  setTransportPartnerType: (partnerType: TransportPartnerType) => Promise<void>
  submitSuspensionAppeal: (message: string, contactPhone?: string) => Promise<SuspensionAppealSubmissionView>
  changePassword: (currentPassword: string, newPassword: string, confirmNewPassword: string) => Promise<void>
  deferVerification: () => Promise<{ profileId: string; verificationDeferredAtUtc: string }>
  uploadBusinessLogo: (file: File) => Promise<{ profileId: string; businessLogoDocumentId: string; fileName: string; fileSizeBytes: number; contentType: string }>
  deleteBusinessLogo: () => Promise<void>
  fetchBusinessLogoBlob: () => Promise<{ blob: Blob; objectUrl: string; contentType: string } | null>
  registrationSession: RegistrationSession | null
  saveRegistrationSession: (session: RegistrationSession) => void
  clearRegistrationSession: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUserInfo | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [eviction, setEviction] = useState<SessionEvictionDetails | null>(null)
  const [registrationSession, setRegistrationSession] = useState<RegistrationSession | null>(() => {
    try {
      const stored = sessionStorage.getItem(REGISTRATION_SESSION_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const apiMode = resolveApiMode(import.meta.env.VITE_API_MODE)
  const unifiedAuth = useMemo(
    () =>
      createUnifiedAuthService({
        apiClient,
        tokenStorage,
        mode: apiMode,
      }),
    [apiMode]
  )

  const saveRegistrationSession = useCallback((session: RegistrationSession) => {
    setRegistrationSession(session)
    sessionStorage.setItem(REGISTRATION_SESSION_KEY, JSON.stringify(session))
  }, [])

  const clearRegistrationSession = useCallback(() => {
    setRegistrationSession(null)
    sessionStorage.removeItem(REGISTRATION_SESSION_KEY)
  }, [])

  const refreshCurrentUser = useCallback(async (): Promise<CurrentUserInfo | null> => {
    const token = tokenStorage.getAccessToken()
    const refreshToken = tokenStorage.getRefreshToken()
    if (!token && !refreshToken) {
      setUser(null)
      setIsLoading(false)
      return null
    }

    try {
      const currentUser = await unifiedAuth.fetchCurrentUser()
      setUser(currentUser)
      if (!currentUser) {
        tokenStorage.clearTokens()
      }
      return currentUser
    } catch {
      setUser(null)
      tokenStorage.clearTokens()
      return null
    } finally {
      setIsLoading(false)
    }
  }, [unifiedAuth])

  useEffect(() => {
    refreshCurrentUser()

    const handleExternalLogout = () => {
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
    }

    const handleStorageSync = (e: StorageEvent) => {
      if (isExactAccessTokenCleared(e.key, e.newValue, SHARED_WEB_STORAGE_PREFIX)) {
        handleExternalLogout()
      }
    }

    const handleEviction = (e: Event) => {
      const customEvent = e as CustomEvent<SessionEvictionDetails>
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
      setEviction(customEvent.detail)
    }

    window.addEventListener('hamoola:auth:logout', handleExternalLogout)
    window.addEventListener('hamoola:session:evicted', handleEviction)
    window.addEventListener('storage', handleStorageSync)
    return () => {
      window.removeEventListener('hamoola:auth:logout', handleExternalLogout)
      window.removeEventListener('hamoola:session:evicted', handleEviction)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [refreshCurrentUser])

  const login = async (phoneNumber: string, password: string): Promise<CurrentUserInfo> => {
    try {
      const currentUser = await unifiedAuth.login(phoneNumber, password)
      setUser(currentUser)
      return currentUser
    } catch (err: unknown) {
      throw new Error(localizeApiError(err, 'تعذر تسجيل الدخول. تأكد من رقم الهاتف وكلمة المرور.'))
    }
  }

  const logout = async () => {
    try {
      await unifiedAuth.logout()
    } finally {
      setUser(null)
      tokenStorage.clearTokens()
      clearRegistrationSession()
    }
  }

  const setTransportPartnerType = useCallback(
    async (partnerType: TransportPartnerType) => {
      await unifiedAuth.setTransportPartnerType(partnerType)
      await refreshCurrentUser()
    },
    [unifiedAuth, refreshCurrentUser]
  )

  const submitSuspensionAppeal = async (
    message: string,
    contactPhone?: string
  ): Promise<SuspensionAppealSubmissionView> => {
    try {
      return await unifiedAuth.submitSuspensionAppeal(message, contactPhone)
    } catch (err: unknown) {
      throw new Error(localizeApiError(err, 'تعذر إرسال طلب التوضيح.'))
    }
  }

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string
  ): Promise<void> => {
    try {
      await unifiedAuth.changePassword(currentPassword, newPassword, confirmNewPassword)
    } catch (err: unknown) {
      throw new Error(localizeApiError(err, 'تعذر تحديث كلمة المرور.'))
    }
  }

  const deferVerification = useCallback(async () => {
    const result = await unifiedAuth.deferVerification()
    await refreshCurrentUser()
    return result
  }, [unifiedAuth, refreshCurrentUser])

  const uploadBusinessLogo = useCallback(
    async (file: File) => {
      const result = await unifiedAuth.uploadBusinessLogo(file)
      await refreshCurrentUser()
      return result
    },
    [unifiedAuth, refreshCurrentUser]
  )

  const deleteBusinessLogo = useCallback(async () => {
    await unifiedAuth.deleteBusinessLogo()
    await refreshCurrentUser()
  }, [unifiedAuth, refreshCurrentUser])

  const fetchBusinessLogoBlob = useCallback(
    () => unifiedAuth.fetchBusinessLogoBlob(),
    [unifiedAuth]
  )

  const partnerType = useMemo(() => resolveEffectivePartnerType(user), [user])

  return (
    <AuthContext.Provider
      value={{
        user,
        partnerType,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        refreshCurrentUser,
        setTransportPartnerType,
        submitSuspensionAppeal,
        changePassword,
        deferVerification,
        uploadBusinessLogo,
        deleteBusinessLogo,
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
            window.location.assign(
              resolveMainAuthEntryUrl('/auth/login/partner', {
                mainPortalEnvUrl: import.meta.env.VITE_MAIN_PORTAL_URL,
              })
            )
          }}
        />
      )}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
