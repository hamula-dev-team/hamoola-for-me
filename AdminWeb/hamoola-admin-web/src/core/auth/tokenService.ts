/**
 * Token and JWT Session Storage Service
 */

const ACCESS_TOKEN_KEY = 'hamoola_admin_access_token';
const REFRESH_TOKEN_KEY = 'hamoola_admin_refresh_token';

export interface DecodedJwtPayload {
  sub?: string;
  sid?: string;
  role?: string | string[];
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'?: string | string[];
  exp?: number;
  iat?: number;
  jti?: string;
  [key: string]: unknown;
}

export interface ParsedUserSession {
  userId: string;
  sessionId: string;
  roles: string[];
  expiresAtUtc: number;
}

export const tokenService = {
  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },

  clearTokens(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  hasRefreshToken(): boolean {
    return Boolean(this.getRefreshToken());
  },

  decodeToken(token: string): DecodedJwtPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const decodedJson = decodeURIComponent(
        atob(payloadBase64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(decodedJson) as DecodedJwtPayload;
    } catch {
      return null;
    }
  },

  getUserSession(): ParsedUserSession | null {
    const token = this.getAccessToken();
    if (!token) return null;

    const payload = this.decodeToken(token);
    if (!payload || !payload.sub) return null;

    // Check expiration
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return null;
    }

    // Extract roles from either 'role' or standard Microsoft ClaimType
    const rawRoles =
      payload.role ||
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
      [];
    const roles: string[] = Array.isArray(rawRoles)
      ? rawRoles
      : typeof rawRoles === 'string'
      ? [rawRoles]
      : [];

    return {
      userId: payload.sub,
      sessionId: payload.sid || '',
      roles,
      expiresAtUtc: (payload.exp || 0) * 1000,
    };
  },

  isAccessTokenExpired(): boolean {
    const token = this.getAccessToken();
    if (!token) return true;
    const payload = this.decodeToken(token);
    if (!payload || !payload.exp) return true;
    // Add 10 seconds buffer
    return payload.exp * 1000 < Date.now() + 10000;
  },
};
