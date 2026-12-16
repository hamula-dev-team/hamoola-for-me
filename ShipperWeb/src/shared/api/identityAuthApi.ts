import { requestShipperApi, type ShipperApiResult } from './httpClient.ts';

export const SHIPPER_PORTAL_CODE = 'SHIPPER_WEB' as const;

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
}

export interface ServerAuthenticatedShipperDto {
  userId: string;
  portalAccountId: string;
  portalCode: string;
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
