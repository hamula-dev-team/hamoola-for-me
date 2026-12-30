import type {
  SettingGroupTabKey,
  SettingsValidationError,
  SystemSettingsFormDraft,
} from '../types/settings.types.ts';

function checkIntMin(
  raw: string,
  min: number,
  tab: SettingGroupTabKey,
  field: string,
  messageKey: string,
): SettingsValidationError | null {
  if (!raw.trim()) {
    return { tab, field, messageKey };
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min) {
    return { tab, field, messageKey };
  }
  return null;
}

function checkIntRange(
  raw: string,
  min: number,
  max: number,
  tab: SettingGroupTabKey,
  field: string,
  messageKey: string,
): SettingsValidationError | null {
  if (!raw.trim()) {
    return { tab, field, messageKey };
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min || num > max) {
    return { tab, field, messageKey };
  }
  return null;
}

/** Rule 09 sequential cross-tab validator enforcing exact PostgreSQL constraints. */
export function validateSystemSettingsDraft(
  draft: SystemSettingsFormDraft,
  changeReason: string,
): SettingsValidationError | null {
  // Tab 1: Scheduling & Load Caps
  const tab1Checks = [
    checkIntMin(
      draft.minPickupLeadMinutes,
      0,
      'scheduling',
      'minPickupLeadMinutes',
      'validation.nonNegativeInt',
    ),
    checkIntMin(
      draft.defaultIndividualPickupWindowMinutes,
      15,
      'scheduling',
      'defaultIndividualPickupWindowMinutes',
      'validation.min15',
    ),
    checkIntMin(
      draft.maxPickupAdvanceDays,
      1,
      'scheduling',
      'maxPickupAdvanceDays',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.prePickupCutoffMinutes,
      0,
      'scheduling',
      'prePickupCutoffMinutes',
      'validation.nonNegativeInt',
    ),
    checkIntMin(
      draft.noShowGraceMinutes,
      0,
      'scheduling',
      'noShowGraceMinutes',
      'validation.nonNegativeInt',
    ),
    checkIntMin(
      draft.maxActiveDraftsPerOwner,
      1,
      'scheduling',
      'maxActiveDraftsPerOwner',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxActivePublishedLoadsPerOwner,
      1,
      'scheduling',
      'maxActivePublishedLoadsPerOwner',
      'validation.positiveInt',
    ),
    checkIntRange(
      draft.maxBulkLoadsPerBatch,
      1,
      200,
      'scheduling',
      'maxBulkLoadsPerBatch',
      'validation.range1to200',
    ),
  ];
  for (const err of tab1Checks) {
    if (err) return err;
  }

  // Tab 2: Stops, Items & Attachments
  const tab2Checks = [
    checkIntMin(
      draft.maxStopsPerLoad,
      2,
      'loadLimits',
      'maxStopsPerLoad',
      'validation.min2',
    ),
    checkIntMin(
      draft.maxItemsPerLoad,
      1,
      'loadLimits',
      'maxItemsPerLoad',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxCargoPhotosPerLoad,
      1,
      'loadLimits',
      'maxCargoPhotosPerLoad',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxSupportingDocsPerLoad,
      0,
      'loadLimits',
      'maxSupportingDocsPerLoad',
      'validation.nonNegativeInt',
    ),
    checkIntRange(
      draft.maxCargoPhotoSizeMb,
      1,
      25,
      'loadLimits',
      'maxCargoPhotoSizeMb',
      'validation.size1to25',
    ),
    checkIntRange(
      draft.maxSupportingDocSizeMb,
      1,
      25,
      'loadLimits',
      'maxSupportingDocSizeMb',
      'validation.size1to25',
    ),
  ];
  for (const err of tab2Checks) {
    if (err) return err;
  }

  // Tab 3: Marketplace, Radar & Unified Anti-Sniping Switch
  const tab3Checks = [
    checkIntMin(
      draft.minNetworkPhaseMinutes,
      1,
      'marketplace',
      'minNetworkPhaseMinutes',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxNetworkPhaseMinutes,
      1,
      'marketplace',
      'maxNetworkPhaseMinutes',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.defaultNetworkPhaseMinutes,
      1,
      'marketplace',
      'defaultNetworkPhaseMinutes',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.minBiddingWindowMinutes,
      5,
      'marketplace',
      'minBiddingWindowMinutes',
      'validation.min5',
    ),
    checkIntMin(
      draft.maxBiddingWindowMinutes,
      5,
      'marketplace',
      'maxBiddingWindowMinutes',
      'validation.min5',
    ),
    checkIntMin(
      draft.maxPublishingCyclesPerLoad,
      1,
      'marketplace',
      'maxPublishingCyclesPerLoad',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.defaultDriverSearchRadiusKm,
      1,
      'marketplace',
      'defaultDriverSearchRadiusKm',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxDriverSearchRadiusKm,
      1,
      'marketplace',
      'maxDriverSearchRadiusKm',
      'validation.positiveInt',
    ),
  ];
  for (const err of tab3Checks) {
    if (err) return err;
  }

  const minNet = Number(draft.minNetworkPhaseMinutes);
  const maxNet = Number(draft.maxNetworkPhaseMinutes);
  const defNet = Number(draft.defaultNetworkPhaseMinutes);
  if (maxNet < minNet) {
    return {
      tab: 'marketplace',
      field: 'maxNetworkPhaseMinutes',
      messageKey: 'validation.networkMaxBelowMin',
    };
  }
  if (defNet < minNet || defNet > maxNet) {
    return {
      tab: 'marketplace',
      field: 'defaultNetworkPhaseMinutes',
      messageKey: 'validation.networkDefaultOutOfRange',
    };
  }

  const minBid = Number(draft.minBiddingWindowMinutes);
  const maxBid = Number(draft.maxBiddingWindowMinutes);
  if (maxBid < minBid) {
    return {
      tab: 'marketplace',
      field: 'maxBiddingWindowMinutes',
      messageKey: 'validation.biddingMaxBelowMin',
    };
  }

  const defRad = Number(draft.defaultDriverSearchRadiusKm);
  const maxRad = Number(draft.maxDriverSearchRadiusKm);
  if (maxRad < defRad) {
    return {
      tab: 'marketplace',
      field: 'maxDriverSearchRadiusKm',
      messageKey: 'validation.radarMaxBelowDefault',
    };
  }

  if (draft.antiSnipingEnabled) {
    const antiChecks = [
      checkIntMin(
        draft.biddingAntiSnipingThresholdMinutes,
        1,
        'marketplace',
        'biddingAntiSnipingThresholdMinutes',
        'validation.positiveInt',
      ),
      checkIntMin(
        draft.biddingAntiSnipingExtendMinutes,
        1,
        'marketplace',
        'biddingAntiSnipingExtendMinutes',
        'validation.positiveInt',
      ),
      checkIntMin(
        draft.biddingAntiSnipingMaxExtensions,
        1,
        'marketplace',
        'biddingAntiSnipingMaxExtensions',
        'validation.positiveInt',
      ),
    ];
    for (const err of antiChecks) {
      if (err) return err;
    }
  }

  // Tab 4: Reversals & Finance SLAs
  const tab4Checks = [
    checkIntMin(
      draft.maxBidRevisionsPerBid,
      0,
      'reversalsFinance',
      'maxBidRevisionsPerBid',
      'validation.nonNegativeInt',
    ),
    checkIntMin(
      draft.bidWithdrawCutoffMinutes,
      0,
      'reversalsFinance',
      'bidWithdrawCutoffMinutes',
      'validation.nonNegativeInt',
    ),
    checkIntMin(
      draft.maxPendingBidsPerIndependentDriver,
      1,
      'reversalsFinance',
      'maxPendingBidsPerIndependentDriver',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.maxPendingBidsPerTransportPartner,
      1,
      'reversalsFinance',
      'maxPendingBidsPerTransportPartner',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.reversalResponseWindowMinutes,
      5,
      'reversalsFinance',
      'reversalResponseWindowMinutes',
      'validation.min5',
    ),
    checkIntMin(
      draft.freeReversalHoursBeforePickup,
      0,
      'reversalsFinance',
      'freeReversalHoursBeforePickup',
      'validation.nonNegativeInt',
    ),
  ];
  for (const err of tab4Checks) {
    if (err) return err;
  }

  const compPct = Number(draft.lateReversalCompensationPercent);
  if (
    !draft.lateReversalCompensationPercent.trim() ||
    !Number.isFinite(compPct) ||
    compPct < 0 ||
    compPct > 100
  ) {
    return {
      tab: 'reversalsFinance',
      field: 'lateReversalCompensationRate',
      messageKey: 'validation.percent0to100',
    };
  }

  const slaChecks = [
    checkIntMin(
      draft.topupReceiptReviewSlaMinutes,
      5,
      'reversalsFinance',
      'topupReceiptReviewSlaMinutes',
      'validation.min5',
    ),
    checkIntMin(
      draft.payoutReviewSlaMinutes,
      5,
      'reversalsFinance',
      'payoutReviewSlaMinutes',
      'validation.min5',
    ),
    checkIntMin(
      draft.settlementAutoConfirmHours,
      1,
      'reversalsFinance',
      'settlementAutoConfirmHours',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.disputeClaimWindowHours,
      1,
      'reversalsFinance',
      'disputeClaimWindowHours',
      'validation.positiveInt',
    ),
    checkIntMin(
      draft.sagaMaxAutoRetries,
      1,
      'reversalsFinance',
      'sagaMaxAutoRetries',
      'validation.positiveInt',
    ),
  ];
  for (const err of slaChecks) {
    if (err) return err;
  }

  const trimmedReason = changeReason.trim();
  if (!trimmedReason) {
    return {
      tab: 'marketplace',
      field: 'changeReason',
      messageKey: 'validation.reasonRequired',
    };
  }
  if (trimmedReason.length < 5) {
    return {
      tab: 'marketplace',
      field: 'changeReason',
      messageKey: 'validation.reasonMinLength',
    };
  }

  return null;
}
