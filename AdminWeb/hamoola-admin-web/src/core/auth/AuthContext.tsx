import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { tokenService, type ParsedUserSession } from './tokenService';
import { apiClient, deviceStorage, type ApiResponse } from '../api/apiClient';
import { API_ENDPOINTS } from '../api/endpoints';
import { AdminSessionEvictionModal, type AdminSessionEvictionDetails } from '../../shared/components/AdminSessionEvictionModal';

export interface AuthUser {
  id: string;
  sessionId: string;
  roles: string[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isVerificationReviewer: boolean;
  isFinanceAdmin: boolean;
  isSupport: boolean;
}

interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  deviceSecretToken?: string;
  deviceId?: string;
  isFirstDevice?: boolean;
}

export interface AdminLoginResult {
  requiresDeviceVerification: boolean;
  challengeId?: string;
  maskedPhoneNumber?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (phoneNumber: string, password: string) => Promise<AdminLoginResult>;
  verifyDeviceChallenge: (
    challengeId: string,
    otp: string
  ) => Promise<{ succeeded: boolean; isFirstDevice?: boolean; deviceId?: string }>;
  resendDeviceChallenge: (challengeId: string) => Promise<boolean>;
  setPrimaryDevice: (deviceId: string) => Promise<boolean>;
  logout: () => Promise<void>;
  hasRole: (role: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapSessionToUser(session: ParsedUserSession): AuthUser {
  const roles = session.roles;
  return {
    id: session.userId,
    sessionId: session.sessionId,
    roles,
    isSuperAdmin: roles.includes('SuperAdmin'),
    isAdmin: roles.includes('Admin') || roles.includes('SuperAdmin'),
    isVerificationReviewer:
      roles.includes('VerificationReviewer') || roles.includes('SuperAdmin') || roles.includes('Admin'),
    isFinanceAdmin: roles.includes('FinanceAdmin') || roles.includes('SuperAdmin'),
    isSupport: roles.includes('Support') || roles.includes('SuperAdmin'),
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [eviction, setEviction] = useState<AdminSessionEvictionDetails | null>(null);

  const initAuth = useCallback(() => {
    const session = tokenService.getUserSession();
    if (session) {
      setUser(mapSessionToUser(session));
    } else {
      setUser(null);
      tokenService.clearTokens();
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    initAuth();

    const handleAuthExpired = () => {
      setUser(null);
    };

    const handleEviction = (e: Event) => {
      const customEvent = e as CustomEvent<AdminSessionEvictionDetails>;
      setUser(null);
      tokenService.clearTokens();
      setIsLoading(false);
      setEviction(customEvent.detail);
    };

    window.addEventListener('hamoola-auth-expired', handleAuthExpired);
    window.addEventListener('hamoola:session:evicted', handleEviction);
    return () => {
      window.removeEventListener('hamoola-auth-expired', handleAuthExpired);
      window.removeEventListener('hamoola:session:evicted', handleEviction);
    };
  }, [initAuth]);

  const login = async (phoneNumber: string, password: string): Promise<AdminLoginResult> => {
    const deviceId = deviceStorage.getDeviceId();
    const deviceName = deviceStorage.getDeviceName();
    const deviceSecretToken = deviceStorage.getDeviceSecretToken();

    const res = await apiClient.post<ApiResponse<LoginResponseData & { requiresDeviceVerification?: boolean; challengeId?: string; maskedPhoneNumber?: string }>>(
      API_ENDPOINTS.IDENTITY.ADMIN_LOGIN,
      {
        phoneNumber,
        password,
        deviceId,
        deviceName,
        platform: 'WebAdmin',
        ...(deviceSecretToken ? { deviceSecretToken } : {}),
      }
    );

    const resAny = res as unknown as { requiresDeviceVerification?: boolean; challengeId?: string; maskedPhoneNumber?: string; data?: { requiresDeviceVerification?: boolean; challengeId?: string; maskedPhoneNumber?: string } };
    if (resAny.requiresDeviceVerification || resAny.data?.requiresDeviceVerification) {
      return {
        requiresDeviceVerification: true,
        challengeId: resAny.challengeId || resAny.data?.challengeId,
        maskedPhoneNumber: resAny.maskedPhoneNumber || resAny.data?.maskedPhoneNumber,
      };
    }

    if (res.succeeded && res.data) {
      tokenService.setTokens(res.data.accessToken, res.data.refreshToken);
      if (res.data.deviceSecretToken) {
        deviceStorage.setDeviceSecretToken(res.data.deviceSecretToken);
      }
      const session = tokenService.getUserSession();
      if (session) {
        setUser(mapSessionToUser(session));
      } else {
        throw new Error('تعذر قراءة بيانات الجلسة من التوكن.');
      }
      return { requiresDeviceVerification: false };
    } else {
      throw new Error(res.message || 'فشل تسجيل الدخول.');
    }
  };

  const verifyDeviceChallenge = async (
    challengeId: string,
    otp: string
  ): Promise<{ succeeded: boolean; isFirstDevice?: boolean; deviceId?: string }> => {
    setIsLoading(true);
    try {
      const res = await apiClient.post<ApiResponse<LoginResponseData>>(
        API_ENDPOINTS.IDENTITY.VERIFY_DEVICE_CHALLENGE,
        { challengeId, otp }
      );

      if (!res.succeeded || !res.data) {
        throw new Error(res.message || 'رمز التحقق غير صحيح.');
      }

      tokenService.setTokens(res.data.accessToken, res.data.refreshToken);
      if (res.data.deviceSecretToken) {
        deviceStorage.setDeviceSecretToken(res.data.deviceSecretToken);
      }
      const session = tokenService.getUserSession();
      if (session) {
        setUser(mapSessionToUser(session));
      }

      return {
        succeeded: true,
        isFirstDevice: res.data.isFirstDevice,
        deviceId: res.data.deviceId,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const resendDeviceChallenge = async (challengeId: string): Promise<boolean> => {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        API_ENDPOINTS.IDENTITY.RESEND_DEVICE_CHALLENGE,
        { challengeId }
      );
      return res.succeeded;
    } catch {
      return false;
    }
  };

  const setPrimaryDevice = async (deviceId: string): Promise<boolean> => {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        API_ENDPOINTS.IDENTITY.SET_PRIMARY_DEVICE(deviceId)
      );
      return res.succeeded;
    } catch {
      return false;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      if (tokenService.getAccessToken()) {
        await apiClient.post(API_ENDPOINTS.IDENTITY.LOGOUT);
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      tokenService.clearTokens();
      setUser(null);
    }
  };

  const hasRole = useCallback(
    (required: string | string[]): boolean => {
      if (!user) return false;
      if (user.isSuperAdmin) return true;
      const requiredList = Array.isArray(required) ? required : [required];
      return requiredList.some((r) => user.roles.includes(r));
    },
    [user]
  );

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
        hasRole,
      }}
    >
      {children}
      {eviction && (
        <AdminSessionEvictionModal
          eviction={eviction}
          onConfirm={() => {
            setEviction(null);
            window.location.href = '/login';
          }}
        />
      )}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
