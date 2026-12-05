import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { tokenService, type ParsedUserSession } from './tokenService';
import { apiClient, deviceStorage, refreshAccessToken, type ApiResponse } from '../api/apiClient';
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

interface AuthContextValue {
  apiMode: 'mock' | 'live';
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (phoneNumber: string, password: string) => Promise<void>;
  loginDemoAdmin: (role: 'SuperAdmin' | 'Admin' | 'VerificationReviewer' | 'FinanceAdmin') => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (role: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clearVerificationClaimStorage() {
  for (const store of [window.sessionStorage, window.localStorage]) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && key.startsWith('hamoola_verification_claim_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => store.removeItem(key));
  }
}

function buildMockJwt(role: string): string {
  const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const payloadObj = {
    sub: `adm-mock-${role.toLowerCase()}`,
    sid: `sid-mock-${Date.now()}`,
    role: [role],
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
  };
  const json = JSON.stringify(payloadObj);
  const payload = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.mock`;
}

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
  const apiMode: 'mock' | 'live' = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock';
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [eviction, setEviction] = useState<AdminSessionEvictionDetails | null>(null);

  const initAuth = useCallback(async () => {
    try {
      let session = tokenService.getUserSession();
      if (!session && apiMode === 'live' && tokenService.hasRefreshToken()) {
        await refreshAccessToken();
        session = tokenService.getUserSession();
      }

      if (session) {
        setUser(mapSessionToUser(session));
      } else {
        setUser(null);
        tokenService.clearTokens();
      }
    } finally {
      setIsLoading(false);
    }
  }, [apiMode]);

  useEffect(() => {
    void initAuth();

    const handleAuthExpired = () => {
      tokenService.clearTokens();
      clearVerificationClaimStorage();
      setUser(null);
      setIsLoading(false);
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'hamoola_admin_access_token' && !e.newValue) {
        handleAuthExpired();
      }
    };

    const handleEviction = (e: Event) => {
      const customEvent = e as CustomEvent<AdminSessionEvictionDetails>;
      setUser(null);
      tokenService.clearTokens();
      clearVerificationClaimStorage();
      setIsLoading(false);
      setEviction(customEvent.detail);
    };

    window.addEventListener('hamoola-auth-expired', handleAuthExpired);
    window.addEventListener('hamoola:session:evicted', handleEviction);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('hamoola-auth-expired', handleAuthExpired);
      window.removeEventListener('hamoola:session:evicted', handleEviction);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [initAuth]);

  const loginDemoAdmin = async (
    role: 'SuperAdmin' | 'Admin' | 'VerificationReviewer' | 'FinanceAdmin'
  ): Promise<void> => {
    const token = buildMockJwt(role);
    tokenService.setTokens(token, `mock-refresh-${role}`);
    const session = tokenService.getUserSession();
    if (session) {
      setUser(mapSessionToUser(session));
    }
  };

  const login = async (phoneNumber: string, password: string): Promise<void> => {
    if (apiMode === 'mock') {
      const role = phoneNumber.endsWith('0001') ? 'VerificationReviewer' : 'SuperAdmin';
      await loginDemoAdmin(role);
      return;
    }

    const deviceId = deviceStorage.getDeviceId();
    const deviceName = deviceStorage.getHttpSafeDeviceName();
    const deviceSecretToken = deviceStorage.getDeviceSecretToken();

    const res = await apiClient.post<ApiResponse<LoginResponseData>>(
      API_ENDPOINTS.IDENTITY.ADMIN_LOGIN,
      {
        phoneNumber: phoneNumber.trim(),
        password,
        deviceId,
        deviceName,
        platform: 'WebAdmin',
        ...(deviceSecretToken ? { deviceSecretToken } : {}),
      }
    );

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
    } else {
      throw new Error(res.message || 'فشل تسجيل الدخول.');
    }
  };

  const logout = async (): Promise<void> => {
    try {
      if (apiMode === 'live' && tokenService.getAccessToken()) {
        await apiClient.post(API_ENDPOINTS.IDENTITY.LOGOUT);
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      tokenService.clearTokens();
      clearVerificationClaimStorage();
      window.location.replace('/login');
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
        apiMode,
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        loginDemoAdmin,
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
