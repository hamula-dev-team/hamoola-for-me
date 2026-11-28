import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { apiClient, tokenStorage, deviceStorage } from '../api/apiClient'
import { translate } from '../i18n'
import type { ApiResponse, CurrentUserInfo, TokenPairResponse } from '../api/types'
import { SessionEvictionModal, type SessionEvictionDetails } from '../../shared/components/SessionEvictionModal'

export interface RegistrationSession {
  registrationBindingId: string
  registrationAccessToken: string
  maskedPhoneNumber: string
  fullName: string
  phoneNumber: string
  accountType?: 'TransportOffice' | 'TransportCompany'
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
}

export interface LoginResult {
  requiresDeviceVerification: boolean
  challengeId?: string
  user?: CurrentUserInfo
}

const REGISTRATION_SESSION_KEY = 'hamoola_office_registration_session'

interface AuthContextType {
  user: CurrentUserInfo | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (phoneNumber: string, password: string) => Promise<LoginResult>
  verifyDeviceChallenge: (
    challengeId: string,
    otp: string
  ) => Promise<{ succeeded: boolean; isFirstDevice?: boolean; deviceId?: string; user?: CurrentUserInfo }>
  resendDeviceChallenge: (challengeId: string) => Promise<boolean>
  setPrimaryDevice: (deviceId: string) => Promise<boolean>
  logout: () => Promise<void>
  refreshCurrentUser: () => Promise<CurrentUserInfo | null>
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
    if (!token) {
      setUser(null)
      setIsLoading(false)
      return null
    }

    try {
      const response = await apiClient.get<ApiResponse<CurrentUserInfo>>('/api/me')
      if (response.succeeded && response.data) {
        setUser(response.data)
        return response.data
      } else {
        setUser(null)
        tokenStorage.clearTokens()
        return null
      }
    } catch {
      setUser(null)
      tokenStorage.clearTokens()
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshCurrentUser()

    const handleExternalLogout = () => {
      setUser(null)
      tokenStorage.clearTokens()
      setIsLoading(false)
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
    return () => {
      window.removeEventListener('hamoola:auth:logout', handleExternalLogout)
      window.removeEventListener('hamoola:session:evicted', handleEviction)
    }
  }, [refreshCurrentUser])

  const login = async (phoneNumber: string, password: string): Promise<LoginResult> => {
    const deviceId = deviceStorage.getDeviceId()
    const deviceName = deviceStorage.getDeviceName()
    const deviceSecretToken = deviceStorage.getDeviceSecretToken()

    const response = await apiClient.post<ApiResponse<TokenPairResponse & { requiresDeviceVerification?: boolean; challengeId?: string }>>(
      '/api/identity/auth/login',
      {
        phoneNumber,
        password,
        deviceId,
        deviceName,
        platform: 'Web',
        ...(deviceSecretToken ? { deviceSecretToken } : {}),
      },
      { skipAuth: true }
    )

    const resAny = response as unknown as { requiresDeviceVerification?: boolean; challengeId?: string; data?: TokenPairResponse & { requiresDeviceVerification?: boolean; challengeId?: string } }
    if (resAny.requiresDeviceVerification || resAny.data?.requiresDeviceVerification) {
      const challengeId = resAny.challengeId || resAny.data?.challengeId
      return {
        requiresDeviceVerification: true,
        challengeId,
      }
    }

    if (!response.succeeded || !response.data) {
      throw new Error(response.message || translate('auth.service.loginFailed'))
    }

    tokenStorage.setTokens(response.data.accessToken, response.data.refreshToken)
    if (response.data.deviceSecretToken) {
      deviceStorage.setDeviceSecretToken(response.data.deviceSecretToken)
    }

    const currentUser = await refreshCurrentUser()
    if (!currentUser) {
      throw new Error(translate('auth.service.fetchUserFailed'))
    }
    return {
      requiresDeviceVerification: false,
      user: currentUser,
    }
  }

  const verifyDeviceChallenge = async (
    challengeId: string,
    otp: string
  ): Promise<{ succeeded: boolean; isFirstDevice?: boolean; deviceId?: string; user?: CurrentUserInfo }> => {
    const response = await apiClient.post<ApiResponse<TokenPairResponse>>(
      '/api/identity/auth/device-challenge/verify',
      { challengeId, otp },
      { skipAuth: true }
    )

    if (!response.succeeded || !response.data) {
      throw new Error(response.message || translate('auth.service.invalidOtp'))
    }

    tokenStorage.setTokens(response.data.accessToken, response.data.refreshToken)
    if (response.data.deviceSecretToken) {
      deviceStorage.setDeviceSecretToken(response.data.deviceSecretToken)
    }

    if (response.data.isFirstDevice && response.data.deviceId) {
      return {
        succeeded: true,
        isFirstDevice: true,
        deviceId: response.data.deviceId,
      }
    }

    const currentUser = await refreshCurrentUser()
    return {
      succeeded: true,
      isFirstDevice: false,
      deviceId: response.data.deviceId,
      user: currentUser || undefined,
    }
  }

  const resendDeviceChallenge = async (challengeId: string): Promise<boolean> => {
    try {
      const response = await apiClient.post<ApiResponse<unknown>>(
        '/api/identity/auth/device-challenge/resend',
        { challengeId },
        { skipAuth: true }
      )
      return response.succeeded
    } catch {
      return false
    }
  }

  const setPrimaryDevice = async (deviceId: string): Promise<boolean> => {
    try {
      const response = await apiClient.post<ApiResponse<unknown>>(
        `/api/identity/devices/${deviceId}/set-primary`
      )
      return response.succeeded
    } catch {
      return false
    }
  }

  const logout = async () => {
    try {
      if (tokenStorage.getAccessToken()) {
        await apiClient.post('/api/identity/auth/logout')
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      tokenStorage.clearTokens()
      setUser(null)
      clearRegistrationSession()
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        verifyDeviceChallenge,
        resendDeviceChallenge,
        setPrimaryDevice,
        logout,
        refreshCurrentUser,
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
