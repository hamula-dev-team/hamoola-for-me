import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  SystemSettingsAuditLogDto,
  SystemSettingsFormDraft,
  SystemSettingsSnapshotDto,
} from '../types/settings.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/governance/settings';

async function requestSettingsJson<T>(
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

export const settingsApi = {
  getCurrentSnapshot(): Promise<SystemSettingsSnapshotDto> {
    return requestSettingsJson<SystemSettingsSnapshotDto>('/current');
  },

  listAuditLog(): Promise<SystemSettingsAuditLogDto[]> {
    return requestSettingsJson<SystemSettingsAuditLogDto[]>('/audit-log');
  },

  publishNewVersion(
    draft: SystemSettingsFormDraft,
    changeReason: string,
  ): Promise<SystemSettingsSnapshotDto> {
    return requestSettingsJson<SystemSettingsSnapshotDto>('/versions', {
      method: 'POST',
      body: JSON.stringify({
        minPickupLeadMinutes: Number(draft.minPickupLeadMinutes),
        defaultIndividualPickupWindowMinutes: Number(
          draft.defaultIndividualPickupWindowMinutes,
        ),
        maxPickupAdvanceDays: Number(draft.maxPickupAdvanceDays),
        prePickupCutoffMinutes: Number(draft.prePickupCutoffMinutes),
        noShowGraceMinutes: Number(draft.noShowGraceMinutes),
        maxActiveDraftsPerOwner: Number(draft.maxActiveDraftsPerOwner),
        maxActivePublishedLoadsPerOwner: Number(
          draft.maxActivePublishedLoadsPerOwner,
        ),
        maxStopsPerLoad: Number(draft.maxStopsPerLoad),
        allowMultistopForIndividual: draft.allowMultistopForIndividual,
        maxItemsPerLoad: Number(draft.maxItemsPerLoad),
        maxCargoPhotosPerLoad: Number(draft.maxCargoPhotosPerLoad),
        maxSupportingDocsPerLoad: Number(draft.maxSupportingDocsPerLoad),
        maxCargoPhotoSizeMb: Number(draft.maxCargoPhotoSizeMb),
        maxSupportingDocSizeMb: Number(draft.maxSupportingDocSizeMb),
        minNetworkPhaseMinutes: Number(draft.minNetworkPhaseMinutes),
        maxNetworkPhaseMinutes: Number(draft.maxNetworkPhaseMinutes),
        defaultNetworkPhaseMinutes: Number(draft.defaultNetworkPhaseMinutes),
        minBiddingWindowMinutes: Number(draft.minBiddingWindowMinutes),
        maxBiddingWindowMinutes: Number(draft.maxBiddingWindowMinutes),
        maxPublishingCyclesPerLoad: Number(draft.maxPublishingCyclesPerLoad),
        defaultDriverSearchRadiusKm: Number(draft.defaultDriverSearchRadiusKm),
        maxDriverSearchRadiusKm: Number(draft.maxDriverSearchRadiusKm),
        biddingAntiSnipingThresholdMinutes: draft.antiSnipingEnabled
          ? Number(draft.biddingAntiSnipingThresholdMinutes)
          : 0,
        biddingAntiSnipingExtendMinutes: draft.antiSnipingEnabled
          ? Number(draft.biddingAntiSnipingExtendMinutes)
          : 0,
        biddingAntiSnipingMaxExtensions: draft.antiSnipingEnabled
          ? Number(draft.biddingAntiSnipingMaxExtensions)
          : 0,
        requirePreHoldOnInstantBookPublish:
          draft.requirePreHoldOnInstantBookPublish,
        allowOpenBiddingWithZeroBalance:
          draft.allowOpenBiddingWithZeroBalance,
        maxBidRevisionsPerBid: Number(draft.maxBidRevisionsPerBid),
        bidWithdrawCutoffMinutes: Number(draft.bidWithdrawCutoffMinutes),
        maxPendingBidsPerIndependentDriver: Number(
          draft.maxPendingBidsPerIndependentDriver,
        ),
        reversalResponseWindowMinutes: Number(
          draft.reversalResponseWindowMinutes,
        ),
        freeReversalHoursBeforePickup: Number(
          draft.freeReversalHoursBeforePickup,
        ),
        lateReversalCompensationRate: Number(
          (Number(draft.lateReversalCompensationPercent) / 100).toFixed(4),
        ),
        topupReceiptReviewSlaMinutes: Number(
          draft.topupReceiptReviewSlaMinutes,
        ),
        payoutReviewSlaMinutes: Number(draft.payoutReviewSlaMinutes),
        settlementAutoConfirmHours: Number(draft.settlementAutoConfirmHours),
        disputeClaimWindowHours: Number(draft.disputeClaimWindowHours),
        sagaMaxAutoRetries: Number(draft.sagaMaxAutoRetries),
        changeReason: changeReason.trim(),
      }),
    });
  },
};
