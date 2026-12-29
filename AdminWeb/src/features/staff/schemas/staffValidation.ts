import type { EmploymentStatus } from '../../../shared/admin/types.ts';

export type StaffFormField =
  | 'fullNameAr'
  | 'fullNameEn'
  | 'email'
  | 'departmentCode'
  | 'roleCode'
  | 'initialPassword'
  | 'statusReason'
  | 'newPassword'
  | 'confirmPassword'
  | 'auditReason';

export interface StaffValidationError {
  field: StaffFormField;
  messageKey: string;
  messageParams?: Record<string, string | number>;
}

const CORPORATE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const ADMIN_STAFF_PASSWORD_MIN_LENGTH = 10;

export function validateCreateStaffSequential(input: {
  fullNameAr: string;
  fullNameEn: string;
  email: string;
  departmentCode: string;
  roleCode: string;
  initialPassword: string;
  auditReason: string;
}): StaffValidationError | null {
  const fullNameAr = input.fullNameAr.trim();
  if (!fullNameAr) {
    return { field: 'fullNameAr', messageKey: 'admin:staff.validation.fullNameArRequired' };
  }
  if (fullNameAr.length > 150) {
    return { field: 'fullNameAr', messageKey: 'admin:staff.validation.fullNameArMaxLength' };
  }
  const fullNameEn = input.fullNameEn.trim();
  if (!fullNameEn) {
    return { field: 'fullNameEn', messageKey: 'admin:staff.validation.fullNameEnRequired' };
  }
  if (fullNameEn.length > 150) {
    return { field: 'fullNameEn', messageKey: 'admin:staff.validation.fullNameEnMaxLength' };
  }
  const email = input.email.trim();
  if (!email) {
    return { field: 'email', messageKey: 'admin:staff.validation.emailRequired' };
  }
  if (email.length > 254) {
    return { field: 'email', messageKey: 'admin:staff.validation.emailMaxLength' };
  }
  if (!CORPORATE_EMAIL_REGEX.test(email)) {
    return { field: 'email', messageKey: 'admin:staff.validation.emailInvalid' };
  }
  if (!input.departmentCode.trim()) {
    return { field: 'departmentCode', messageKey: 'admin:staff.validation.departmentRequired' };
  }
  if (!input.roleCode.trim()) {
    return { field: 'roleCode', messageKey: 'admin:staff.validation.atLeastOneRoleRequired' };
  }
  if (input.initialPassword.length < ADMIN_STAFF_PASSWORD_MIN_LENGTH) {
    return {
      field: 'initialPassword',
      messageKey: 'admin:staff.validation.passwordMinLength',
      messageParams: { minLength: ADMIN_STAFF_PASSWORD_MIN_LENGTH },
    };
  }
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
  }
  return null;
}

export function validateUpdateAccessSequential(input: {
  departmentCode: string;
}): StaffValidationError | null {
  if (!input.departmentCode.trim()) {
    return { field: 'departmentCode', messageKey: 'admin:staff.validation.departmentRequired' };
  }
  return null;
}

export function validateChangeStatusSequential(input: {
  targetStatus: EmploymentStatus;
  statusReason: string;
  auditReason: string;
}): StaffValidationError | null {
  if (
    (input.targetStatus === 'SUSPENDED' || input.targetStatus === 'TERMINATED') &&
    !input.statusReason.trim()
  ) {
    return { field: 'statusReason', messageKey: 'admin:staff.validation.statusReasonRequired' };
  }
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
  }
  return null;
}

export function validateResetPasswordSequential(input: {
  newPassword: string;
  confirmPassword: string;
  auditReason: string;
}): StaffValidationError | null {
  if (input.newPassword.length < ADMIN_STAFF_PASSWORD_MIN_LENGTH) {
    return {
      field: 'newPassword',
      messageKey: 'admin:staff.validation.passwordMinLength',
      messageParams: { minLength: ADMIN_STAFF_PASSWORD_MIN_LENGTH },
    };
  }
  if (input.confirmPassword !== input.newPassword) {
    return { field: 'confirmPassword', messageKey: 'admin:staff.validation.passwordMismatch' };
  }
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
  }
  return null;
}

export function validateUnlockStaffSequential(input: {
  auditReason: string;
}): StaffValidationError | null {
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
  }
  return null;
}
