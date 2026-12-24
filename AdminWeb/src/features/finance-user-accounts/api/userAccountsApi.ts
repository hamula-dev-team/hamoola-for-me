import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  AdminUserFinancialAccountDto,
  UserFinancialProfileDetailDto,
  UserFinancialProfileSummaryDto,
  VerifyAccountChecklistPayload,
} from '../types/userAccounts.types.ts';

const requestFinanceAdminJson = createApiClient('/api/v1/admin/finance');

export const adminUserAccountsApi = {
  list(
    params?: { verificationStatus?: string; currencyCode?: string },
    signal?: AbortSignal,
  ): Promise<AdminUserFinancialAccountDto[]> {
    const query = new URLSearchParams();
    if (params?.verificationStatus && params.verificationStatus !== 'ALL') {
      query.set('verificationStatus', params.verificationStatus);
    }
    if (params?.currencyCode && params.currencyCode !== 'ALL') {
      query.set('currencyCode', params.currencyCode);
    }
    const qs = query.toString();
    return requestFinanceAdminJson<AdminUserFinancialAccountDto[]>(
      `/user-accounts${qs ? `?${qs}` : ''}`,
      { signal },
    );
  },

  listProfiles(
    readinessStatus?: string,
    signal?: AbortSignal,
  ): Promise<UserFinancialProfileSummaryDto[]> {
    const query = new URLSearchParams();
    if (readinessStatus && readinessStatus !== 'ALL') {
      query.set('readinessStatus', readinessStatus);
    }
    const qs = query.toString();
    return requestFinanceAdminJson<UserFinancialProfileSummaryDto[]>(
      `/user-financial-profiles${qs ? `?${qs}` : ''}`,
      { signal },
    );
  },

  getProfileDetail(
    ownerAccountId: string,
    signal?: AbortSignal,
  ): Promise<UserFinancialProfileDetailDto> {
    return requestFinanceAdminJson<UserFinancialProfileDetailDto>(
      `/user-financial-profiles/${encodeURIComponent(ownerAccountId)}`,
      { signal },
    );
  },

  verify(
    accountId: string,
    payload: VerifyAccountChecklistPayload,
  ): Promise<AdminUserFinancialAccountDto> {
    return requestFinanceAdminJson<AdminUserFinancialAccountDto>(
      `/user-accounts/${encodeURIComponent(accountId)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  reject(
    accountId: string,
    rejectionReason: string,
  ): Promise<AdminUserFinancialAccountDto> {
    return requestFinanceAdminJson<AdminUserFinancialAccountDto>(
      `/user-accounts/${encodeURIComponent(accountId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ rejectionReason: rejectionReason.trim() }),
      },
    );
  },

  disable(
    accountId: string,
    disableReason: string,
  ): Promise<AdminUserFinancialAccountDto> {
    return requestFinanceAdminJson<AdminUserFinancialAccountDto>(
      `/user-accounts/${encodeURIComponent(accountId)}/disable`,
      {
        method: 'POST',
        body: JSON.stringify({ disableReason: disableReason.trim() }),
      },
    );
  },

  reopen(accountId: string): Promise<AdminUserFinancialAccountDto> {
    return requestFinanceAdminJson<AdminUserFinancialAccountDto>(
      `/user-accounts/${encodeURIComponent(accountId)}/reopen`,
      { method: 'POST' },
    );
  },
};
