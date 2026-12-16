import type {
  CargoCategoryFormInput,
  MeasurementUnitFormInput,
  PackagingOrDocumentFormInput,
} from '../types/cargoCatalogs.types.ts';

export type CatalogFormField =
  | 'code'
  | 'nameAr'
  | 'nameEn'
  | 'symbolAr'
  | 'symbolEn'
  | 'conversionFactorToBase'
  | 'iconKey'
  | 'mediaUrl'
  | 'sortOrder';

export interface SequentialValidationError {
  field: CatalogFormField;
  messageKey: string;
}

const CODE_REGEX = /^[A-Z0-9_]+$/;

function isValidHttpUrlOrEmpty(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateCommonCodeAndNames(
  code: string,
  nameAr: string,
  nameEn: string,
  isCreate: boolean,
): SequentialValidationError | null {
  if (isCreate) {
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      return { field: 'code', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(trimmedCode)) {
      return { field: 'code', messageKey: 'validation.codeFormat' };
    }
  }
  if (!nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  return null;
}

function validateSortOrder(sortOrder: number): SequentialValidationError | null {
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential single-error validator for CargoCategoryDrawer. */
export function validateCargoCategorySequential(
  input: CargoCategoryFormInput,
  isCreate: boolean,
): SequentialValidationError | null {
  const baseError = validateCommonCodeAndNames(
    input.code,
    input.nameAr,
    input.nameEn,
    isCreate,
  );
  if (baseError) return baseError;

  if (!input.iconKey.trim()) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (!isValidHttpUrlOrEmpty(input.mediaUrl)) {
    return { field: 'mediaUrl', messageKey: 'validation.mediaUrlInvalid' };
  }
  return validateSortOrder(input.sortOrder);
}

/** Rule 09 sequential single-error validator for MeasurementUnitDrawer. */
export function validateMeasurementUnitSequential(
  input: MeasurementUnitFormInput,
  isCreate: boolean,
): SequentialValidationError | null {
  const baseError = validateCommonCodeAndNames(
    input.code,
    input.nameAr,
    input.nameEn,
    isCreate,
  );
  if (baseError) return baseError;

  if (!input.symbolAr.trim()) {
    return { field: 'symbolAr', messageKey: 'validation.symbolArRequired' };
  }
  if (!input.symbolEn.trim()) {
    return { field: 'symbolEn', messageKey: 'validation.symbolEnRequired' };
  }

  const parsedFactor = Number(input.conversionFactorToBase);
  if (!Number.isFinite(parsedFactor) || parsedFactor <= 0) {
    return {
      field: 'conversionFactorToBase',
      messageKey: 'validation.conversionPositive',
    };
  }
  return validateSortOrder(input.sortOrder);
}

/** Rule 09 sequential single-error validator for PackagingUnit & DocumentType Drawers. */
export function validatePackagingOrDocumentSequential(
  input: PackagingOrDocumentFormInput,
  options: { isCreate: boolean; requireIcon: boolean },
): SequentialValidationError | null {
  const baseError = validateCommonCodeAndNames(
    input.code,
    input.nameAr,
    input.nameEn,
    options.isCreate,
  );
  if (baseError) return baseError;

  if (options.requireIcon && !input.iconKey.trim()) {
    return { field: 'iconKey', messageKey: 'validation.iconRequired' };
  }
  if (options.requireIcon && !isValidHttpUrlOrEmpty(input.mediaUrl)) {
    return { field: 'mediaUrl', messageKey: 'validation.mediaUrlInvalid' };
  }
  return validateSortOrder(input.sortOrder);
}
