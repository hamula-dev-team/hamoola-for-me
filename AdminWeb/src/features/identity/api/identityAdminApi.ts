import { requestAdminApi, type AdminApiResult } from '../../../shared/api/httpClient.ts';
import type {
  AdminDeletionRequestItem,
  AdminIdentityUserDetail,
  AdminIdentityUserListItem,
  AdminNationalityCatalogItem,
  AdminOtpLogItem,
  AdminPagedResult,
  AdminPortalCatalogItem,
  AdminTermsVersionItem,
  AdminUserSessionItem,
  AdminUserTermsAcceptanceItem,
} from '../types/identityAdmin.types.ts';

const BASE = '/api/v1/admin/identity';

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const identityAdminApi = {
  listUsers(
    language: string,
    params: { search?: string; role?: string; globalStatus?: string; page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminIdentityUserListItem>>> {
    return requestAdminApi(`${BASE}/users${buildQuery(params)}`, { method: 'GET', language });
  },

  getUserDetail(language: string, userId: string): Promise<AdminApiResult<AdminIdentityUserDetail>> {
    return requestAdminApi(`${BASE}/users/${userId}`, { method: 'GET', language });
  },

  lockUser(
    language: string,
    userId: string,
    body: { rowVersion: string; lockedUntil: string | null; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/lock`, { method: 'POST', language, body });
  },

  unlockUser(
    language: string,
    userId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/unlock`, { method: 'POST', language, body });
  },

  resetLockout(
    language: string,
    userId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/reset-lockout`, { method: 'POST', language, body });
  },

  banUser(
    language: string,
    userId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/ban`, { method: 'POST', language, body });
  },

  unbanUser(
    language: string,
    userId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/unban`, { method: 'POST', language, body });
  },

  changePhone(
    language: string,
    userId: string,
    body: { rowVersion: string; countryCode: string; phoneNumber: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/change-phone`, { method: 'POST', language, body });
  },

  updatePreferredLanguage(
    language: string,
    userId: string,
    body: { rowVersion: string; preferredLanguage: 'ar' | 'en'; reason?: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/preferred-language`, { method: 'PATCH', language, body });
  },

  suspendPortalAccount(
    language: string,
    userId: string,
    accountId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/accounts/${accountId}/suspend`, { method: 'POST', language, body });
  },

  unsuspendPortalAccount(
    language: string,
    userId: string,
    accountId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/accounts/${accountId}/unsuspend`, { method: 'POST', language, body });
  },

  revokePortalAccount(
    language: string,
    userId: string,
    accountId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/accounts/${accountId}/revoke`, { method: 'POST', language, body });
  },

  restorePortalAccount(
    language: string,
    userId: string,
    accountId: string,
    body: { rowVersion: string; reason: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/accounts/${accountId}/restore`, { method: 'POST', language, body });
  },

  listUserSessions(
    language: string,
    userId: string,
    params: { filter?: string; page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminUserSessionItem>>> {
    return requestAdminApi(`${BASE}/users/${userId}/sessions${buildQuery(params)}`, { method: 'GET', language });
  },

  revokeSession(
    language: string,
    userId: string,
    tokenFamilyId: string,
    reason?: string,
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/sessions/${tokenFamilyId}/revoke`, {
      method: 'POST',
      language,
      body: { reason: reason ?? null },
    });
  },

  revokeAllSessions(
    language: string,
    userId: string,
    reason?: string,
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/sessions/revoke-all`, {
      method: 'POST',
      language,
      body: { reason: reason ?? null },
    });
  },

  listOtpLogs(
    language: string,
    userId: string,
    params: { purpose?: string; page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminOtpLogItem>>> {
    return requestAdminApi(`${BASE}/users/${userId}/otp-logs${buildQuery(params)}`, { method: 'GET', language });
  },

  resetOtpRateLimit(
    language: string,
    userId: string,
    reason?: string,
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/users/${userId}/otp-rate-limit/reset`, {
      method: 'POST',
      language,
      body: { reason: reason ?? null },
    });
  },

  listTermsAcceptances(
    language: string,
    userId: string,
    params: { page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminUserTermsAcceptanceItem>>> {
    return requestAdminApi(`${BASE}/users/${userId}/terms-acceptances${buildQuery(params)}`, { method: 'GET', language });
  },

  listDeletionRequests(
    language: string,
    params: { status?: string; page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminDeletionRequestItem>>> {
    return requestAdminApi(`${BASE}/deletion-requests${buildQuery(params)}`, { method: 'GET', language });
  },

  rejectDeletionRequest(
    language: string,
    requestId: string,
    body: { rowVersion: string; reasonOrNote: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/deletion-requests/${requestId}/reject`, { method: 'POST', language, body });
  },

  approveDeletionRequest(
    language: string,
    requestId: string,
    body: { rowVersion: string; reasonOrNote: string | null },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/deletion-requests/${requestId}/approve`, { method: 'POST', language, body });
  },

  listPortals(language: string): Promise<AdminApiResult<AdminPortalCatalogItem[]>> {
    return requestAdminApi(`${BASE}/portals`, { method: 'GET', language });
  },

  togglePortal(
    language: string,
    portalCode: string,
    rowVersion: string,
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/portals/${encodeURIComponent(portalCode)}/toggle`, {
      method: 'POST',
      language,
      body: { rowVersion },
    });
  },

  listNationalities(
    language: string,
    params: { page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminNationalityCatalogItem>>> {
    return requestAdminApi(`${BASE}/nationalities${buildQuery(params)}`, { method: 'GET', language });
  },

  createNationality(
    language: string,
    body: { code: string; nameAr: string; nameEn: string },
  ): Promise<AdminApiResult<string>> {
    return requestAdminApi(`${BASE}/nationalities`, { method: 'POST', language, body });
  },

  updateNationality(
    language: string,
    code: string,
    body: { nameAr: string; nameEn: string },
  ): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/nationalities/${encodeURIComponent(code)}`, { method: 'PUT', language, body });
  },

  toggleNationality(language: string, code: string): Promise<AdminApiResult<null>> {
    return requestAdminApi(`${BASE}/nationalities/${encodeURIComponent(code)}/toggle`, { method: 'POST', language });
  },

  listTerms(
    language: string,
    params: { targetRole?: string; page: number; pageSize: number },
  ): Promise<AdminApiResult<AdminPagedResult<AdminTermsVersionItem>>> {
    return requestAdminApi(`${BASE}/terms${buildQuery(params)}`, { method: 'GET', language });
  },

  publishTerms(
    language: string,
    body: {
      targetRole: string;
      versionCode: string;
      titleAr: string;
      titleEn: string;
      contentAr: string;
      contentEn: string;
    },
  ): Promise<AdminApiResult<string>> {
    return requestAdminApi(`${BASE}/terms`, { method: 'POST', language, body });
  },
};
