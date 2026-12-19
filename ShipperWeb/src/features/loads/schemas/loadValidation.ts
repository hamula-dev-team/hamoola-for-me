import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';

export interface DraftValidationResult {
  field: string;
  messageKey: string;
  stepIndex: number;
}

export interface PublishReadinessSummary {
  stopsOk: boolean;
  cargoOk: boolean;
  windowsOk: boolean;
  fixedPricingOk: boolean;
  isReady: boolean;
}

export function evaluatePublishReadiness(
  payload: LocalDraftPayload,
): PublishReadinessSummary {
  const hasPickup = payload.locations.some((s) => s.locationType === 'Pickup');
  const hasDropoff = payload.locations.some((s) => s.locationType === 'Dropoff');
  const stopsValid =
    payload.locations.length >= 2 &&
    hasPickup &&
    hasDropoff &&
    payload.locations.every(
      (s) =>
        Boolean(s.regionId) &&
        (Boolean(s.cityId) ||
          Boolean(s.logisticsHubId) ||
          (s.latitude !== null && s.longitude !== null)),
    );

  const cargoOk =
    Boolean(payload.primaryCargoCategoryId) &&
    payload.estimatedTotalWeightKg !== null &&
    payload.estimatedTotalWeightKg > 0;

  const startMs = payload.pickupWindowStartUtc
    ? Date.parse(payload.pickupWindowStartUtc)
    : NaN;
  const endMs = payload.pickupWindowEndUtc
    ? Date.parse(payload.pickupWindowEndUtc)
    : NaN;
  const windowsOk =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs;

  const hasTruckSpec =
    Boolean(payload.truckTypeId) &&
    (Boolean(payload.bodyTypeId) ||
      Boolean(payload.trailerTypeId) ||
      Boolean(payload.customTruckSpecification?.trim()));

  const fixedPricingOk =
    payload.isNegotiable ||
    (hasTruckSpec &&
      payload.freightPriceAmount !== null &&
      payload.freightPriceAmount > 0);

  return {
    stopsOk: stopsValid,
    cargoOk,
    windowsOk,
    fixedPricingOk,
    isReady: stopsValid && cargoOk && windowsOk && fixedPricingOk,
  };
}

/** Sequential field-by-field validator (Rule 09) before official save. */
export function validateDraftForSave(
  payload: LocalDraftPayload,
): DraftValidationResult | null {
  if (payload.pickupWindowStartUtc && payload.pickupWindowEndUtc) {
    if (
      Date.parse(payload.pickupWindowEndUtc) <
      Date.parse(payload.pickupWindowStartUtc)
    ) {
      return {
        field: 'pickupWindowEndUtc',
        messageKey: 'loads:editor.validation.windowOrderInvalid',
        stepIndex: 3,
      };
    }
  }
  if (payload.pickupWindowStartUtc && payload.deliveryDeadlineUtc) {
    if (
      Date.parse(payload.deliveryDeadlineUtc) <
      Date.parse(payload.pickupWindowStartUtc)
    ) {
      return {
        field: 'deliveryDeadlineUtc',
        messageKey: 'loads:editor.validation.windowOrderInvalid',
        stepIndex: 3,
      };
    }
  }
  return null;
}

/** Sequential validator (Rule 09) enforcing full publish readiness before POST /publish. */
export function validateDraftForPublish(
  payload: LocalDraftPayload,
): DraftValidationResult | null {
  const hasPickup = payload.locations.some((s) => s.locationType === 'Pickup');
  const hasDropoff = payload.locations.some((s) => s.locationType === 'Dropoff');

  if (payload.locations.length < 2 || !hasPickup || !hasDropoff) {
    return {
      field: 'locations',
      messageKey: 'loads:editor.validation.twoStopsRequired',
      stepIndex: 0,
    };
  }

  for (let i = 0; i < payload.locations.length; i++) {
    const stop = payload.locations[i];
    if (!stop.regionId) {
      return {
        field: `stop-${i}-regionId`,
        messageKey: 'loads:editor.validation.stopOutOfScope',
        stepIndex: 0,
      };
    }
    const hasExactPin = stop.latitude !== null && stop.longitude !== null;
    if (!stop.cityId && !stop.logisticsHubId && !hasExactPin) {
      return {
        field: `stop-${i}-cityOrPin`,
        messageKey: 'loads:editor.validation.stopNeedsCityOrPin',
        stepIndex: 0,
      };
    }
  }

  if (!payload.primaryCargoCategoryId) {
    return {
      field: 'primaryCargoCategoryId',
      messageKey: 'loads:editor.validation.cargoRequired',
      stepIndex: 1,
    };
  }

  if (
    payload.estimatedTotalWeightKg === null ||
    payload.estimatedTotalWeightKg <= 0
  ) {
    return {
      field: 'estimatedTotalWeightKg',
      messageKey: 'loads:editor.validation.weightRequired',
      stepIndex: 1,
    };
  }

  if (!payload.pickupWindowStartUtc || !payload.pickupWindowEndUtc) {
    return {
      field: 'pickupWindowStartUtc',
      messageKey: 'loads:editor.validation.windowRequired',
      stepIndex: 3,
    };
  }

  const saveErr = validateDraftForSave(payload);
  if (saveErr) return saveErr;

  if (!payload.isNegotiable) {
    const hasTruckSpec =
      Boolean(payload.truckTypeId) &&
      (Boolean(payload.bodyTypeId) ||
        Boolean(payload.trailerTypeId) ||
        Boolean(payload.customTruckSpecification?.trim()));

    if (
      !hasTruckSpec ||
      payload.freightPriceAmount === null ||
      payload.freightPriceAmount <= 0
    ) {
      return {
        field: 'freightPriceAmount',
        messageKey: 'loads:editor.validation.fixedRequiresSpecAndAmount',
        stepIndex: 3,
      };
    }
  }

  return null;
}
