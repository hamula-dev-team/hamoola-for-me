import { createContext, useContext } from 'react';
import type { CountryOption } from '../validation/validators.ts';

export type DocumentLifecycleStatus =
  | 'NOT_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED';

export type AccountVerificationStatus =
  | 'UNVERIFIED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED';

export interface UploadedDocMeta {
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
}

export interface IdentityRecordState {
  status: DocumentLifecycleStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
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
  status: DocumentLifecycleStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  documents: UploadedDocMeta[];
}

export interface ShipperSessionUser {
  id: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: CountryOption['dialCode'];
  phoneNumber: string;
  accountType: 'SHIPPER_INDIVIDUAL' | 'SHIPPER_BUSINESS';
  verificationStatus: AccountVerificationStatus;
  rejectionReason: string | null;
  identity: IdentityRecordState;
  company: CompanyRecordState;
}

export interface CompleteRegistrationInput {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: CountryOption['dialCode'];
  phoneNumber: string;
  password: string;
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

export interface ShipperSessionContextValue {
  user: ShipperSessionUser | null;
  isAuthenticated: boolean;
  loginWithPhone: (
    countryCode: CountryOption['dialCode'],
    phoneNumber: string,
    password: string,
  ) => { ok: boolean; errorKey?: string };
  completeRegistration: (input: CompleteRegistrationInput) => void;
  resetPasswordByPhone: (
    countryCode: CountryOption['dialCode'],
    phoneNumber: string,
    newPassword: string,
  ) => { ok: boolean; errorKey?: string };
  submitIdentityVerification: (input: SubmitIdentityInput) => void;
  submitCompanyUpgrade: (input: SubmitCompanyInput) => void;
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
