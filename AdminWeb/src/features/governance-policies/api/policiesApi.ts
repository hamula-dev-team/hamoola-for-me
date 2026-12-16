import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  ActorOperationPolicyDto,
  ActorPolicyFormInput,
  ActorRoleCode,
  MatrixPolicyFormInput,
  PoliciesTabKey,
  PolicyVersionsPayload,
  PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/governance/policies';

const TAB_ENDPOINT: Record<PoliciesTabKey, string> = {
  audience: 'audience',
  distribution: 'distribution',
  pricing: 'pricing',
  actors: 'actors',
};

async function requestPolicyJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    if (response.status === 401) throw new CatalogApiError('unauthorized');
    if (response.status === 403) throw new CatalogApiError('forbidden');
    if (response.status === 409) throw new CatalogApiError('conflict');
    if (response.status === 400 || response.status === 422) {
      const msg =
        typeof body === 'object' && body && 'message' in body
          ? body.message
          : undefined;
      throw new CatalogApiError('validation', msg);
    }
    throw new CatalogApiError('serverError');
  }

  if (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    body.data !== undefined
  ) {
    return body.data;
  }
  return body as T;
}

export const policiesApi = {
  getVersion(): Promise<PolicyVersionsPayload> {
    return requestPolicyJson<PolicyVersionsPayload>('/version');
  },

  listAudiencePolicies(): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/audience');
  },

  listDistributionPolicies(): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/distribution');
  },

  listPricingPolicies(): Promise<PublishingPolicyMatrixDto[]> {
    return requestPolicyJson<PublishingPolicyMatrixDto[]>('/pricing');
  },

  listActorPolicies(): Promise<ActorOperationPolicyDto[]> {
    return requestPolicyJson<ActorOperationPolicyDto[]>('/actors');
  },

  updateMatrixPolicy(
    tab: 'audience' | 'distribution' | 'pricing',
    code: string,
    input: MatrixPolicyFormInput,
    auditReason?: string,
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
        }),
      },
    );
  },

  updateActorPolicy(
    roleCode: ActorRoleCode,
    input: ActorPolicyFormInput,
    auditReason?: string,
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
        }),
      },
    );
  },

  toggleActive(
    tab: PoliciesTabKey,
    code: string,
    auditReason?: string,
  ): Promise<unknown> {
    return requestPolicyJson(
      `/${TAB_ENDPOINT[tab]}/${encodeURIComponent(code)}/toggle-active`,
      {
        method: 'PATCH',
        body: JSON.stringify({ auditReason: auditReason?.trim() || null }),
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
