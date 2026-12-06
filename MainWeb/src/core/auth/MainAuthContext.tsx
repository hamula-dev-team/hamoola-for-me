import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  createUnifiedAuthService,
  DEFAULT_WEB_PORTAL_URLS,
  isExactAccessTokenCleared,
  resolveApiMode,
  resolveAuthoritativePortalTarget,
  SHARED_WEB_STORAGE_PREFIX,
  type ApiMode,
  type BusinessShipperKind,
  type CurrentUserInfo,
  type MockDemoPersonaKey,
  type SessionEvictionDetails,
  type StartRegistrationRequest,
  type StartRegistrationResponse,
  type SuspensionAppealSubmissionView,
  type TransportPartnerType,
  type WebPostAuthDestination,
} from '@hamoola/web-core'
import { SessionEvictionModal } from '@hamoola/web-ui'
import { apiClient, tokenStorage } from '../api/apiClient'

export interface MainRegistrationSession {
  registrationBindingId: string
  registrationAccessToken: string
  maskedPhoneNumber: string
  fullName: string
  phoneNumber: string
  accountType: 'Shipper' | 'TransportPartner'
  partnerType?: TransportPartnerType
  shipperKind?: BusinessShipperKind
  wantsCommercialUpgrade?: boolean
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
}

export interface BlockedPortalAccessState {
  kind: 'mobile_only' | 'admin' | 'unknown'
  accountType: string | null
  adminUrl?: string
}

const REG_SESSION_KEY = 'hamoola_web_registration_session'

function getPortalUrls() {
  return {
    mainBase: '/',
    partnerBase: import.meta.env.VITE_PARTNER_PORTAL_URL || DEFAULT_WEB_PORTAL_URLS.partnerBase,
    shipperBase: import.meta.env.VITE_SHIPPER_PORTAL_URL || DEFAULT_WEB_PORTAL_URLS.shipperBase,
    adminUrl: import.meta.env.VITE_ADMIN_PORTAL_URL || DEFAULT_WEB_PORTAL_URLS.adminUrl,
  }
}

interface MainAuthContextValue {
  apiMode: ApiMode
  user: CurrentUserInfo | null
  isAuthenticated: boolean
  isLoading: boolean
  blockedAccess: BlockedPortalAccessState | null
  clearBlockedAccess: () => void
  login: (phoneNumber: string, password: string, preferredPortal?: 'shipper' | 'partner') => Promise<CurrentUserInfo>
  loginDemoPersona: (persona: MockDemoPersonaKey) => Promise<CurrentUserInfo>
  logout: () => Promise<void>
  refreshCurrentUser: () => Promise<CurrentUserInfo | null>
  resolveDestination: (currentUser: CurrentUserInfo) => WebPostAuthDestination
  redirectToAuthoritativePortal: (
    currentUser: CurrentUserInfo,
    navigateInMain: (to: string, opts?: { replace?: boolean }) => void
  ) => void
  submitSuspensionAppeal: (
    message: string,
    contactPhone?: string
  ) => Promise<SuspensionAppealSubmissionView>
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
  verifyRegistrationOtp: (bindingId: string, otp: string, token: string) => Promise<unknown>
  resendRegistrationOtp: (bindingId: string, token: string) => Promise<unknown>
  completeRegistration: (bindingId: string, password: string, token: string) => Promise<unknown>
  setTransportPartnerType: (partnerType: TransportPartnerType) => Promise<unknown>
  initializeBusinessShipperKind: (
    shipperKind: BusinessShipperKind,
    establishmentName?: string | null
  ) => Promise<unknown>
  registrationSession: MainRegistrationSession | null
  saveRegistrationSession: (session: MainRegistrationSession) => void
  clearRegistrationSession: () => void
}

const MainAuthContext = createContext<MainAuthContextValue | null>(null)

export const MainAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const apiMode = resolveApiMode(import.meta.env.VITE_API_MODE)
  const [user, setUser] = useState<CurrentUserInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [eviction, setEviction] = useState<SessionEvictionDetails | null>(null)
  const [blockedAccess, setBlockedAccess] = useState<BlockedPortalAccessState | null>(null)
  const [registrationSession, setRegistrationSession] =
    useState<MainRegistrationSession | null>(() => {
      try {
        const stored = sessionStorage.getItem(REG_SESSION_KEY)
        return stored ? JSON.parse(stored) : null
      } catch {
        return null
      }
    })

  const unifiedAuth = useMemo(
    () => createUnifiedAuthService({ apiClient, tokenStorage, mode: apiMode }),
    [apiMode]
  )

  const saveRegistrationSession = useCallback((session: MainRegistrationSession) => {
    setRegistrationSession(session)
    sessionStorage.setItem(REG_SESSION_KEY, JSON.stringify(session))
  }, [])

  const clearRegistrationSession = useCallback(() => {
    setRegistrationSession(null)
    sessionStorage.removeItem(REG_SESSION_KEY)
  }, [])

  const clearBlockedAccess = useCallback(() => setBlockedAccess(null), [])

  const refreshCurrentUser = useCallback(async (): Promise<CurrentUserInfo | null> => {
    const token = tokenStorage.getAccessToken()
    const refreshToken = tokenStorage.getRefreshToken()
    if (!token && !refreshToken) {
      setUser(null)
      setIsLoading(false)
      return null
    }
    try {
      const current = await unifiedAuth.fetchCurrentUser()
      setUser(current)
      if (!current) {
        tokenStorage.clearTokens()
      }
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
      const detail = (e as CustomEvent<SessionEvictionDetails>).detail
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
      setEviction(detail)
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

  const login = async (
    phoneNumber: string,
    password: string,
    preferredPortal?: 'shipper' | 'partner'
  ): Promise<CurrentUserInfo> => {
    setBlockedAccess(null)
    const current = await unifiedAuth.login(phoneNumber, password, preferredPortal)
    setUser(current)
    return current
  }

  const loginDemoPersona = async (persona: MockDemoPersonaKey): Promise<CurrentUserInfo> => {
    setBlockedAccess(null)
    const current = await unifiedAuth.loginDemoPersona(persona)
    setUser(current)
    return current
  }

  const logout = async () => {
    setBlockedAccess(null)
    setUser(null)
    await unifiedAuth.logout()
  }

  const resolveDestination = useCallback(
    (currentUser: CurrentUserInfo): WebPostAuthDestination =>
      resolveAuthoritativePortalTarget(currentUser, getPortalUrls()),
    []
  )

  const redirectToAuthoritativePortal = useCallback(
    (
      currentUser: CurrentUserInfo,
      navigateInMain: (to: string, opts?: { replace?: boolean }) => void
    ) => {
      const dest = resolveDestination(currentUser)
      if (dest.kind === 'suspended') {
        if (dest.targetPath.startsWith('/auth/')) {
          navigateInMain(dest.targetPath, { replace: true })
        } else {
          window.location.assign(dest.targetPath)
        }
        return
      }

      if (dest.kind === 'partner' || dest.kind === 'shipper') {
        window.location.assign(dest.targetPath)
        return
      }

      tokenStorage.clearTokens()
      setUser(null)
      setBlockedAccess({
        kind: dest.kind,
        accountType: dest.accountType,
        adminUrl: dest.kind === 'admin' ? dest.adminUrl : undefined,
      })
    },
    [resolveDestination]
  )

  return (
    <MainAuthContext.Provider
      value={{
        apiMode,
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        blockedAccess,
        clearBlockedAccess,
        login,
        loginDemoPersona,
        logout,
        refreshCurrentUser,
        resolveDestination,
        redirectToAuthoritativePortal,
        submitSuspensionAppeal: unifiedAuth.submitSuspensionAppeal,
        startPasswordRecovery: unifiedAuth.startPasswordRecovery,
        verifyPasswordRecoveryOtp: unifiedAuth.verifyPasswordRecoveryOtp,
        completePasswordRecovery: unifiedAuth.completePasswordRecovery,
        validateRegistrationPhone: unifiedAuth.validateRegistrationPhone,
        startRegistration: unifiedAuth.startRegistration,
        verifyRegistrationOtp: unifiedAuth.verifyRegistrationOtp,
        resendRegistrationOtp: unifiedAuth.resendRegistrationOtp,
        completeRegistration: unifiedAuth.completeRegistration,
        setTransportPartnerType: unifiedAuth.setTransportPartnerType,
        initializeBusinessShipperKind: unifiedAuth.initializeBusinessShipperKind,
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
    </MainAuthContext.Provider>
  )
}

export function useMainAuth(): MainAuthContextValue {
  const ctx = useContext(MainAuthContext)
  if (!ctx) {
    throw new Error('useMainAuth must be used inside MainAuthProvider')
  }
  return ctx
}
