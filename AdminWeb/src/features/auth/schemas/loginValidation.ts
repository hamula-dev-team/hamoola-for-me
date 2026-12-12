export type AdminLoginField = 'email' | 'password';

export interface AdminLoginValidationError {
  field: AdminLoginField;
  messageKey: string;
}

export interface AdminLoginInput {
  email: string;
  password: string;
}

const CORPORATE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Evaluates AdminLoginScreen inputs strictly top-to-bottom and returns
 * at most ONE structured localization error key (Rule 09 & Rule 05).
 */
export function validateAdminLoginSequential(
  input: AdminLoginInput,
): AdminLoginValidationError | null {
  const normalizedEmail = input.email.trim();
  if (!normalizedEmail) {
    return {
      field: 'email',
      messageKey: 'auth:screens.AdminLoginScreen.errors.emailRequired',
    };
  }

  if (!CORPORATE_EMAIL_REGEX.test(normalizedEmail)) {
    return {
      field: 'email',
      messageKey: 'auth:screens.AdminLoginScreen.errors.emailInvalid',
    };
  }

  if (!input.password.trim()) {
    return {
      field: 'password',
      messageKey: 'auth:screens.AdminLoginScreen.errors.passwordRequired',
    };
  }

  return null;
}
