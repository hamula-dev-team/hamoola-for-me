import { createContext, useContext } from 'react';
import type {
  CountryOption,
  LicenseCategory,
  TransportUnitType,
  VehicleBodyType,
} from '../validation/validators.ts';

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

export interface RegistrationDraftState {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: CountryOption['dialCode'];
  phoneNumber: string;
  termsAccepted: boolean;
  otpVerified: boolean;
}

export interface RepresentativeIdentityState {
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

export interface TransportCompanyState {
  status: DocumentLifecycleStatus;
  licenseStatus: DocumentLifecycleStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  transportLicenseNumber: string;
  transportLicenseExpiryDate: string;
  documents: UploadedDocMeta[];
}

export interface PartnerVehicleRecord {
  id: string;
  unitType: TransportUnitType;
  bodyType: VehicleBodyType;
  maxLoadTons: number;
  plateNumber: string;
  registrationExpiryDate: string;
  trailerPlateNumber?: string;
  trailerRegExpiryDate?: string;
  status: DocumentLifecycleStatus;
  operationalState: 'IN_TRIP' | 'READY';
  documents: UploadedDocMeta[];
}

export interface AffiliatedFleetDriver {
  id: string;
  fullName: string;
  phone: string;
  licenseCategory: LicenseCategory;
  affiliationStatus: 'ACTIVE' | 'PENDING';
}

export interface VehicleAssignmentRecord {
  id: string;
  vehicleId: string;
  driverId: string;
  assignedAt: string;
  notes: string;
}

export interface PartnerSessionUser {
  id: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  countryCode: CountryOption['dialCode'];
  phoneNumber: string;
  accountType: 'TRANSPORT_PARTNER';
  verificationStatus: AccountVerificationStatus;
  companyCode: string | null;
  rejectionReason: string | null;
  identity: RepresentativeIdentityState;
  company: TransportCompanyState;
  vehicles: PartnerVehicleRecord[];
  drivers: AffiliatedFleetDriver[];
  assignments: VehicleAssignmentRecord[];
}

export interface SubmitUnifiedVerificationInput {
  identity: Omit<
    RepresentativeIdentityState,
    'status' | 'rejectionReason' | 'verifiedAt'
  >;
  company: Omit<
    TransportCompanyState,
    'status' | 'licenseStatus' | 'rejectionReason' | 'verifiedAt'
  >;
}

export interface SubmitVehicleInput {
  unitType: TransportUnitType;
  bodyType: VehicleBodyType;
  maxLoadTons: number;
  plateNumber: string;
  registrationExpiryDate: string;
  trailerPlateNumber?: string;
  trailerRegExpiryDate?: string;
  documents: UploadedDocMeta[];
}

export interface PartnerSessionContextValue {
  user: PartnerSessionUser | null;
  isAuthenticated: boolean;
  registrationDraft: RegistrationDraftState;
  updateRegistrationDraft: (patch: Partial<RegistrationDraftState>) => void;
  clearRegistrationDraft: () => void;
  loginWithPhone: (
    countryCode: CountryOption['dialCode'],
    phoneNumber: string,
    password: string,
  ) => { ok: boolean; errorKey?: string };
  completeRegistration: (password: string) => void;
  resetPasswordByPhone: (
    countryCode: CountryOption['dialCode'],
    phoneNumber: string,
    newPassword: string,
  ) => { ok: boolean; errorKey?: string };
  submitUnifiedVerification: (input: SubmitUnifiedVerificationInput) => void;
  renewTransportLicense: (
    licenseNumber: string,
    expiryDate: string,
    document?: UploadedDocMeta | null,
  ) => void;
  submitVehicle: (input: SubmitVehicleInput) => void;
  inviteFleetDriver: (
    fullName: string,
    phone: string,
    licenseCategory: LicenseCategory,
  ) => void;
  assignVehicleToDriver: (
    vehicleId: string,
    driverId: string,
    assignedAt: string,
    notes: string,
  ) => void;
  signOut: () => void;
}

export const PartnerSessionContext =
  createContext<PartnerSessionContextValue | null>(null);

export function usePartnerSession(): PartnerSessionContextValue {
  const ctx = useContext(PartnerSessionContext);
  if (!ctx) {
    throw new Error(
      'usePartnerSession must be used inside PartnerSessionProvider',
    );
  }
  return ctx;
}
