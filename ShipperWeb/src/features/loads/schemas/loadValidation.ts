import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import { hasInvalidItemDimensions } from '../utils/itemVolumeMath.ts';

export interface DraftValidationResult {
  field: string;
  messageKey: string;
  stepIndex: number;
}

export interface PublishReadinessOptions {
  cargoPhotoRequired?: boolean;
  cargoPhotosCount?: number;
}

export interface PublishReadinessSummary {
  stopsOk: boolean;
  cargoOk: boolean;
  photosOk: boolean;
  windowsOk: boolean;
  fixedPricingOk: boolean;
  isReady: boolean;
}

export function evaluatePublishReadiness(
  payload: LocalDraftPayload,
  options?: PublishReadinessOptions,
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

  const items = payload.items ?? [];
  const isItemized = payload.weightInputMode === 'ItemizedWeightRequired';
  const itemsOk =
    items.length >= 1 &&
    items.every((item) => {
      const dims = [item.lengthCm, item.widthCm, item.heightCm];
      const dimsCount = dims.filter((v) => v !== null).length;
      const dimsValid =
        dimsCount === 0 || (dimsCount === 3 && dims.every((v) => (v ?? 0) > 0));
      const weightValid = !isItemized || (item.unitWeightKg ?? 0) > 0;
      return (
        Boolean(item.itemDescription?.trim()) &&
        (item.quantity ?? 0) > 0 &&
        Boolean(item.packagingUnitId) &&
        dimsValid &&
        weightValid
      );
    });

  const effectiveWeightKg = isItemized
    ? items.reduce(
        (acc, item) =>
          acc +
          ((item.quantity ?? 0) > 0 && (item.unitWeightKg ?? 0) > 0
            ? (item.quantity ?? 0) * (item.unitWeightKg ?? 0)
            : 0),
        0,
      )
    : (payload.estimatedTotalWeightKg ?? 0);

  const cargoOk =
    Boolean(payload.primaryCargoCategoryId) && effectiveWeightKg > 0 && itemsOk;

  const photosOk =
    !(options?.cargoPhotoRequired ?? false) || (options?.cargoPhotosCount ?? 0) >= 1;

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
    photosOk,
    windowsOk,
    fixedPricingOk,
    isReady: stopsValid && cargoOk && photosOk && windowsOk && fixedPricingOk,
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

  for (let i = 0; i < (payload.items ?? []).length; i++) {
    const item = payload.items[i];
    if (
      (item.quantity !== null && item.quantity <= 0) ||
      (item.unitWeightKg !== null && item.unitWeightKg <= 0) ||
      (item.unitVolumeCbm !== null && item.unitVolumeCbm <= 0)
    ) {
      return {
        field: `item-${i}-values`,
        messageKey: 'loads:editor.validation.itemPositiveValues',
        stepIndex: 1,
      };
    }
    const dims = [item.lengthCm, item.widthCm, item.heightCm];
    const dimsCount = dims.filter((v) => v !== null).length;
    if (
      (dimsCount > 0 && dimsCount < 3) ||
      (dimsCount === 3 && dims.some((v) => (v ?? 0) <= 0))
    ) {
      return {
        field: `item-${i}-dimensions`,
        messageKey: 'loads:editor.validation.itemDimensionsIncomplete',
        stepIndex: 1,
      };
    }
  }

  return null;
}

/** Sequential validator (Rule 09) enforcing full publish readiness before POST /publish. */
export function validateDraftForPublish(
  payload: LocalDraftPayload,
  options?: PublishReadinessOptions,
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
    const hasExactPin = stop.latitude !== null && stop.longitude !== null;
    if (!stop.regionId && (!hasExactPin || stop.cityId || stop.logisticsHubId)) {
      return {
        field: `stop-${i}-regionId`,
        messageKey: 'loads:editor.validation.stopOutOfScope',
        stepIndex: 0,
      };
    }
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

  const items = payload.items ?? [];
  if (items.length === 0) {
    return {
      field: 'items',
      messageKey: 'loads:editor.validation.itemsRequired',
      stepIndex: 1,
    };
  }

  const isItemized = payload.weightInputMode === 'ItemizedWeightRequired';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (
      !item.itemDescription?.trim() ||
      item.quantity === null ||
      item.quantity <= 0 ||
      !item.packagingUnitId
    ) {
      return {
        field: `item-${i}-details`,
        messageKey: 'loads:editor.validation.itemIncomplete',
        stepIndex: 1,
      };
    }
    if (isItemized && (item.unitWeightKg === null || item.unitWeightKg <= 0)) {
      return {
        field: `item-${i}-unitWeightKg`,
        messageKey: 'loads:editor.validation.itemWeightRequired',
        stepIndex: 1,
      };
    }
    if (hasInvalidItemDimensions(item)) {
      return {
        field: `item-${i}-dimensions`,
        messageKey: 'loads:editor.validation.itemDimensionsIncomplete',
        stepIndex: 1,
      };
    }
  }

  const effectiveWeightKg = isItemized
    ? items.reduce(
        (acc, item) => acc + (item.quantity ?? 0) * (item.unitWeightKg ?? 0),
        0,
      )
    : (payload.estimatedTotalWeightKg ?? 0);

  if (effectiveWeightKg <= 0) {
    return {
      field: 'estimatedTotalWeightKg',
      messageKey: 'loads:editor.validation.weightRequired',
      stepIndex: 1,
    };
  }

  if ((options?.cargoPhotoRequired ?? false) && (options?.cargoPhotosCount ?? 0) < 1) {
    return {
      field: 'cargoPhotos',
      messageKey: 'loads:editor.validation.cargoPhotoRequired',
      stepIndex: 4,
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
