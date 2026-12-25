import { createApiClient } from '../../../shared/api/httpClient.ts';
import type { ActorOperationPolicyDto } from '../../governance-policies/types/policies.types.ts';

export interface CommissionAuditLogDto {
  auditId: string;
  targetEntityType: string;
  targetEntityId: string;
  actionCode: string;
  summary: string;
  reason?: string | null;
  previousStateJson?: string | null;
  newStateJson?: string | null;
  actorUserId: string;
  actorRole: string;
  occurredAtUtc: string;
}

export interface UpdateActorFinanceInput {
  ownerCommissionRate: number;
  providerCommissionRate: number;
  canTopupWallet: boolean;
  canWithdrawPayout: boolean;
  auditReason?: string;
  rowVersion?: string | null;
}

const requestCommissionsJson = createApiClient('/api/v1/admin/finance/commissions');

export const commissionsApi = {
  listCommissions(signal?: AbortSignal): Promise<ActorOperationPolicyDto[]> {
    return requestCommissionsJson<ActorOperationPolicyDto[]>('', { signal });
  },

  listAuditLog(signal?: AbortSignal): Promise<CommissionAuditLogDto[]> {
    return requestCommissionsJson<CommissionAuditLogDto[]>('/audit-log', { signal });
  },

  updateCommission(
    roleCode: string,
    input: UpdateActorFinanceInput,
  ): Promise<ActorOperationPolicyDto> {
    return requestCommissionsJson<ActorOperationPolicyDto>(
      `/${encodeURIComponent(roleCode)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          ownerCommissionRate: input.ownerCommissionRate,
          providerCommissionRate: input.providerCommissionRate,
          canTopupWallet: input.canTopupWallet,
          canWithdrawPayout: input.canWithdrawPayout,
          auditReason: input.auditReason?.trim() || null,
          rowVersion: input.rowVersion ?? null,
        }),
      },
    );
  },
};
