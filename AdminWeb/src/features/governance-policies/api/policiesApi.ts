import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  ActorOperationPolicyDto,
  ActorPolicyFormInput,
  ActorRoleCode,
  MatrixPolicyFormInput,
  PoliciesTabKey,
  PolicyVersionsPayload,
  PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

const requestPolicyJson = createApiClient('/api/v1/admin/governance/policies');

const TAB_ENDPOINT: Record<PoliciesTabKey, string> = {
  audience: 'audience',
  distribution: 'distribution',
  pricing: 'pricing',
  actors: 'actors',
};

export const policiesApi = {
  getVersion(signal?: AbortSignal): Promise<PolicyVersionsPayload> {
    return requestPolicyJson<PolicyVersionsPayload>('/version', { signal });
  },

  listAudiencePolicies(signal?: AbortSignal): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/audience', { signal });
  },

  listDistributionPolicies(signal?: AbortSignal): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/distribution', { signal });
  },

  listPricingPolicies(signal?: AbortSignal): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/pricing', { signal });
  },

  listActorPolicies(): Promise<ActorOperationPolicyDto[]> {
    return requestPolicyJson<ActorOperationPolicyDto[]>('/actors');
  },

  updateMatrixPolicy(
    tab: 'audience' | 'distribution' | 'pricing',
    code: string,
    input: MatrixPolicyFormInput,
    auditReason?: string,
    rowVersion?: string | null,
  ): Promise<PublishingPolicyMatrixDto> {
    return requestPolicyJson<PublishingPolicyMatrixDto>(
      `/${TAB_ENDPOINT[tab]}/${encodeURIComponent(code)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          descriptionAr: input.descriptionAr.trim() || null,
          descriptionEn: input.descriptionEn.trim() || null,
          allowedForIndividualShipper: input.allowedForIndividualShipper,
          isDefaultForIndividualShipper: input.isDefaultForIndividualShipper,
          allowedForCommercialShipper: input.allowedForCommercialShipper,
          isDefaultForCommercialShipper: input.isDefaultForCommercialShipper,
          allowedForOutboundPartner: input.allowedForOutboundPartner,
          isDefaultForOutboundPartner: input.isDefaultForOutboundPartner,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          auditReason: auditReason?.trim() || null,
          rowVersion: rowVersion ?? null,
        }),
      },
    );
  },

  updateActorPolicy(
    roleCode: ActorRoleCode,
    input: ActorPolicyFormInput,
    auditReason?: string,
    rowVersion?: string | null,
  ): Promise<ActorOperationPolicyDto> {
    return requestPolicyJson<ActorOperationPolicyDto>(
      `/actors/${encodeURIComponent(roleCode)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          ownerCommissionRate: Number(
            (Number(input.ownerCommissionPercent) / 100).toFixed(4),
          ),
          providerCommissionRate: Number(
            (Number(input.providerCommissionPercent) / 100).toFixed(4),
          ),
          canCreateAndPublishLoads: input.canCreateAndPublishLoads,
          canUsePrivateNetwork: input.canUsePrivateNetwork,
          canPlaceBids: input.canPlaceBids,
          canInstantBook: input.canInstantBook,
          canRequestReversal: input.canRequestReversal,
          canTopupWallet: input.canTopupWallet,
          canWithdrawPayout: input.canWithdrawPayout,
          maxPublishedLoadsOverride:
            input.maxPublishedLoadsOverride.trim() === ''
              ? null
              : Number(input.maxPublishedLoadsOverride),
          maxPendingBidsOverride:
            input.maxPendingBidsOverride.trim() === ''
              ? null
              : Number(input.maxPendingBidsOverride),
          isActive: input.isActive,
          auditReason: auditReason?.trim() || null,
          rowVersion: rowVersion ?? null,
        }),
      },
    );
  },

  toggleActive(
    tab: PoliciesTabKey,
    code: string,
    auditReason?: string,
    rowVersion?: string | null,
  ): Promise<unknown> {
    return requestPolicyJson(
      `/${TAB_ENDPOINT[tab]}/${encodeURIComponent(code)}/toggle-active`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          auditReason: auditReason?.trim() || null,
          rowVersion: rowVersion ?? null,
        }),
      },
    );
  },

  reorderMatrix(
    tab: 'audience' | 'distribution' | 'pricing',
    orderedCodes: string[],
  ): Promise<unknown> {
    return requestPolicyJson(`/${TAB_ENDPOINT[tab]}/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ orderedCodes }),
    });
  },
};
