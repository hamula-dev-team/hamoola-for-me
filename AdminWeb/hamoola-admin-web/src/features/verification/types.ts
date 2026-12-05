/**
 * Verification & KYC Domain Types
 * Mapped to Hamoola Administration & BuildingBlocks Backend Contracts
 */

export type AccountType =
  | 'Customer'
  | 'IndividualMerchant'
  | 'CompanyMerchant'
  | 'Driver'
  | 'TransportOffice'
  | 'TransportCompany';

export type DraftSubjectType =
  | 'PersonalIdentity'
  | 'DriverLicense'
  | 'VehicleIntegrated'
  | 'VehicleTractor'
  | 'VehicleTrailer'
  | 'IndividualMerchantCommercial'
  | 'CompanyMerchantCommercial'
  | 'TransportOfficeFoundation'
  | 'TransportOfficeCargoOfficeLicense'
  | 'TransportOfficeCargoAgencyLicense'
  | 'TransportCompanyFoundation'
  | 'TransportCompanyLicense';

export type VerificationCaseStatus =
  | 'Open'
  | 'Claimed'
  | 'Completed'
  | 'RejectedWaitingAction'
  | 'Reopened';

export type VerificationClaimStatus =
  | 'Active'
  | 'Renewed'
  | 'Released'
  | 'Expired'
  | 'ForceReleased';

export type DocumentAuditStatus =
  | 'PendingReview'
  | 'Accepted'
  | 'Rejected'
  | 'RequiresResubmissionOrClarification';

export type RejectionTargetType =
  | 'Document'
  | 'Field'
  | 'GeneralClarification';

export type VerificationDecisionType =
  | 'IdentityApproved'
  | 'IdentityRejected';

export type VerificationProcessingStatus =
  | 'PendingPromotion'
  | 'Completed'
  | 'PromotionFailed'
  | 'PendingDraftReopen'
  | 'DraftReopenFailed'
  | 'RetryingUnderAdminOverride';

export type VerificationDocumentType =
  | 'PersonalPhoto'
  | 'IdentityFront'
  | 'IdentityBack'
  | 'IdentitySelfie'
  | 'CommercialRegistryFront'
  | 'CommercialRegistryBack'
  | 'CommercialRegistryPdf'
  | 'TaxCard'
  | 'RepresentativeAuthorization'
  | 'LicenseFrontImage'
  | 'LicenseBackImage'
  | 'VehicleFrontImage'
  | 'VehicleBackImage'
  | 'VehicleSideImage'
  | 'VehiclePlateImage'
  | 'RegistrationCardFront'
  | 'RegistrationCardBack'
  | 'OwnershipProofDocument'
  | 'TransportLicenseDocument'
  | 'PrimaryCertificate'
  | 'OperationalEndorsement'
  | 'SupplementaryDocument'
  | 'CorrectionProof'
  | 'Other';

export interface VerificationQueueItem {
  caseId: string;
  verificationRequestId: string;
  userId: string;
  userProfileId: string;
  snapshotId: string;
  accountType: AccountType;
  submissionNumber: number;
  fullName: string;
  phoneNumber: string;
  status: VerificationCaseStatus;
  activeClaimId?: string | null;
  activeReviewerName?: string | null;
  claimExpiresAtUtc?: string | null;
  isClaimActive: boolean;
  isResubmission: boolean;
  submittedAtUtc: string;
  createdAtUtc: string;
  draftSubjectType?: DraftSubjectType | null;
}

export interface VerificationQueueResponse {
  items: VerificationQueueItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface GetVerificationQueueParams {
  accountType?: AccountType;
  status?: VerificationCaseStatus;
  isResubmission?: boolean;
  searchTerm?: string;
  fromDateUtc?: string;
  toDateUtc?: string;
  page?: number;
  pageSize?: number;
  draftSubjectType?: DraftSubjectType;
}

export interface ClaimCaseResponse {
  claimId: string;
  caseId: string;
  reviewerId: string;
  reviewerName: string;
  claimedAtUtc: string;
  expiresAtUtc: string;
  ttlSecondsRemaining: number;
  status: VerificationClaimStatus;
}

export interface RenewClaimResponse {
  claimId: string;
  caseId: string;
  expiresAtUtc: string;
  ttlSecondsRemaining: number;
  extensionCount: number;
}

export interface ReleaseClaimRequest {
  reason?: string | null;
}

export interface ReleaseClaimResponse {
  claimId: string;
  caseId: string;
  releasedAtUtc: string;
  caseStatus: VerificationCaseStatus;
}

export interface VerificationSnapshotDocument {
  documentId: string;
  documentType: VerificationDocumentType | (string & {});
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  expiryDate?: string | null;
  capturedAtUtc: string;
}

export interface VerificationSnapshotContract {
  snapshotId: string;
  userProfileId: string;
  submissionNumber: number;
  accountType: AccountType | (string & {});
  snapshotDataPayload: string;
  snapshotSha256: string;
  capturedAtUtc: string;
  documents: VerificationSnapshotDocument[];
}

export interface DocumentAuditItem {
  documentId: string;
  documentType: VerificationDocumentType | (string & {});
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  expiryDate?: string | null;
  auditStatus: DocumentAuditStatus;
  reasonCode?: string | null;
  reviewerNotes?: string | null;
  auditedAtUtc?: string | null;
  auditedByReviewerId?: string | null;
}

export interface ReviewDocumentRequest {
  status: DocumentAuditStatus;
  reasonCode?: string | null;
  notes?: string | null;
}

export interface DocumentAuditRecord {
  id: string;
  caseId: string;
  documentId: string;
  reviewerId: string;
  status: DocumentAuditStatus;
  reasonCode?: string | null;
  reviewerNotes?: string | null;
  auditedAtUtc: string;
}

export interface VerificationCaseDetail {
  caseId: string;
  verificationRequestId: string;
  userId: string;
  userProfileId: string;
  snapshotId: string;
  accountType: AccountType;
  submissionNumber: number;
  fullName: string;
  phoneNumber: string;
  status: VerificationCaseStatus;
  activeClaimId?: string | null;
  activeReviewerName?: string | null;
  claimExpiresAtUtc?: string | null;
  isClaimActive: boolean;
  isResubmission: boolean;
  submittedAtUtc: string;
  createdAtUtc: string;
  lastReopenedAtUtc?: string | null;
  reopenCount: number;
  snapshot?: VerificationSnapshotContract | null;
  documentAudits: DocumentAuditItem[];
  draftSubjectType?: DraftSubjectType | null;
}

export interface ApproveVerificationCaseRequest {
  notes?: string | null;
}

export interface RejectionReasonInput {
  targetType: RejectionTargetType;
  targetIdentifier?: string | null;
  reasonCode: string;
  description: string;
  requiresReplacement: boolean;
}

export interface RejectVerificationCaseRequest {
  notes?: string | null;
  rejectionReasons: RejectionReasonInput[];
}

export interface VerificationDecisionResult {
  decisionId: string;
  caseId: string;
  decisionType: VerificationDecisionType;
  processingStatus: VerificationProcessingStatus;
  decidedAtUtc: string;
  reviewNotes?: string | null;
  rejectionReasons: RejectionReasonInput[];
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
}

export interface DriverVehicleData {
  vehicleType?: string;
  maximumCapacityKg?: number;
  maxPayload?: number;
  payloadUnit?: string;
  volumeM3?: number | null;
  volumeCapacityCubicMeters?: number | null;
  unit?: DriverTransportUnitData | null;
  trailer?: DriverTransportUnitData | null;
  category?: string;
  make?: string;
  manufacturer?: string;
  model?: string;
  manufactureYear?: number;
  year?: number;
  modelYear?: number;
  plateNumber?: string;
  chassisNumber?: string;
  color?: string;
  maximumCapacity?: number;
  capacityUnit?: string;
  bodyType?: string;
  trailerType?: string;
  registrationCardNumber?: string;
  registrationIssueDate?: string;
  registrationExpiryDate?: string;
  registrationIssuingAuthority?: string;
  ownershipProofType?: string;
  volume?: number;
  trailersCount?: number;
}

export interface TransportLicenseData {
  licenseNumber?: string;
  expiryDate?: string;
  registeredFleetCount?: number;
}

export interface ParsedSnapshotPayload {
  fullName?: string;
  accountType?: string;
  officeName?: string | null;
  companyName?: string | null;
  identityData?: IdentityProfileData | null;
  commercialRegistryData?: CommercialRegistryData | null;
  representativeData?: AuthorizedRepresentativeData | null;
  driverLicenseData?: DriverLicenseData | null;
  vehicleData?: DriverVehicleData | null;
  transportLicenseData?: TransportLicenseData | null;
  raw: Record<string, unknown>;
}
