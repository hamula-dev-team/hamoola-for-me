import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  SystemSettingsAuditLogDto,
  SystemSettingsFormDraft,
  SystemSettingsSnapshotDto,
} from '../types/settings.types.ts';

const requestSettingsJson = createApiClient('/api/v1/admin/governance/settings');

export const settingsApi = {
  getCurrentSnapshot(signal?: AbortSignal): Promise<SystemSettingsSnapshotDto> {
    return requestSettingsJson<SystemSettingsSnapshotDto>('/current', { signal });
  },

  listAuditLog(signal?: AbortSignal): Promise<SystemSettingsAuditLogDto[]> {
    return requestSettingsJson<SystemSettingsAuditLogDto[]>('/audit-log', { signal });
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
        maxBulkLoadsPerBatch: Number(draft.maxBulkLoadsPerBatch),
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
        maxPendingBidsPerTransportPartner: Number(
          draft.maxPendingBidsPerTransportPartner,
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
