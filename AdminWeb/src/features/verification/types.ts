/**
 * Verification & KYC Domain Types
 * Exactly mapped to Hamoola UserManagement Module Backend Contracts
 */

export type UserProfileType =
  | 'CommercialRequester'
  | 'IndividualRequester'
  | 'Driver'
  | 'TransportOffice';

export type VerificationStatus =
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'ClarificationRequested'
  | 'Approved'
  | 'Rejected';

export type ProfileDocumentType =
  | 'CommercialRegistry'
  | 'NationalId'
  | 'DriverLicense'
  | 'VehicleRegistration'
  | 'TransportOfficeLicense'
  | 'Other'
  | 'PersonalPhoto'
  | 'IdentityFront'
  | 'IdentityBack'
  | 'IdentitySelfie'
  | 'CommercialRegistryFront'
  | 'CommercialRegistryBack'
  | 'CommercialRegistryPdf'
  | 'TaxCard'
  | 'RepresentativeAuthorization'
  | 'DriverLicenseFront'
  | 'DriverLicenseBack'
  | 'VehicleFront'
  | 'VehicleBack'
  | 'VehicleSide'
  | 'VehiclePlate'
  | 'VehicleRegistrationFront'
  | 'VehicleRegistrationBack'
  | 'VehicleOwnership'
  | 'TractorFront'
  | 'TractorBack'
  | 'TractorSide'
  | 'TractorPlate'
  | 'TractorRegistrationFront'
  | 'TractorRegistrationBack'
  | 'TractorOwnership'
  | 'TrailerFront'
  | 'TrailerBack'
  | 'TrailerSide'
  | 'TrailerPlate'
  | 'TrailerRegistrationFront'
  | 'TrailerRegistrationBack'
  | 'TrailerOwnership'
  | 'TransportLicenseDocument';

export type TransportUnitType = 'Vehicle' | 'Tractor' | 'Trailer';
export type TransportUnitVerificationStatus =
  | 'UnderReview'
  | 'Approved'
  | 'Rejected'
  | 'ClarificationRequested';

export interface VerificationQueueItem {
  verificationId: string;
  userId: string;
  fullName: string;
  profileType: UserProfileType;
  status: VerificationStatus;
  submissionNumber: number;
  submittedAtUtc: string;
}

export interface VerificationQueueResponse {
  items: VerificationQueueItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface GetReviewQueueParams {
  page?: number;
  pageSize?: number;
  profileType?: UserProfileType;
  search?: string;
}

export interface ProfileDocumentView {
  id: string;
  type: ProfileDocumentType;
  contentType: string;
  length: number;
  uploadedAtUtc: string;
}

export interface IdentityProfileData {
  documentNumber?: string;
  nationalIdNumber?: string;
  birthDate?: string;
  dateOfBirth?: string;
  birthPlace?: string;
  city?: string;
  expiryDate?: string;
  idCardExpiry?: string;
  documentType?: string;
  nationality?: string;
  issuingAuthority?: string;
  issueDate?: string;
  fullName?: string;
}

export interface CommercialRegistryData {
  businessName?: string;
  companyName?: string;
  registrationNumber?: string;
  commercialRegistrationNumber?: string;
  taxNumber?: string;
  taxIdentificationNumber?: string;
  businessActivity?: string;
  businessType?: string;
  legalForm?: string;
  issuingOffice?: string;
  registrationDate?: string;
  renewalOrExpiryDate?: string;
  registeredAddress?: string;
  businessDescription?: string;
}

export interface AuthorizedRepresentativeData {
  fullName?: string;
  authorizedRepresentativeName?: string;
  representativeRole?: string;
  identityDocumentNumber?: string;
  nationalIdNumber?: string;
  identityDocumentType?: string;
}

export interface DriverLicenseData {
  licenseNumber?: string;
  licenseType?: string;
  licenseStatus?: string;
  category?: string;
  licenseCategory?: string;
  expiryDate?: string;
  expiryDateUtc?: string;
  issuingAuthority?: string;
  issueDate?: string;
}

export interface DriverVehicleData {
  vehicleType?: string;
  maximumCapacityKg?: number;
  volumeM3?: number | null;
  unit?: DriverTransportUnitData | null;
  trailer?: DriverTransportUnitData | null;
  category?: string;
  manufacturer?: string;
  model?: string;
  year?: number;
  modelYear?: number;
  plateNumber?: string;
  color?: string;
  maximumCapacity?: number;
  capacityUnit?: string;
  bodyType?: string;
  volume?: number;
  trailersCount?: number;
}

export interface DriverTransportUnitData {
  trailerType?: string;
  manufacturer?: string;
  model?: string;
  year?: number;
  plateNumber?: string;
  chassisNumber?: string;
  color?: string;
  bodyType?: string;
  registrationCardNumber?: string;
  registrationIssueDate?: string;
  registrationExpiryDate?: string;
  registrationIssuingAuthority?: string;
  frontDocumentId?: string | null;
  backDocumentId?: string | null;
  sideDocumentId?: string | null;
  plateDocumentId?: string | null;
  registrationFrontDocumentId?: string | null;
  registrationBackDocumentId?: string | null;
  ownershipDocumentId?: string | null;
  verificationStatus?: TransportUnitVerificationStatus | null;
}

export interface TransportUnitReviewView {
  unitType: TransportUnitType;
  status: TransportUnitVerificationStatus;
  publicNotes?: string | null;
  targetedFields: string[];
  targetedDocuments: ProfileDocumentType[];
}

export interface TransportUnitReviewDecisionRequest {
  internalReason?: string;
  publicNotes?: string;
  targetedFields?: string[];
  targetedDocuments?: ProfileDocumentType[];
}

export interface TransportLicenseData {
  licenseNumber?: string;
  expiryDate?: string;
  registeredFleetCount?: number;
}

export interface ProfileVerificationSnapshot {
  submissionNumber: number;
  profileType: UserProfileType;
  fullName: string;
  identityData?: IdentityProfileData | null;
  commercialRegistryData?: CommercialRegistryData | null;
  representativeData?: AuthorizedRepresentativeData | null;
  driverLicenseData?: DriverLicenseData | null;
  vehicleData?: DriverVehicleData | null;
  officeName?: string | null;
  transportLicenseData?: TransportLicenseData | null;
  documents: ProfileDocumentView[];
}

export interface VerificationHistoryItem {
  type: string;
  submissionNumber: number;
  actorUserId: string;
  occurredAtUtc: string;
  internalReason?: string | null;
  publicNotes?: string | null;
  unitType?: TransportUnitType | null;
  targetedFields?: string[];
  targetedDocuments?: ProfileDocumentType[];
}

export interface VerificationReviewDetails {
  verificationId: string;
  userId: string;
  status: VerificationStatus;
  currentSubmission: ProfileVerificationSnapshot | null;
  history: VerificationHistoryItem[];
  transportUnits?: TransportUnitReviewView[] | null;
}

export interface ReviewDecisionRequest {
  internalReason: string;
  publicNotes?: string;
}

export interface RequestClarificationRequest {
  publicNotes: string;
  internalReason?: string;
  targetedFields?: string[];
  targetedDocuments?: ProfileDocumentType[];
}

export interface ReopenVerificationRequest {
  internalReason: string;
}

export interface VerificationReviewActionResponse {
  verificationId: string;
  status: VerificationStatus;
  submissionNumber: number;
  updatedAtUtc: string;
}

export interface TransportUnitReviewActionResponse {
  verificationId: string;
  submissionNumber: number;
  unitType: TransportUnitType;
  status: TransportUnitVerificationStatus;
  updatedAtUtc: string;
  publicNotes?: string | null;
  targetedFields: string[];
  targetedDocuments: ProfileDocumentType[];
}
