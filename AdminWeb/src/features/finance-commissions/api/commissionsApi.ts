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

const requestCommissionsJson = createApiClient('/api/v1/admin/finance/commissions');

export const commissionsApi = {
  listCommissions(signal?: AbortSignal): Promise<ActorOperationPolicyDto[]> {
    return requestCommissionsJson<ActorOperationPolicyDto[]>('', { signal });
  },

  listAuditLog(signal?: AbortSignal): Promise<CommissionAuditLogDto[]> {
    return requestCommissionsJson<CommissionAuditLogDto[]>('/audit-log', { signal });
  },
};
