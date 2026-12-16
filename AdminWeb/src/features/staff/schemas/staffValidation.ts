import type { EmploymentStatus } from '../../../shared/admin/types.ts';

export type StaffFormField =
  | 'fullNameAr'
  | 'fullNameEn'
  | 'jobTitleAr'
  | 'jobTitleEn'
  | 'email'
  | 'departmentCode'
  | 'initialPassword'
  | 'roleCodes'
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
  jobTitleAr: string;
  jobTitleEn: string;
  email: string;
  departmentCode: string;
  initialPassword: string;
  roleCodes: string[];
  auditReason: string;
}): StaffValidationError | null {
  if (!input.fullNameAr.trim()) {
    return { field: 'fullNameAr', messageKey: 'admin:staff.validation.fullNameArRequired' };
  }
  if (!input.fullNameEn.trim()) {
    return { field: 'fullNameEn', messageKey: 'admin:staff.validation.fullNameEnRequired' };
  }
  if (!input.jobTitleAr.trim()) {
    return { field: 'jobTitleAr', messageKey: 'admin:staff.validation.jobTitleArRequired' };
  }
  if (!input.jobTitleEn.trim()) {
    return { field: 'jobTitleEn', messageKey: 'admin:staff.validation.jobTitleEnRequired' };
  }
  const email = input.email.trim();
  if (!email) {
    return { field: 'email', messageKey: 'admin:staff.validation.emailRequired' };
  }
  if (!CORPORATE_EMAIL_REGEX.test(email)) {
    return { field: 'email', messageKey: 'admin:staff.validation.emailInvalid' };
  }
  if (!input.departmentCode.trim()) {
    return { field: 'departmentCode', messageKey: 'admin:staff.validation.departmentRequired' };
  }
  if (input.initialPassword.length < ADMIN_STAFF_PASSWORD_MIN_LENGTH) {
    return {
      field: 'initialPassword',
      messageKey: 'admin:staff.validation.passwordMinLength',
      messageParams: { minLength: ADMIN_STAFF_PASSWORD_MIN_LENGTH },
    };
  }
  if (input.roleCodes.length === 0) {
    return { field: 'roleCodes', messageKey: 'admin:staff.validation.atLeastOneRoleRequired' };
  }
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
  }
  return null;
}

export function validateUpdateAccessSequential(input: {
  departmentCode: string;
  roleCodes: string[];
  auditReason: string;
}): StaffValidationError | null {
  if (!input.departmentCode.trim()) {
    return { field: 'departmentCode', messageKey: 'admin:staff.validation.departmentRequired' };
  }
  if (input.roleCodes.length === 0) {
    return { field: 'roleCodes', messageKey: 'admin:staff.validation.atLeastOneRoleRequired' };
  }
  if (input.auditReason.trim().length < 3) {
    return { field: 'auditReason', messageKey: 'admin:staff.validation.auditReasonRequired' };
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
