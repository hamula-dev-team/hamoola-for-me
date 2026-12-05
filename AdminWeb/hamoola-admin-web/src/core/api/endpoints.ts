/**
 * Hamoola Admin Portal API Endpoints Contract
 * Mapped to official backend routes
 */

export const API_ENDPOINTS = {
  // Identity Module
  IDENTITY: {
    LOGIN: '/api/identity/auth/login',
    ADMIN_LOGIN: '/api/identity/auth/admin/login',
    REFRESH: '/api/identity/auth/refresh',
    LOGOUT: '/api/identity/auth/logout',
    ME: '/api/identity/auth/me',
    CURRENT_SESSION: '/api/identity/sessions/current',
  },

  // Administration Module — Verification Queue & Cases
  VERIFICATION_QUEUE: '/api/administration/verification-queue',
  VERIFICATION_CASES: {
    CLAIM: (id: string) => `/api/administration/verification-cases/${id}/claim`,
    RENEW_CLAIM: (id: string, claimId: string) =>
      `/api/administration/verification-cases/${id}/claims/${claimId}/renew`,
    RELEASE_CLAIM: (id: string, claimId: string) =>
      `/api/administration/verification-cases/${id}/claims/${claimId}/release`,
    DETAILS: (id: string) => `/api/administration/verification-cases/${id}`,
    DOCUMENT_PREVIEW: (id: string, documentId: string) =>
      `/api/administration/verification-cases/${id}/documents/${documentId}/preview`,
    DOCUMENT_REVIEW: (id: string, documentId: string) =>
      `/api/administration/verification-cases/${id}/documents/${documentId}/review`,
    APPROVE: (id: string) => `/api/administration/verification-cases/${id}/decisions/approve`,
    REJECT: (id: string) => `/api/administration/verification-cases/${id}/decisions/reject`,
  },

  // Administration Module
  ADMINISTRATION: {
    EMPLOYEES: '/api/administration/employees',
    USERS: '/api/administration/users',
    USER_SUSPEND: (userId: string) => `/api/administration/users/${userId}/suspend`,
    USER_DISABLE: (userId: string) => `/api/administration/users/${userId}/disable`,
    USER_REACTIVATE: (userId: string) => `/api/administration/users/${userId}/reactivate`,
    AUDIT_LOGS: '/api/administration/audit/logs',
    AUDIT_LOG_DETAILS: (id: string) => `/api/administration/audit/logs/${id}`,
    AUDIT_SUMMARY: '/api/administration/audit/summary',
    STATUS_SUMMARY: '/api/administration/status/summary',
    STATUS_HEALTH: '/api/administration/status/health',
    SETTINGS: '/api/administration/status/settings',
    SETTINGS_BY_KEY: (key: string) => `/api/administration/status/settings/${encodeURIComponent(key)}`,
  },
} as const;
