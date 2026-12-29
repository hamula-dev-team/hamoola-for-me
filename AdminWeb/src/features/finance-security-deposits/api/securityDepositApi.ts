import {
  createApiClient,
  requestApiEnvelope,
  type PaginationMeta,
} from '../../../shared/api/httpClient.ts';
import type {
  AdjudicateSecurityDepositCaseRequest,
  LockSecurityDepositCaseRequest,
  PublishSecurityDepositPolicyRequest,
  ResolveUncoveredClaimReviewRequest,
  SecurityDepositCaseDto,
  SecurityDepositPolicyDto,
  SecurityDepositReadinessStatusDto,
  SecurityDepositUserOverrideDto,
  UpsertSecurityDepositOverrideRequest,
} from '../types/securityDeposit.types.ts';

const requestJson = createApiClient('/api/v1/admin/finance/security-deposits');

export const securityDepositApi = {
  getReadiness(
    currencyCode = 'YER',
    signal?: AbortSignal,
  ): Promise<SecurityDepositReadinessStatusDto> {
    const params = new URLSearchParams();
    params.set('currencyCode', currencyCode);
    return requestJson<SecurityDepositReadinessStatusDto>(
      `/readiness?${params.toString()}`,
      { signal },
    );
  },

  listPolicies(
    includeInactive = false,
    currencyCode?: string,
    signal?: AbortSignal,
  ): Promise<SecurityDepositPolicyDto[]> {
    const params = new URLSearchParams();
    params.set('includeInactive', String(includeInactive));
    if (currencyCode && currencyCode !== 'ALL') {
      params.set('currencyCode', currencyCode);
    }
    return requestJson<SecurityDepositPolicyDto[]>(
      `/policies?${params.toString()}`,
      { signal },
    );
  },

  publishPolicy(
    payload: PublishSecurityDepositPolicyRequest,
  ): Promise<SecurityDepositPolicyDto> {
    return requestJson<SecurityDepositPolicyDto>('/policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listOverrides(
    includeInactive = false,
    ownerAccountId?: string,
    signal?: AbortSignal,
  ): Promise<SecurityDepositUserOverrideDto[]> {
    const params = new URLSearchParams();
    params.set('includeInactive', String(includeInactive));
    if (ownerAccountId) params.set('ownerAccountId', ownerAccountId);
    return requestJson<SecurityDepositUserOverrideDto[]>(
      `/overrides?${params.toString()}`,
      { signal },
    );
  },

  upsertOverride(
    payload: UpsertSecurityDepositOverrideRequest,
  ): Promise<SecurityDepositUserOverrideDto> {
    return requestJson<SecurityDepositUserOverrideDto>('/overrides', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deactivateOverride(
    overrideId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<boolean> {
    return requestJson<boolean>(
      `/overrides/${encodeURIComponent(overrideId)}/deactivate`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  listCases(
    query: {
      status?: string;
      currencyCode?: string;
      violatorOwnerAccountId?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ): Promise<{ data: SecurityDepositCaseDto[]; meta: PaginationMeta | null }> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.currencyCode && query.currencyCode !== 'ALL') {
      params.set('currencyCode', query.currencyCode);
    }
    if (query.violatorOwnerAccountId) {
      params.set('violatorOwnerAccountId', query.violatorOwnerAccountId);
    }
    params.set('page', String(query.page ?? 1));
    params.set('pageSize', String(query.pageSize ?? 25));
    return requestApiEnvelope<SecurityDepositCaseDto[]>(
      `/api/v1/admin/finance/security-deposits/cases?${params.toString()}`,
      { signal },
    );
  },

  lockCase(
    payload: LockSecurityDepositCaseRequest,
  ): Promise<SecurityDepositCaseDto> {
    return requestJson<SecurityDepositCaseDto>('/cases/lock', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adjudicateCase(
    caseId: string,
    payload: AdjudicateSecurityDepositCaseRequest,
  ): Promise<SecurityDepositCaseDto> {
    return requestJson<SecurityDepositCaseDto>(
      `/cases/${encodeURIComponent(caseId)}/adjudicate`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  rejectProposal(
    caseId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<SecurityDepositCaseDto> {
    return requestJson<SecurityDepositCaseDto>(
      `/cases/${encodeURIComponent(caseId)}/reject-proposal`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  cancelCase(
    caseId: string,
    payload: { concurrencyVersion: number; reason: string },
  ): Promise<SecurityDepositCaseDto> {
    return requestJson<SecurityDepositCaseDto>(
      `/cases/${encodeURIComponent(caseId)}/cancel`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  resolveUncoveredClaimReview(
    caseId: string,
    payload: ResolveUncoveredClaimReviewRequest,
  ): Promise<SecurityDepositCaseDto> {
    return requestJson<SecurityDepositCaseDto>(
      `/cases/${encodeURIComponent(caseId)}/resolve-uncovered-review`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },
};
