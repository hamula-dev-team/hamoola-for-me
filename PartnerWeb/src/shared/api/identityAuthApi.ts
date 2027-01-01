import { PARTNER_PORTAL_CODE } from '../config/portalConfig.ts';
import { requestPartnerApi, type PartnerApiResult } from './httpClient.ts';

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

export interface NationalityCatalogItem {
  code: string;
  nameAr: string;
  nameEn: string;
}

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

export interface PublicAuthPolicyPayload {
  otpLength: number;
  otpExpiresInSeconds: number;
  otpResendCooldownSeconds: number;
  passwordMinLength: number;
  maxFailedLoginAttempts: number;
}

export interface StartRegistrationRequest {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  nationalityCode: string;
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

export interface ForgotPasswordVerifyOtpPayload {
  portalCode: string;
  setupToken: string;
  setupTokenExpiresAt: string;
  passwordMinLength: number;
}

export interface ServerAuthenticatedPartnerDto {
  userId: string;
  portalAccountId: string;
  portalCode: string;
  customerCode?: string | null;
  accountType: string;
  role: string;
  globalStatus: string;
  verificationStatus: 'UNVERIFIED' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED';
  accountStatus: string;
  isPhoneVerified: boolean;
  preferredLanguage: string;
  countryCode: string;
  phoneNumber: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  fullName: string;
  lastLoginAt: string | null;
}

export interface AuthSessionPayload {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: ServerAuthenticatedPartnerDto;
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

export function fetchPublicAuthPolicyApi(
  language: string,
): Promise<PartnerApiResult<PublicAuthPolicyPayload>> {
  return requestPartnerApi<PublicAuthPolicyPayload>('/api/v1/identity/auth/policy', {
    method: 'GET',
    language,
    skipAuthRetry: true,
  });
}

export function fetchActivePartnerTermsApi(
  language: string,
): Promise<PartnerApiResult<ActiveTermsPayload>> {
  return requestPartnerApi<ActiveTermsPayload>('/api/v1/identity/terms/active?targetRole=PARTNER', {
    method: 'GET',
    language,
    skipAuthRetry: true,
  });
}

export function fetchNationalitiesCatalogApi(
  language: string,
): Promise<PartnerApiResult<NationalityCatalogItem[]>> {
  return requestPartnerApi<NationalityCatalogItem[]>('/api/v1/identity/nationalities', {
    method: 'GET',
    language,
    skipAuthRetry: true,
  });
}

export function fetchCountriesCatalogApi(
  language: string,
): Promise<PartnerApiResult<CountryCatalogItem[]>> {
  return requestPartnerApi<CountryCatalogItem[]>('/api/v1/identity/countries', {
    method: 'GET',
    language,
    skipAuthRetry: true,
  });
}

export function startPartnerRegistrationApi(
  payload: StartRegistrationRequest,
  language: string,
): Promise<PartnerApiResult<StartRegistrationPayload>> {
  return requestPartnerApi<StartRegistrationPayload>('/api/v1/identity/auth/register', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      ...payload,
    },
  });
}

export function resendPartnerOtpApi(
  countryCode: string,
  phoneNumber: string,
  purpose: 'REGISTRATION' | 'PASSWORD_RESET' | 'DEVICE_VERIFICATION',
  language: string,
): Promise<PartnerApiResult<ResendOtpPayload>> {
  return requestPartnerApi<ResendOtpPayload>('/api/v1/identity/auth/resend-otp', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      purpose,
    },
  });
}

export function verifyPartnerRegistrationOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<PartnerApiResult<VerifyOtpPayload>> {
  return requestPartnerApi<VerifyOtpPayload>('/api/v1/identity/auth/verify-otp', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      code,
      purpose: 'REGISTRATION',
    },
  });
}

export function setPartnerPasswordApi(
  setupToken: string,
  password: string,
  confirmPassword: string,
  language: string,
): Promise<PartnerApiResult<AuthSessionPayload>> {
  return requestPartnerApi<AuthSessionPayload>('/api/v1/identity/auth/set-password', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      setupToken,
      password,
      confirmPassword,
    },
  });
}

export function loginPartnerApi(
  countryCode: string,
  phoneNumber: string,
  password: string,
  language: string,
): Promise<PartnerApiResult<AuthSessionPayload>> {
  return requestPartnerApi<AuthSessionPayload>('/api/v1/identity/auth/login', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      password,
    },
  });
}

export function verifyDeviceOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<PartnerApiResult<AuthSessionPayload>> {
  return requestPartnerApi<AuthSessionPayload>('/api/v1/identity/auth/verify-device-otp', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      countryCode,
      phoneNumber,
      code,
    },
  });
}

let inFlightBootstrapRefresh: Promise<PartnerApiResult<AuthSessionPayload>> | null = null;
let recentBootstrapRefresh: {
  result: PartnerApiResult<AuthSessionPayload>;
  settledAt: number;
} | null = null;
const BOOTSTRAP_REFRESH_REUSE_MS = 2_000;

export function clearPartnerBootstrapRefreshCache(): void {
  inFlightBootstrapRefresh = null;
  recentBootstrapRefresh = null;
}

export function refreshPartnerTokenApi(
  language: string,
): Promise<PartnerApiResult<AuthSessionPayload>> {
  if (
    recentBootstrapRefresh &&
    recentBootstrapRefresh.result.ok &&
    Date.now() - recentBootstrapRefresh.settledAt < BOOTSTRAP_REFRESH_REUSE_MS
  ) {
    return Promise.resolve(recentBootstrapRefresh.result);
  }
  if (inFlightBootstrapRefresh) {
    return inFlightBootstrapRefresh;
  }

  const req = requestPartnerApi<AuthSessionPayload>('/api/v1/identity/auth/refresh', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {},
  }).then((res) => {
    recentBootstrapRefresh = res.ok ? { result: res, settledAt: Date.now() } : null;
    return res;
  }).finally(() => {
    if (inFlightBootstrapRefresh === req) {
      inFlightBootstrapRefresh = null;
    }
  });

  inFlightBootstrapRefresh = req;
  return req;
}

export function fetchCurrentPartnerApi(
  language: string,
): Promise<PartnerApiResult<ServerAuthenticatedPartnerDto>> {
  return requestPartnerApi<ServerAuthenticatedPartnerDto>('/api/v1/identity/auth/me', {
    method: 'GET',
    language,
  });
}

export function logoutPartnerApi(language: string): Promise<PartnerApiResult<unknown>> {
  clearPartnerBootstrapRefreshCache();
  return requestPartnerApi<unknown>('/api/v1/identity/auth/logout', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    keepalive: true,
    body: {},
  });
}

export function startForgotPasswordApi(
  countryCode: string,
  phoneNumber: string,
  language: string,
): Promise<PartnerApiResult<ResendOtpPayload>> {
  return requestPartnerApi<ResendOtpPayload>('/api/v1/identity/auth/forgot-password/start', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      portalCode: PARTNER_PORTAL_CODE,
      countryCode,
      phoneNumber,
    },
  });
}

export function verifyForgotPasswordOtpApi(
  countryCode: string,
  phoneNumber: string,
  code: string,
  language: string,
): Promise<PartnerApiResult<ForgotPasswordVerifyOtpPayload>> {
  return requestPartnerApi<ForgotPasswordVerifyOtpPayload>(
    '/api/v1/identity/auth/forgot-password/verify-otp',
    {
      method: 'POST',
      language,
      skipAuthRetry: true,
      body: {
        portalCode: PARTNER_PORTAL_CODE,
        countryCode,
        phoneNumber,
        code,
      },
    },
  );
}

export function resetForgotPasswordApi(
  setupToken: string,
  newPassword: string,
  confirmNewPassword: string,
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>('/api/v1/identity/auth/forgot-password/reset', {
    method: 'POST',
    language,
    skipAuthRetry: true,
    body: {
      setupToken,
      newPassword,
      confirmNewPassword,
    },
  });
}

export function changePasswordApi(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string,
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>('/api/v1/identity/auth/change-password', {
    method: 'POST',
    language,
    body: {
      currentPassword,
      newPassword,
      confirmNewPassword,
    },
  });
}

export function listTrustedDevicesApi(
  language: string,
): Promise<PartnerApiResult<UserTrustedDeviceDto[]>> {
  return requestPartnerApi<UserTrustedDeviceDto[]>('/api/v1/identity/devices', {
    method: 'GET',
    language,
  });
}

export function promotePrimaryDeviceApi(
  deviceRecordId: string,
  currentPassword: string,
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>(
    `/api/v1/identity/devices/${deviceRecordId}/promote-primary`,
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
  accessToken?: string | null,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>(`/api/v1/identity/devices/${deviceRecordId}`, {
    method: 'DELETE',
    language,
    token: accessToken,
    body: {
      currentPassword,
    },
  });
}

export function logoutOtherDevicesApi(
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>('/api/v1/identity/devices/logout-others', {
    method: 'POST',
    language,
    body: {},
  });
}

export function requestAccountDeletionApi(
  currentPassword: string,
  reason: string | null,
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>('/api/v1/identity/account/deletion/request', {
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
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>('/api/v1/identity/account/deletion/cancel', {
    method: 'POST',
    language,
    body: {},
  });
}
