export type SettingsTabKey =
  | 'scheduling'
  | 'loadLimits'
  | 'marketplace'
  | 'reversalsFinance'
  | 'auditLog';

export type SettingGroupTabKey = Exclude<SettingsTabKey, 'auditLog'>;

export interface SystemSettingsSnapshotDto {
  settingsId: string;
  settingsVersion: number;
  isCurrent: boolean;
  effectiveFromUtc: string;

  // 1. Scheduling & Load Caps
  minPickupLeadMinutes: number;
  defaultIndividualPickupWindowMinutes: number;
  maxPickupAdvanceDays: number;
  prePickupCutoffMinutes: number;
  noShowGraceMinutes: number;
  maxActiveDraftsPerOwner: number;
  maxActivePublishedLoadsPerOwner: number;
  maxBulkLoadsPerBatch?: number;

  // 2. Stops, Items & Attachments
  maxStopsPerLoad: number;
  allowMultistopForIndividual: boolean;
  maxItemsPerLoad: number;
  maxCargoPhotosPerLoad: number;
  maxSupportingDocsPerLoad: number;
  maxCargoPhotoSizeMb: number;
  maxSupportingDocSizeMb: number;

  // 3. Marketplace, Radar & Bidding
  minNetworkPhaseMinutes: number;
  maxNetworkPhaseMinutes: number;
  defaultNetworkPhaseMinutes: number;
  minBiddingWindowMinutes: number;
  maxBiddingWindowMinutes: number;
  maxPublishingCyclesPerLoad: number;
  defaultDriverSearchRadiusKm: number;
  maxDriverSearchRadiusKm: number;
  biddingAntiSnipingThresholdMinutes: number;
  biddingAntiSnipingExtendMinutes: number;
  biddingAntiSnipingMaxExtensions: number;
  requirePreHoldOnInstantBookPublish: boolean;
  allowOpenBiddingWithZeroBalance: boolean;

  // 4. Reversals & Finance SLAs
  maxBidRevisionsPerBid: number;
  bidWithdrawCutoffMinutes: number;
  maxPendingBidsPerIndependentDriver: number;
  maxPendingBidsPerTransportPartner?: number;
  reversalResponseWindowMinutes: number;
  freeReversalHoursBeforePickup: number;
  lateReversalCompensationRate: number;
  topupReceiptReviewSlaMinutes: number;
  payoutReviewSlaMinutes: number;
  settlementAutoConfirmHours: number;
  disputeClaimWindowHours: number;
  sagaMaxAutoRetries: number;

  // Audit Metadata
  changeReason: string;
  createdByActorUserId: string;
  createdByRole: string;
  createdAtUtc: string;
}

export interface SystemSettingsAuditLogDto {
  auditId: string;
  settingsVersion: number;
  previousSettingsVersion: number | null;
  changedFields: string[];
  previousSnapshotJson: Record<string, unknown>;
  newSnapshotJson: Record<string, unknown>;
  changeReason: string;
  changedByActorUserId: string;
  changedByRole: string;
  changedAtUtc: string;
}

export interface SystemSettingsFormDraft {
  minPickupLeadMinutes: string;
  defaultIndividualPickupWindowMinutes: string;
  maxPickupAdvanceDays: string;
  prePickupCutoffMinutes: string;
  noShowGraceMinutes: string;
  maxActiveDraftsPerOwner: string;
  maxActivePublishedLoadsPerOwner: string;
  maxBulkLoadsPerBatch: string;

  maxStopsPerLoad: string;
  allowMultistopForIndividual: boolean;
  maxItemsPerLoad: string;
  maxCargoPhotosPerLoad: string;
  maxSupportingDocsPerLoad: string;
  maxCargoPhotoSizeMb: string;
  maxSupportingDocSizeMb: string;

  minNetworkPhaseMinutes: string;
  maxNetworkPhaseMinutes: string;
  defaultNetworkPhaseMinutes: string;
  minBiddingWindowMinutes: string;
  maxBiddingWindowMinutes: string;
  maxPublishingCyclesPerLoad: string;
  defaultDriverSearchRadiusKm: string;
  maxDriverSearchRadiusKm: string;
  antiSnipingEnabled: boolean;
  biddingAntiSnipingThresholdMinutes: string;
  biddingAntiSnipingExtendMinutes: string;
  biddingAntiSnipingMaxExtensions: string;
  requirePreHoldOnInstantBookPublish: boolean;
  allowOpenBiddingWithZeroBalance: boolean;

  maxBidRevisionsPerBid: string;
  bidWithdrawCutoffMinutes: string;
  maxPendingBidsPerIndependentDriver: string;
  maxPendingBidsPerTransportPartner: string;
  reversalResponseWindowMinutes: string;
  freeReversalHoursBeforePickup: string;
  lateReversalCompensationPercent: string;
  topupReceiptReviewSlaMinutes: string;
  payoutReviewSlaMinutes: string;
  settlementAutoConfirmHours: string;
  disputeClaimWindowHours: string;
  sagaMaxAutoRetries: string;
}

export interface SettingDiffEntry {
  field: string;
  previousValue: string | number | boolean;
  newValue: string | number | boolean;
}

export interface SettingsValidationError {
  tab: SettingGroupTabKey;
  field: string;
  messageKey: string;
}

export function snapshotToDraft(
  s: SystemSettingsSnapshotDto,
): SystemSettingsFormDraft {
  const antiSnipingEnabled =
    s.biddingAntiSnipingThresholdMinutes > 0 ||
    s.biddingAntiSnipingExtendMinutes > 0 ||
    s.biddingAntiSnipingMaxExtensions > 0;

  return {
    minPickupLeadMinutes: String(s.minPickupLeadMinutes),
    defaultIndividualPickupWindowMinutes: String(
      s.defaultIndividualPickupWindowMinutes,
    ),
    maxPickupAdvanceDays: String(s.maxPickupAdvanceDays),
    prePickupCutoffMinutes: String(s.prePickupCutoffMinutes),
    noShowGraceMinutes: String(s.noShowGraceMinutes),
    maxActiveDraftsPerOwner: String(s.maxActiveDraftsPerOwner),
    maxActivePublishedLoadsPerOwner: String(s.maxActivePublishedLoadsPerOwner),
    maxBulkLoadsPerBatch: String(s.maxBulkLoadsPerBatch ?? 30),

    maxStopsPerLoad: String(s.maxStopsPerLoad),
    allowMultistopForIndividual: s.allowMultistopForIndividual,
    maxItemsPerLoad: String(s.maxItemsPerLoad),
    maxCargoPhotosPerLoad: String(s.maxCargoPhotosPerLoad),
    maxSupportingDocsPerLoad: String(s.maxSupportingDocsPerLoad),
    maxCargoPhotoSizeMb: String(s.maxCargoPhotoSizeMb),
    maxSupportingDocSizeMb: String(s.maxSupportingDocSizeMb),

    minNetworkPhaseMinutes: String(s.minNetworkPhaseMinutes),
    maxNetworkPhaseMinutes: String(s.maxNetworkPhaseMinutes),
    defaultNetworkPhaseMinutes: String(s.defaultNetworkPhaseMinutes),
    minBiddingWindowMinutes: String(s.minBiddingWindowMinutes),
    maxBiddingWindowMinutes: String(s.maxBiddingWindowMinutes),
    maxPublishingCyclesPerLoad: String(s.maxPublishingCyclesPerLoad),
    defaultDriverSearchRadiusKm: String(s.defaultDriverSearchRadiusKm),
    maxDriverSearchRadiusKm: String(s.maxDriverSearchRadiusKm),
    antiSnipingEnabled,
    biddingAntiSnipingThresholdMinutes: String(
      s.biddingAntiSnipingThresholdMinutes,
    ),
    biddingAntiSnipingExtendMinutes: String(
      s.biddingAntiSnipingExtendMinutes,
    ),
    biddingAntiSnipingMaxExtensions: String(
      s.biddingAntiSnipingMaxExtensions,
    ),
    requirePreHoldOnInstantBookPublish: s.requirePreHoldOnInstantBookPublish,
    allowOpenBiddingWithZeroBalance: s.allowOpenBiddingWithZeroBalance,

    maxBidRevisionsPerBid: String(s.maxBidRevisionsPerBid),
    bidWithdrawCutoffMinutes: String(s.bidWithdrawCutoffMinutes),
    maxPendingBidsPerIndependentDriver: String(
      s.maxPendingBidsPerIndependentDriver,
    ),
    maxPendingBidsPerTransportPartner: String(
      s.maxPendingBidsPerTransportPartner ?? 50,
    ),
    reversalResponseWindowMinutes: String(s.reversalResponseWindowMinutes),
    freeReversalHoursBeforePickup: String(s.freeReversalHoursBeforePickup),
    lateReversalCompensationPercent: String(
      Number((s.lateReversalCompensationRate * 100).toFixed(2)),
    ),
    topupReceiptReviewSlaMinutes: String(s.topupReceiptReviewSlaMinutes),
    payoutReviewSlaMinutes: String(s.payoutReviewSlaMinutes),
    settlementAutoConfirmHours: String(s.settlementAutoConfirmHours),
    disputeClaimWindowHours: String(s.disputeClaimWindowHours),
    sagaMaxAutoRetries: String(s.sagaMaxAutoRetries),
  };
}

export function computeSettingsDiff(
  current: SystemSettingsSnapshotDto | null,
  draft: SystemSettingsFormDraft | null,
): SettingDiffEntry[] {
  if (!current || !draft) return [];

  const diffs: SettingDiffEntry[] = [];
  const checkNum = (
    field: string,
    orig: number,
    raw: string,
  ) => {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed !== orig) {
      diffs.push({ field, previousValue: orig, newValue: parsed });
    }
  };
  const checkBool = (field: string, orig: boolean, next: boolean) => {
    if (next !== orig) {
      diffs.push({ field, previousValue: orig, newValue: next });
    }
  };

  checkNum(
    'minPickupLeadMinutes',
    current.minPickupLeadMinutes,
    draft.minPickupLeadMinutes,
  );
  checkNum(
    'defaultIndividualPickupWindowMinutes',
    current.defaultIndividualPickupWindowMinutes,
    draft.defaultIndividualPickupWindowMinutes,
  );
  checkNum(
    'maxPickupAdvanceDays',
    current.maxPickupAdvanceDays,
    draft.maxPickupAdvanceDays,
  );
  checkNum(
    'prePickupCutoffMinutes',
    current.prePickupCutoffMinutes,
    draft.prePickupCutoffMinutes,
  );
  checkNum(
    'noShowGraceMinutes',
    current.noShowGraceMinutes,
    draft.noShowGraceMinutes,
  );
  checkNum(
    'maxActiveDraftsPerOwner',
    current.maxActiveDraftsPerOwner,
    draft.maxActiveDraftsPerOwner,
  );
  checkNum(
    'maxActivePublishedLoadsPerOwner',
    current.maxActivePublishedLoadsPerOwner,
    draft.maxActivePublishedLoadsPerOwner,
  );
  checkNum(
    'maxBulkLoadsPerBatch',
    current.maxBulkLoadsPerBatch ?? 30,
    draft.maxBulkLoadsPerBatch,
  );

  checkNum('maxStopsPerLoad', current.maxStopsPerLoad, draft.maxStopsPerLoad);
  checkBool(
    'allowMultistopForIndividual',
    current.allowMultistopForIndividual,
    draft.allowMultistopForIndividual,
  );
  checkNum('maxItemsPerLoad', current.maxItemsPerLoad, draft.maxItemsPerLoad);
  checkNum(
    'maxCargoPhotosPerLoad',
    current.maxCargoPhotosPerLoad,
    draft.maxCargoPhotosPerLoad,
  );
  checkNum(
    'maxSupportingDocsPerLoad',
    current.maxSupportingDocsPerLoad,
    draft.maxSupportingDocsPerLoad,
  );
  checkNum(
    'maxCargoPhotoSizeMb',
    current.maxCargoPhotoSizeMb,
    draft.maxCargoPhotoSizeMb,
  );
  checkNum(
    'maxSupportingDocSizeMb',
    current.maxSupportingDocSizeMb,
    draft.maxSupportingDocSizeMb,
  );

  checkNum(
    'minNetworkPhaseMinutes',
    current.minNetworkPhaseMinutes,
    draft.minNetworkPhaseMinutes,
  );
  checkNum(
    'maxNetworkPhaseMinutes',
    current.maxNetworkPhaseMinutes,
    draft.maxNetworkPhaseMinutes,
  );
  checkNum(
    'defaultNetworkPhaseMinutes',
    current.defaultNetworkPhaseMinutes,
    draft.defaultNetworkPhaseMinutes,
  );
  checkNum(
    'minBiddingWindowMinutes',
    current.minBiddingWindowMinutes,
    draft.minBiddingWindowMinutes,
  );
  checkNum(
    'maxBiddingWindowMinutes',
    current.maxBiddingWindowMinutes,
    draft.maxBiddingWindowMinutes,
  );
  checkNum(
    'maxPublishingCyclesPerLoad',
    current.maxPublishingCyclesPerLoad,
    draft.maxPublishingCyclesPerLoad,
  );
  checkNum(
    'defaultDriverSearchRadiusKm',
    current.defaultDriverSearchRadiusKm,
    draft.defaultDriverSearchRadiusKm,
  );
  checkNum(
    'maxDriverSearchRadiusKm',
    current.maxDriverSearchRadiusKm,
    draft.maxDriverSearchRadiusKm,
  );

  const effThreshold = draft.antiSnipingEnabled
    ? Number(draft.biddingAntiSnipingThresholdMinutes)
    : 0;
  const effExtend = draft.antiSnipingEnabled
    ? Number(draft.biddingAntiSnipingExtendMinutes)
    : 0;
  const effMaxExt = draft.antiSnipingEnabled
    ? Number(draft.biddingAntiSnipingMaxExtensions)
    : 0;

  if (
    Number.isFinite(effThreshold) &&
    effThreshold !== current.biddingAntiSnipingThresholdMinutes
  ) {
    diffs.push({
      field: 'biddingAntiSnipingThresholdMinutes',
      previousValue: current.biddingAntiSnipingThresholdMinutes,
      newValue: effThreshold,
    });
  }
  if (
    Number.isFinite(effExtend) &&
    effExtend !== current.biddingAntiSnipingExtendMinutes
  ) {
    diffs.push({
      field: 'biddingAntiSnipingExtendMinutes',
      previousValue: current.biddingAntiSnipingExtendMinutes,
      newValue: effExtend,
    });
  }
  if (
    Number.isFinite(effMaxExt) &&
    effMaxExt !== current.biddingAntiSnipingMaxExtensions
  ) {
    diffs.push({
      field: 'biddingAntiSnipingMaxExtensions',
      previousValue: current.biddingAntiSnipingMaxExtensions,
      newValue: effMaxExt,
    });
  }

  checkBool(
    'requirePreHoldOnInstantBookPublish',
    current.requirePreHoldOnInstantBookPublish,
    draft.requirePreHoldOnInstantBookPublish,
  );
  checkBool(
    'allowOpenBiddingWithZeroBalance',
    current.allowOpenBiddingWithZeroBalance,
    draft.allowOpenBiddingWithZeroBalance,
  );

  checkNum(
    'maxBidRevisionsPerBid',
    current.maxBidRevisionsPerBid,
    draft.maxBidRevisionsPerBid,
  );
  checkNum(
    'bidWithdrawCutoffMinutes',
    current.bidWithdrawCutoffMinutes,
    draft.bidWithdrawCutoffMinutes,
  );
  checkNum(
    'maxPendingBidsPerIndependentDriver',
    current.maxPendingBidsPerIndependentDriver,
    draft.maxPendingBidsPerIndependentDriver,
  );
  checkNum(
    'maxPendingBidsPerTransportPartner',
    current.maxPendingBidsPerTransportPartner ?? 50,
    draft.maxPendingBidsPerTransportPartner,
  );
  checkNum(
    'reversalResponseWindowMinutes',
    current.reversalResponseWindowMinutes,
    draft.reversalResponseWindowMinutes,
  );
  checkNum(
    'freeReversalHoursBeforePickup',
    current.freeReversalHoursBeforePickup,
    draft.freeReversalHoursBeforePickup,
  );

  const origPct = Number(
    (current.lateReversalCompensationRate * 100).toFixed(2),
  );
  const nextPct = Number(draft.lateReversalCompensationPercent);
  if (Number.isFinite(nextPct) && nextPct !== origPct) {
    diffs.push({
      field: 'lateReversalCompensationRate',
      previousValue: `${origPct}%`,
      newValue: `${nextPct}%`,
    });
  }

  checkNum(
    'topupReceiptReviewSlaMinutes',
    current.topupReceiptReviewSlaMinutes,
    draft.topupReceiptReviewSlaMinutes,
  );
  checkNum(
    'payoutReviewSlaMinutes',
    current.payoutReviewSlaMinutes,
    draft.payoutReviewSlaMinutes,
  );
  checkNum(
    'settlementAutoConfirmHours',
    current.settlementAutoConfirmHours,
    draft.settlementAutoConfirmHours,
  );
  checkNum(
    'disputeClaimWindowHours',
    current.disputeClaimWindowHours,
    draft.disputeClaimWindowHours,
  );
  checkNum(
    'sagaMaxAutoRetries',
    current.sagaMaxAutoRetries,
    draft.sagaMaxAutoRetries,
  );

  return diffs;
}
