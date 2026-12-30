export interface SequentialValidationResult<TField extends string> {
  field: TField;
  messageKey: string;
}

export function validateAuditReason(
  reason: string,
): SequentialValidationResult<'reason'> | null {
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    return { field: 'reason', messageKey: 'identity:validation.reasonRequired' };
  }
  if (trimmed.length < 5) {
    return { field: 'reason', messageKey: 'identity:validation.reasonMinLength' };
  }
  return null;
}

export function validateChangePhoneInput(input: {
  countryCode: string;
  phoneNumber: string;
  reason: string;
}): SequentialValidationResult<'countryCode' | 'phoneNumber' | 'reason'> | null {
  if (input.countryCode.trim().length === 0) {
    return { field: 'countryCode', messageKey: 'identity:validation.countryCodeRequired' };
  }
  const digits = input.phoneNumber.replace(/\D/g, '');
  if (digits.length === 0) {
    return { field: 'phoneNumber', messageKey: 'identity:validation.phoneRequired' };
  }
  if (digits.length < 7 || digits.length > 15) {
    return { field: 'phoneNumber', messageKey: 'identity:validation.phoneInvalid' };
  }
  if (input.reason.trim().length === 0) {
    return { field: 'reason', messageKey: 'identity:validation.reasonRequired' };
  }
  return null;
}

export function validateNationalityInput(
  input: { code: string; nameAr: string; nameEn: string },
  isEdit: boolean,
): SequentialValidationResult<'code' | 'nameAr' | 'nameEn'> | null {
  if (!isEdit) {
    const code = input.code.trim();
    if (code.length === 0) {
      return { field: 'code', messageKey: 'identity:validation.nationalityCodeRequired' };
    }
    if (!/^[A-Za-z]{2}$/.test(code)) {
      return { field: 'code', messageKey: 'identity:validation.nationalityCodeInvalid' };
    }
  }
  if (input.nameAr.trim().length === 0) {
    return { field: 'nameAr', messageKey: 'identity:validation.nameArRequired' };
  }
  if (input.nameEn.trim().length === 0) {
    return { field: 'nameEn', messageKey: 'identity:validation.nameEnRequired' };
  }
  return null;
}

export function validatePublishTermsInput(input: {
  targetRole: string;
  versionCode: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
}): SequentialValidationResult<
  'targetRole' | 'versionCode' | 'titleAr' | 'titleEn' | 'contentAr' | 'contentEn'
> | null {
  if (input.targetRole.trim().length === 0) {
    return { field: 'targetRole', messageKey: 'identity:validation.targetRoleRequired' };
  }
  if (input.versionCode.trim().length === 0) {
    return { field: 'versionCode', messageKey: 'identity:validation.versionCodeRequired' };
  }
  if (input.titleAr.trim().length === 0) {
    return { field: 'titleAr', messageKey: 'identity:validation.titleArRequired' };
  }
  if (input.titleEn.trim().length === 0) {
    return { field: 'titleEn', messageKey: 'identity:validation.titleEnRequired' };
  }
  if (input.contentAr.trim().length === 0) {
    return { field: 'contentAr', messageKey: 'identity:validation.contentArRequired' };
  }
  if (input.contentEn.trim().length === 0) {
    return { field: 'contentEn', messageKey: 'identity:validation.contentEnRequired' };
  }
  return null;
}
