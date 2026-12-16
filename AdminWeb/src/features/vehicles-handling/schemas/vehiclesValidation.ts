import type {
  BodyTypeFormInput,
  HandlingRequirementFormInput,
  TrailerTypeFormInput,
  TruckTypeDto,
  TruckTypeFormInput,
  VehiclePresetFormInput,
  VehiclesFieldError,
} from '../types/vehicles.types.ts';

const CODE_REGEX = /^[A-Z0-9_]+$/;

function validateOptionalImageUrl(imageUrl: string): VehiclesFieldError | null {
  const trimmed = imageUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { field: 'imageUrl', messageKey: 'validation.imageUrlInvalid' };
    }
  } catch {
    return { field: 'imageUrl', messageKey: 'validation.imageUrlInvalid' };
  }
  return null;
}

/** Rule 09 sequential validator for Vehicle Preset create/edit form. */
export function validatePresetForm(
  input: VehiclePresetFormInput,
  selectedTruck: TruckTypeDto | undefined,
): VehiclesFieldError | null {
  if (!input.displayNameAr.trim()) {
    return { field: 'displayNameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.displayNameEn.trim()) {
    return { field: 'displayNameEn', messageKey: 'validation.nameEnRequired' };
  }
  if (!input.truckTypeId.trim() || !selectedTruck) {
    return { field: 'truckTypeId', messageKey: 'validation.truckRequired' };
  }
  if (
    selectedTruck.structuralCategory === 'Rigid' &&
    !input.bodyTypeId.trim()
  ) {
    return {
      field: 'bodyTypeId',
      messageKey: 'validation.bodyRequiredForRigid',
    };
  }
  if (
    selectedTruck.structuralCategory === 'Articulated' &&
    !input.trailerTypeId.trim()
  ) {
    return {
      field: 'trailerTypeId',
      messageKey: 'validation.trailerRequiredForArticulated',
    };
  }
  const urlErr = validateOptionalImageUrl(input.imageUrl);
  if (urlErr) return urlErr;
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential validator for Truck Type create/edit form. */
export function validateTruckForm(
  input: TruckTypeFormInput,
  isCreate: boolean,
  isProtectedOther: boolean,
): VehiclesFieldError | null {
  if (isCreate) {
    const code = input.code.trim().toUpperCase();
    if (!code) {
      return { field: 'code', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(code)) {
      return { field: 'code', messageKey: 'validation.codeFormat' };
    }
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }

  if (!isProtectedOther) {
    const minStr = input.defaultMinPayloadTons.trim();
    const maxStr = input.defaultMaxPayloadTons.trim();
    const minVal = minStr === '' ? null : Number(minStr);
    const maxVal = maxStr === '' ? null : Number(maxStr);

    if (minVal !== null && (!Number.isFinite(minVal) || minVal < 0)) {
      return {
        field: 'defaultMinPayloadTons',
        messageKey: 'validation.minPayloadInvalid',
      };
    }
    if (
      maxVal !== null &&
      (!Number.isFinite(maxVal) || maxVal < 0 || (minVal !== null && maxVal < minVal))
    ) {
      return {
        field: 'defaultMaxPayloadTons',
        messageKey: 'validation.maxPayloadRange',
      };
    }

    const axlesStr = input.axleCount.trim();
    if (axlesStr !== '') {
      const axles = Number(axlesStr);
      if (!Number.isInteger(axles) || axles <= 0) {
        return { field: 'axleCount', messageKey: 'validation.axlesPositive' };
      }
    }
  }

  const urlErr = validateOptionalImageUrl(input.imageUrl);
  if (urlErr) return urlErr;
  if (!input.iconKey) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential validator for Body Type create/edit form. */
export function validateBodyForm(
  input: BodyTypeFormInput,
  isCreate: boolean,
): VehiclesFieldError | null {
  if (isCreate) {
    const code = input.code.trim().toUpperCase();
    if (!code) {
      return { field: 'code', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(code)) {
      return { field: 'code', messageKey: 'validation.codeFormat' };
    }
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  const urlErr = validateOptionalImageUrl(input.imageUrl);
  if (urlErr) return urlErr;
  if (!input.iconKey) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential validator for Trailer Type create/edit form (`equivalentBodyTypeId` required!). */
export function validateTrailerForm(
  input: TrailerTypeFormInput,
  isCreate: boolean,
): VehiclesFieldError | null {
  if (isCreate) {
    const code = input.code.trim().toUpperCase();
    if (!code) {
      return { field: 'code', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(code)) {
      return { field: 'code', messageKey: 'validation.codeFormat' };
    }
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  if (!input.equivalentBodyTypeId.trim()) {
    return {
      field: 'equivalentBodyTypeId',
      messageKey: 'validation.equivalentBodyRequired',
    };
  }
  const maxTons = Number(input.maxPayloadTons);
  if (
    !input.maxPayloadTons.trim() ||
    !Number.isFinite(maxTons) ||
    maxTons <= 0
  ) {
    return {
      field: 'maxPayloadTons',
      messageKey: 'validation.trailerPayloadPositive',
    };
  }
  if (input.standardLengthFeet.trim() !== '') {
    const len = Number(input.standardLengthFeet);
    if (!Number.isFinite(len) || len <= 0) {
      return {
        field: 'standardLengthFeet',
        messageKey: 'validation.lengthPositive',
      };
    }
  }
  const urlErr = validateOptionalImageUrl(input.imageUrl);
  if (urlErr) return urlErr;
  if (!input.iconKey) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential validator for Handling Requirement create/edit form (no orphans!). */
export function validateHandlingForm(
  input: HandlingRequirementFormInput,
  isCreate: boolean,
  isProtectedOther: boolean,
): VehiclesFieldError | null {
  if (isCreate) {
    const code = input.code.trim().toUpperCase();
    if (!code) {
      return { field: 'code', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(code)) {
      return { field: 'code', messageKey: 'validation.codeFormat' };
    }
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  if (
    !isProtectedOther &&
    !input.appliesToAllVehicles &&
    input.compatibleBodyTypeIds.length === 0
  ) {
    return {
      field: 'compatibleBodyTypeIds',
      messageKey: 'validation.handlingBodiesRequired',
    };
  }
  const urlErr = validateOptionalImageUrl(input.imageUrl);
  if (urlErr) return urlErr;
  if (!input.iconKey) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}
