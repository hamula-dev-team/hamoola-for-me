export interface ApiResponse<T> {
  succeeded: boolean
  data: T | null
  message: string
  errors: string[]
}

export interface ApiError {
  code: string
  message: string
  errors?: string[]
}

export type VerificationStatus =
  | 'Draft'
  | 'Submitted'
  | 'Approved'
  | 'Rejected'
  | 'ClarificationRequested'

export type IdentityDocumentType = 'NationalId' | 'Passport'

export type ProfileDocumentType =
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
  | 'TransportLicenseDocument'

export interface ProfileDocumentView {
  id: string
  type: ProfileDocumentType
  contentType: string
  length: number
  uploadedAtUtc: string
}

export interface ProfileVerificationStatusView {
  verificationId: string | null
  status: VerificationStatus | null
  submissionNumber: number
  canEdit: boolean
  submittedAtUtc: string | null
  reviewedAtUtc: string | null
  publicNotes: string | null
}

export interface CurrentUserInfo {
  userId: string
  phoneNumber: string
  fullName: string | null
  accountType: string | null
  profileType: string | null
  roles: string[]
  canEdit: boolean
  profileCompleted: boolean
  verification: ProfileVerificationStatusView | null
}

export interface TokenPairResponse {
  accessToken: string
  refreshToken: string
  accessTokenExpiresAtUtc?: string
  expiresIn?: number
  deviceSecretToken?: string
  deviceId?: string
  isFirstDevice?: boolean
}

export interface DeviceChallengeRequiredResponse {
  requiresDeviceVerification: boolean
  challengeId: string
  message?: string
  resendAvailableAtUtc?: string
}

export interface IdentityProfileData {
  fullName?: string
  documentType?: IdentityDocumentType
  nationality?: string
  documentNumber?: string
  issuingAuthority?: string
  issueDate?: string
  expiryDate?: string
  birthPlace?: string
  birthDate?: string
  personalPhotoDocumentId?: string
  identityFrontDocumentId?: string
  identityBackDocumentId?: string
  selfieDocumentId?: string
}

export interface CommercialRegistryData {
  businessName?: string
  registrationNumber?: string
  legalForm?: string
  businessActivity?: string
  issuingOffice?: string
  registrationDate?: string
  renewalOrExpiryDate?: string
  registeredAddress?: string
  businessDescription?: string
  taxNumber?: string
  taxCardDocumentId?: string
  applicantIsRegisteredOwnerOrManager?: boolean
  registryFrontDocumentId?: string
  registryBackDocumentId?: string
  registryPdfDocumentId?: string
}

export interface TransportLicenseData {
  licenseNumber?: string
  expiryDate?: string
  transportLicenseDocumentId?: string
}

export interface TransportOfficeProfileView {
  officeName: string
  registryData: CommercialRegistryData | null
  transportLicenseData: TransportLicenseData | null
}

export interface UserProfileView {
  profileId: string
  userId: string
  fullName: string
  accountType: string
  profileType: string
  identityData: IdentityProfileData | null
  documents: ProfileDocumentView[]
  verification: ProfileVerificationStatusView
  createdAtUtc: string
  updatedAtUtc: string
  transportOffice?: TransportOfficeProfileView | null
}

export interface UpdateMyProfileRequest {
  fullName: string
  identityData?: IdentityProfileData | null
  commercialRegistryData?: CommercialRegistryData | null
  representativeData?: null
  driverLicenseData?: null
  vehicleData?: null
  officeName?: string | null
  transportLicenseData?: TransportLicenseData | null
}

export interface ProfileRequirement {
  code: string
  required: boolean
  conditional?: boolean
}

export interface ProfileRequirementsResponse {
  profileType: string
  verificationSupported: boolean
  fields: ProfileRequirement[]
  documents: ProfileRequirement[]
}

export interface SubmitVerificationResponse {
  verificationId: string
  status: VerificationStatus
  submissionNumber: number
  submittedAtUtc: string
}

export interface ProfileDocumentUploadResponse {
  document: ProfileDocumentView
}

// Registration Flow Types
export interface RegistrationPhoneValidationResponse {
  isValid: boolean
  isAvailable: boolean
  phoneNumberE164: string | null
}

export interface StartRegistrationRequest {
  idempotencyKey: string
  accountType: 'TransportOffice' | 'TransportCompany'
  requesterProfileType: null
  fullName: string
  phoneNumber: string
  termsAccepted: boolean
  termsVersion: string
}

export interface PasswordRecoveryStartResponse {
  recoveryRequestId: string
  expiresAtUtc: string
}

export interface PasswordRecoveryVerificationResponse {
  recoveryToken: string
  expiresAtUtc: string
}

export interface StartRegistrationResponse {
  registrationBindingId: string
  registrationAccessToken: string
  registrationAccessTokenExpiresAtUtc: string
  status: string
  maskedPhoneNumber: string
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
}

export interface RegistrationPhoneOperationResponse {
  registrationBindingId: string
  status: string
  maskedPhoneNumber: string | null
  otpExpiresAtUtc: string | null
  resendAvailableAtUtc: string | null
  failedAttempts: number
}

export interface CompleteRegistrationResponse {
  registrationBindingId: string
  status: string
  identityUserId: string | null
  retryCount: number
  nextRetryAtUtc: string | null
}
