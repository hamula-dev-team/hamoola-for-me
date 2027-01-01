import { createContext, useContext } from 'react';
import type { AuthSessionPayload } from '../api/identityAuthApi.ts';
import type { VerificationSectionStatusDto } from '../api/verificationApi.ts';
import type { CountryOption } from '../validation/validators.ts';

export type DocumentLifecycleStatus =
  | 'NOT_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED';

export type DocumentExpiryStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
export type VerificationRejectType = 'RETRY' | 'FINAL';

export type AccountVerificationStatus =
  | 'UNVERIFIED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED';

export interface UploadedDocMeta {
  id?: string;
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
  downloadUrl?: string;
  file?: File;
  requestId?: string;
  isPreserved?: boolean;
}

export interface IdentityRecordState {
  status: DocumentLifecycleStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  isLockedForReview: boolean;
  canEdit: boolean;
  rejectType: VerificationRejectType | null;
  expiryStatus: DocumentExpiryStatus;
  canUpdate: boolean;
  sections: VerificationSectionStatusDto[];
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  documents: UploadedDocMeta[];
}

export interface CompanyRecordState {
  requestId: string | null;
  attemptNumber: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  status: DocumentLifecycleStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  isLockedForReview: boolean;
  canEdit: boolean;
  isPersonalIdVerified: boolean;
  rejectType: VerificationRejectType | null;
  expiryStatus: DocumentExpiryStatus;
  canUpdate: boolean;
  sections: VerificationSectionStatusDto[];
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  documents: UploadedDocMeta[];
}

export interface ShipperSessionUser {
  id: string;
  portalAccountId: string;
  portalCode: string;
  customerCode: string | null;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: CountryOption['dialCode'] | string;
  phoneNumber: string;
  globalStatus: string;
  accountType: 'SHIPPER_INDIVIDUAL' | 'SHIPPER_BUSINESS';
  verificationStatus: AccountVerificationStatus;
  rejectionReason: string | null;
  verificationRequestId: string | null;
  verificationAttemptNumber: number;
  verificationSubmittedAt: string | null;
  verificationReviewedAt: string | null;
  identity: IdentityRecordState;
  company: CompanyRecordState;
}

export interface SubmitIdentityInput {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  documents: UploadedDocMeta[];
}

export interface SubmitCompanyInput {
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  documents: UploadedDocMeta[];
}

export interface LoginActionResult {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  errorKey?: string;
  meta?: unknown;
}

export interface ShipperSessionContextValue {
  user: ShipperSessionUser | null;
  accessToken: string | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  reauthRequired: boolean;
  reauthRequiresDeviceOtp: boolean;
  hasPendingRealtimeUpdate: boolean;
  dismissRealtimeUpdateBanner: () => void;
  applyRealtimeUpdateNow: () => Promise<void>;
  loginWithPhone: (
    countryCode: CountryOption['dialCode'],
    phoneNumber: string,
    password: string,
  ) => Promise<LoginActionResult>;
  reauthenticateSession: (password: string) => Promise<LoginActionResult>;
  establishSessionFromAuth: (payload: AuthSessionPayload) => void;
  refreshSession: () => Promise<boolean>;
  submitIdentityVerification: (input: SubmitIdentityInput) => Promise<LoginActionResult>;
  submitCompanyUpgrade: (input: SubmitCompanyInput) => Promise<LoginActionResult>;
  signOut: () => void;
}

export const ShipperSessionContext =
  createContext<ShipperSessionContextValue | null>(null);

export function useShipperSession(): ShipperSessionContextValue {
  const ctx = useContext(ShipperSessionContext);
  if (!ctx) {
    throw new Error(
      'useShipperSession must be used inside ShipperSessionProvider',
    );
  }
  return ctx;
}
