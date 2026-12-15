import type { AppIconName } from '../components/icons/AppIcon.tsx';

export interface CountryOption {
  isoCode: 'YE' | 'SA' | 'AE' | 'OM';
  dialCode: '+967' | '+966' | '+971' | '+968';
  flagIcon: AppIconName;
  maxLength: number;
  placeholder: string;
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  {
    isoCode: 'YE',
    dialCode: '+967',
    flagIcon: 'flagYe',
    maxLength: 9,
    placeholder: '770 000 000',
  },
  {
    isoCode: 'SA',
    dialCode: '+966',
    flagIcon: 'flagSa',
    maxLength: 9,
    placeholder: '50 000 0000',
  },
  {
    isoCode: 'AE',
    dialCode: '+971',
    flagIcon: 'flagAe',
    maxLength: 9,
    placeholder: '50 000 0000',
  },
  {
    isoCode: 'OM',
    dialCode: '+968',
    flagIcon: 'flagOm',
    maxLength: 8,
    placeholder: '9000 0000',
  },
];

export const ARAB_NATIONALITY_CODES = [
  'YE',
  'SA',
  'AE',
  'OM',
  'KW',
  'QA',
  'BH',
  'EG',
  'JO',
  'LB',
  'SY',
  'IQ',
  'PS',
  'SD',
  'LY',
  'TN',
  'DZ',
  'MA',
  'MR',
  'SO',
  'DJ',
  'KM',
] as const;

export const TRANSPORT_UNIT_TYPES = [
  'TRACTOR_WITH_TRAILER',
  'HEAVY_TRUCK',
  'DYNA',
  'DUMP_TRUCK',
  'REFRIGERATED_TRUCK',
  'TANKER_TRUCK',
  'TRACTOR',
  'HEAVY_EQUIPMENT',
] as const;

export type TransportUnitType = (typeof TRANSPORT_UNIT_TYPES)[number];

export const VEHICLE_BODY_TYPES = [
  'FLATBED',
  'CLOSED_BOX',
  'CONTAINER_CARRIER',
  'REFRIGERATED',
  'DUMP',
  'TANKER',
  'OPEN_SIDES',
  'EQUIPMENT_CARRIER',
  'OTHER',
] as const;

export type VehicleBodyType = (typeof VEHICLE_BODY_TYPES)[number];

export const LICENSE_CATEGORIES = [
  'HEAVY_TRANSPORT',
  'MEDIUM_TRANSPORT',
  'PUBLIC_WORKS',
] as const;

export type LicenseCategory = (typeof LICENSE_CATEGORIES)[number];

const COMPATIBILITY_MAP: Record<LicenseCategory, ReadonlySet<TransportUnitType>> = {
  HEAVY_TRANSPORT: new Set([
    'TRACTOR_WITH_TRAILER',
    'HEAVY_TRUCK',
    'TRACTOR',
    'TANKER_TRUCK',
    'REFRIGERATED_TRUCK',
    'DUMP_TRUCK',
    'DYNA',
  ]),
  MEDIUM_TRANSPORT: new Set([
    'DYNA',
    'REFRIGERATED_TRUCK',
    'DUMP_TRUCK',
    'TANKER_TRUCK',
  ]),
  PUBLIC_WORKS: new Set(['HEAVY_EQUIPMENT', 'DUMP_TRUCK']),
};

export function isLicenseCompatibleWithUnit(
  license: LicenseCategory,
  unitType: TransportUnitType,
): boolean {
  return COMPATIBILITY_MAP[license].has(unitType);
}

export function getRequiredLicenseForUnit(
  unitType: TransportUnitType,
): LicenseCategory {
  if (unitType === 'HEAVY_EQUIPMENT') return 'PUBLIC_WORKS';
  if (unitType === 'DYNA') return 'MEDIUM_TRANSPORT';
  return 'HEAVY_TRANSPORT';
}

export function normalizePhoneDigits(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.startsWith('0')) {
    return digitsOnly.slice(1);
  }
  return digitsOnly;
}

export function formatPhoneDisplay(dialCode: string, phoneDigits: string): string {
  const clean = normalizePhoneDigits(phoneDigits);
  if (!clean) return dialCode;
  if (clean.length === 9) {
    return `${dialCode} ${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6)}`;
  }
  if (clean.length === 8) {
    return `${dialCode} ${clean.slice(0, 4)} ${clean.slice(4)}`;
  }
  return `${dialCode} ${clean}`;
}

export function validateIdentityName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'validation.common.required';
  if (trimmed.length < 2) return 'validation.common.nameTooShort';
  return null;
}

export function validatePhoneNumber(
  rawPhone: string,
  dialCode: CountryOption['dialCode'],
): string | null {
  const digits = normalizePhoneDigits(rawPhone);
  if (!digits) return 'validation.phone.required';
  if (dialCode === '+967') {
    return /^(70|71|73|77|78)[0-9]{7}$/.test(digits)
      ? null
      : 'validation.phone.invalidYemen';
  }
  if (dialCode === '+968') {
    return /^[0-9]{8}$/.test(digits) ? null : 'validation.phone.invalidOman';
  }
  return /^[0-9]{9}$/.test(digits) ? null : 'validation.phone.invalidNineDigits';
}

export interface PasswordRulesEvaluation {
  hasMinLength: boolean;
  hasLettersAndNumbers: boolean;
  matchesConfirm: boolean;
  strength: 'weak' | 'medium' | 'strong';
}

export function evaluatePasswordRules(
  password: string,
  confirmPassword: string,
): PasswordRulesEvaluation {
  const hasMinLength = password.length >= 8;
  const hasLettersAndNumbers =
    /[A-Za-z\u0600-\u06FF]/.test(password) && /\d/.test(password);
  const matchesConfirm = password.length > 0 && password === confirmPassword;

  let strength: 'weak' | 'medium' | 'strong' = 'weak';
  if (hasMinLength && hasLettersAndNumbers && password.length >= 10) {
    strength = 'strong';
  } else if (hasMinLength || hasLettersAndNumbers) {
    strength = 'medium';
  }

  return {
    hasMinLength,
    hasLettersAndNumbers,
    matchesConfirm,
    strength,
  };
}

export function validatePassword(value: string): string | null {
  if (!value) return 'validation.password.required';
  if (value.length < 8) return 'validation.password.tooShort';
  if (!/[A-Za-z\u0600-\u06FF]/.test(value) || !/\d/.test(value)) {
    return 'validation.password.lettersAndNumbers';
  }
  return null;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (!confirmPassword) return 'validation.password.confirmRequired';
  if (password !== confirmPassword) return 'validation.password.mismatch';
  return null;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export function validateAttachmentFile(file: File): string | null {
  if (file.size <= 0) return 'validation.attachment.emptyFile';
  if (file.size > MAX_FILE_BYTES) return 'validation.attachment.tooLarge';
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return 'validation.attachment.invalidType';
  }
  return null;
}

export function validateIdNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'validation.identity.idNumberRequired';
  if (!/^[A-Za-z0-9-]+$/.test(trimmed)) {
    return 'validation.identity.idNumberFormat';
  }
  return null;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
