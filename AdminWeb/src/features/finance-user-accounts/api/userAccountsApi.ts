import { createApiClient } from '../../../shared/api/httpClient.ts';
import type { AdminUserFinancialAccountDto } from '../types/userAccounts.types.ts';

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

  verify(accountId: string): Promise<AdminUserFinancialAccountDto> {
    return requestFinanceAdminJson<AdminUserFinancialAccountDto>(
      `/user-accounts/${encodeURIComponent(accountId)}/verify`,
      { method: 'POST' },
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
};
