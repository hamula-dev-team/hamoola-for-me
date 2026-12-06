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
    VERIFY_DEVICE_CHALLENGE: '/api/identity/auth/device-challenge/verify',
    RESEND_DEVICE_CHALLENGE: '/api/identity/auth/device-challenge/resend',
    SET_PRIMARY_DEVICE: (id: string) => `/api/identity/devices/${id}/set-primary`,
  },

  // User Management Module — Verifications
  VERIFICATIONS: {
    REVIEW_QUEUE: '/api/user-management/verifications/review-queue',
    REVIEW_DETAILS: (verificationId: string) => `/api/user-management/verifications/${verificationId}/review`,
    DOCUMENT_CONTENT: (documentId: string) => `/api/user-management/verifications/review/documents/${documentId}/content`,
    APPROVE: (verificationId: string) => `/api/user-management/verifications/${verificationId}/approve`,
    REJECT: (verificationId: string) => `/api/user-management/verifications/${verificationId}/reject`,
    REQUEST_CLARIFICATION: (verificationId: string) => `/api/user-management/verifications/${verificationId}/request-clarification`,
    REOPEN: (verificationId: string) => `/api/user-management/verifications/${verificationId}/reopen`,
    TRANSPORT_UNIT_DECISION: (
      verificationId: string,
      unitType: 'Vehicle' | 'Tractor' | 'Trailer',
      action: 'approve' | 'reject' | 'request-clarification'
    ) => `/api/user-management/verifications/${verificationId}/transport-units/${unitType.toLowerCase()}/${action}`,
  },

  // Administration Module
  ADMINISTRATION: {
    EMPLOYEES: '/api/administration/employees',
    AUDIT_LOGS: '/api/administration/audit/logs',
    AUDIT_LOG_DETAILS: (id: string) => `/api/administration/audit/logs/${id}`,
    AUDIT_SUMMARY: '/api/administration/audit/summary',
    STATUS_SUMMARY: '/api/administration/status/summary',
    STATUS_HEALTH: '/api/administration/status/health',
    SETTINGS: '/api/administration/status/settings',
  },
} as const;
