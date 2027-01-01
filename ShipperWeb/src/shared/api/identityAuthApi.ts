import { requestShipperApi, type ShipperApiResult } from './httpClient.ts';

export const SHIPPER_PORTAL_CODE = 'SHIPPER_WEB' as const;

export interface CountryCatalogItem {
  code: string;
  dialCode: string;
  countryNameAr: string;
  countryNameEn: string;
  nationalityNameAr: string;
  nationalityNameEn: string;
  phoneMinLength: number;
  phoneMaxLength: number;
  displayOrder: number;
}

export interface ActiveTermsPayload {
  id: string;
  targetRole: string;
  versionCode: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
  publishedAt: string;
}

export interface StartRegistrationRequest {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: string;
  phoneNumber: string;
  termsVersionId: string;
  preferredLanguage: string;
}

export interface StartRegistrationPayload {
  userId: string;
  portalAccountId: string;
  portalCode: string;
  role: string;
  countryCode: string;
  phoneNumber: string;
  otpLength: number;
  otpExpiresInSeconds: number;
  resendCooldownSeconds: number;
  deliveryProvider: string;
  devPreviewCode: string | null;
}

export interface ResendOtpPayload {
  portalCode: string;
  countryCode: string;
  phoneNumber: string;
  purpose: string;
  otpLength: number;
  otpExpiresInSeconds: number;
  resendCooldownSeconds: number;
  deliveryProvider: string;
  devPreviewCode: string | null;
}

export interface VerifyOtpPayload {
  userId: string;
  portalAccountId: string;
  portalCode: string;
  role: string;
  setupToken: string;
  setupTokenExpiresAt: string;
  passwordMinLength?: number;
}

export interface PublicAuthPolicyPayload {
  otpLength: number;
  otpExpiresInSeconds: number;
  otpResendCooldownSeconds: number;
  passwordMinLength: number;
  maxFailedLoginAttempts: number;
}

export interface ForgotPasswordVerifyOtpPayload {
  portalCode: string;
  setupToken: string;
  setupTokenExpiresAt: string;
  passwordMinLength: number;
}

export interface ServerAuthenticatedShipperDto {
  userId: string;
  portalAccountId: string;
  portalCode: string;
  customerCode?: string | null;
  accountType: 'SHIPPER_INDIVIDUAL' | 'SHIPPER_BUSINESS' | string;
  primaryRole: string;
  globalStatus: string;
  verificationStatus: 'UNVERIFIED' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED';
  accountStatus: string;
  isPhoneVerified: boolean;
  preferredLanguage: string;
  countryCode: string;
  phoneNumber: string;
  email: string | null;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  lastLoginAt: string | null;
}

export interface AuthSessionPayload {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: ServerAuthenticatedShipperDto;
}

export function fetchCountriesCatalogApi(
  language: string,
): Promise<ShipperApiResult<CountryCatalogItem[]>> {
  return requestShipperApi<CountryCatalogItem[]>(
    '/api/v1/identity/countries',
    {
      method: 'GET',
      language,
    },
  );
}

export function fetchPublicAuthPolicyApi(
  language: string,
): Promise<ShipperApiResult<PublicAuthPolicyPayload>> {
  return requestShipperApi<PublicAuthPolicyPayload>(
    '/api/v1/identity/auth/policy',
    {
      method: 'GET',
      language,
    },
  );
}

export function fetchActiveShipperTermsApi(
  language: string,
): Promise<ShipperApiResult<ActiveTermsPayload>> {
  return requestShipperApi<ActiveTermsPayload>(
    '/api/v1/identity/terms/active?targetRole=SHIPPER',
    {
      method: 'GET',
      language,
    },
  );
}

export function startRegistrationApi(
  input: StartRegistrationRequest,
  language: string,
): Promise<ShipperApiResult<StartRegistrationPayload>> {
  return requestShipperApi<StartRegistrationPayload>('/api/v1/identity/auth/register', {
    method: 'POST',
    language,
    body: {
      portalCode: SHIPPER_PORTAL_CODE,
      firstName: input.firstName,
      secondName: input.secondName,
      thirdName: input.thirdName,
      lastName: input.lastName,
      countryCode: input.countryCode,
      phoneNumber: input.phoneNumber,
      termsVersionId: input.termsVersionId,
      preferredLanguage: input.preferredLanguage,
    },
  });
}

export function resendRegistrationOtpApi(
  countryCode: string,
  phoneNumber: string,
  language: string,
): Promise<ShipperApiResult<ResendOtpPayload>> {
  return requestShipperApi<ResendOtpPayload>('/api/v1/identity/auth/resend-otp', {
    method: 'POST',
    language,
    body: {
      portalCode: SHIPPER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      purpose: 'REGISTRATION',
    },
  });
}

export function verifyRegistrationOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<ShipperApiResult<VerifyOtpPayload>> {
  return requestShipperApi<VerifyOtpPayload>('/api/v1/identity/auth/verify-otp', {
    method: 'POST',
    language,
    body: {
      portalCode: SHIPPER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      code,
      purpose: 'REGISTRATION',
    },
  });
}

export function setRegistrationPasswordApi(
  setupToken: string,
  password: string,
  confirmPassword: string,
  language: string,
): Promise<ShipperApiResult<AuthSessionPayload>> {
  return requestShipperApi<AuthSessionPayload>('/api/v1/identity/auth/set-password', {
    method: 'POST',
    language,
    body: {
      setupToken,
      password,
      confirmPassword,
    },
  });
}

export function loginShipperApi(
  countryCode: string,
  phoneNumber: string,
  password: string,
  language: string,
): Promise<ShipperApiResult<AuthSessionPayload>> {
  return requestShipperApi<AuthSessionPayload>('/api/v1/identity/auth/login', {
    method: 'POST',
    language,
    body: {
      portalCode: SHIPPER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      password,
    },
  });
}

export function fetchCurrentShipperApi(
  accessToken: string,
  language: string,
): Promise<ShipperApiResult<ServerAuthenticatedShipperDto>> {
  return requestShipperApi<ServerAuthenticatedShipperDto>('/api/v1/identity/auth/me', {
    method: 'GET',
    language,
    token: accessToken,
  });
}

export function logoutShipperApi(
  language: string,
  accessToken?: string | null,
): Promise<ShipperApiResult<boolean>> {
  return requestShipperApi<boolean>('/api/v1/identity/auth/logout', {
    method: 'POST',
    language,
    token: accessToken,
    skipAuthRetry: true,
    keepalive: true,
  });
}

export function startForgotPasswordApi(
  countryCode: string,
  phoneNumber: string,
  language: string,
): Promise<ShipperApiResult<ResendOtpPayload>> {
  return requestShipperApi<ResendOtpPayload>(
    '/api/v1/identity/auth/forgot-password/start',
    {
      method: 'POST',
      language,
      body: {
        portalCode: SHIPPER_PORTAL_CODE,
        countryCode,
        phoneNumber,
      },
    },
  );
}

export function resendForgotPasswordOtpApi(
  countryCode: string,
  phoneNumber: string,
  language: string,
): Promise<ShipperApiResult<ResendOtpPayload>> {
  return requestShipperApi<ResendOtpPayload>(
    '/api/v1/identity/auth/resend-otp',
    {
      method: 'POST',
      language,
      body: {
        portalCode: SHIPPER_PORTAL_CODE,
        countryCode,
        phoneNumber,
        purpose: 'PASSWORD_RESET',
      },
    },
  );
}

export function verifyForgotPasswordOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<ShipperApiResult<ForgotPasswordVerifyOtpPayload>> {
  return requestShipperApi<ForgotPasswordVerifyOtpPayload>(
    '/api/v1/identity/auth/forgot-password/verify-otp',
    {
      method: 'POST',
      language,
      body: {
        portalCode: SHIPPER_PORTAL_CODE,
        countryCode,
        phoneNumber,
        code,
      },
    },
  );
}

export interface UserTrustedDeviceDto {
  deviceRecordId: string;
  deviceName: string;
  deviceModel: string | null;
  osName: string | null;
  clientPlatform: string;
  isPrimary: boolean;
  isCurrentDevice: boolean;
  hasActiveSession: boolean;
  firstTrustedAt: string;
  lastLoginAt: string;
  trustExpiresAt: string | null;
}

export function resetForgotPasswordApi(
  setupToken: string,
  password: string,
  confirmPassword: string,
  language: string,
): Promise<ShipperApiResult<boolean>> {
  return requestShipperApi<boolean>(
    '/api/v1/identity/auth/forgot-password/reset',
    {
      method: 'POST',
      language,
      body: {
        setupToken,
        password,
        confirmPassword,
      },
    },
  );
}

export function verifyDeviceOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<ShipperApiResult<AuthSessionPayload>> {
  return requestShipperApi<AuthSessionPayload>(
    '/api/v1/identity/auth/verify-device-otp',
    {
      method: 'POST',
      language,
      body: {
        portalCode: SHIPPER_PORTAL_CODE,
        countryCode,
        phoneNumber,
        code,
      },
    },
  );
}

export function resendDeviceOtpApi(
  countryCode: string,
  phoneNumber: string,
  language: string,
): Promise<ShipperApiResult<ResendOtpPayload>> {
  return requestShipperApi<ResendOtpPayload>(
    '/api/v1/identity/auth/resend-otp',
    {
      method: 'POST',
      language,
      body: {
        portalCode: SHIPPER_PORTAL_CODE,
        countryCode,
        phoneNumber,
        purpose: 'DEVICE_VERIFICATION',
      },
    },
  );
}

export function listMyDevicesApi(
  language: string,
): Promise<ShipperApiResult<UserTrustedDeviceDto[]>> {
  return requestShipperApi<UserTrustedDeviceDto[]>(
    '/api/v1/identity/devices',
    {
      method: 'GET',
      language,
    },
  );
}

export function promotePrimaryDeviceApi(
  deviceRecordId: string,
  currentPassword: string,
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>(
    `/api/v1/identity/devices/${encodeURIComponent(deviceRecordId)}/promote-primary`,
    {
      method: 'POST',
      language,
      body: {
        currentPassword,
      },
    },
  );
}

export function removeTrustedDeviceApi(
  deviceRecordId: string,
  currentPassword: string,
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>(
    `/api/v1/identity/devices/${encodeURIComponent(deviceRecordId)}`,
    {
      method: 'DELETE',
      language,
      body: {
        currentPassword,
      },
    },
  );
}

export function logoutOtherDevicesApi(
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>('/api/v1/identity/devices/logout-others', {
    method: 'POST',
    language,
  });
}

export function changePasswordApi(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string,
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>('/api/v1/identity/auth/change-password', {
    method: 'POST',
    language,
    body: {
      currentPassword,
      newPassword,
      confirmNewPassword,
    },
  });
}

export function requestAccountDeletionApi(
  currentPassword: string,
  reason: string | null,
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>('/api/v1/identity/account/deletion/request', {
    method: 'POST',
    language,
    body: {
      currentPassword,
      reason,
    },
  });
}

export function cancelAccountDeletionApi(
  language: string,
): Promise<ShipperApiResult<null>> {
  return requestShipperApi<null>('/api/v1/identity/account/deletion/cancel', {
    method: 'POST',
    language,
  });
}
