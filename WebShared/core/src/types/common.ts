export type ApiMode = 'mock' | 'live'

export type VerificationStatus =
  | 'Unverified'
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'ActionRequired'
  | 'Approved'
  | 'Rejected'
  | 'Reopened'
  | 'DraftedAfterApprovedChange'
  | 'ClarificationRequested'

export type CommercialProfileStatus =
  | 'None'
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'Approved'
  | 'Rejected'
  | 'Expired'

export type TransportPartnerType = 'Company' | 'Office'
export type BusinessShipperKind = 'Individual' | 'Establishment'

export type ExternalAccountType =
  | 'Shipper'
  | 'TransportPartner'
  | 'IndependentDriver'
  | 'FleetDriver'
  | 'Customer'
  | 'BusinessShipper'
  | 'IndividualMerchant'
  | 'CompanyMerchant'
  | 'Driver'
  | 'TransportOffice'
  | 'TransportCompany'

export type WebAccountType =
  | ExternalAccountType
  | 'Admin'
  | 'SuperAdmin'
  | 'VerificationReviewer'
  | 'FinanceAdmin'
  | 'Support'
  | 'SupportAgent'
  | 'OperationsMonitor'

export type WebClientChannel =
  | 'WebPlatform'
  | 'PartnerWeb'
  | 'AdminWeb'
  | 'Mobile'
  | 'ShipperWeb'
  | 'MainWeb'
  | 'WebPortal'
  | 'OfficeWeb'
  | 'CompanyWeb'

export interface ApiResponse<T> {
  succeeded: boolean
  data: T | null
  message: string
  errors: string[]
}

export interface StructuredValidationError {
  code: string
  message: string
  field?: string | null
}

export interface ApiErrorData {
  code?: string
  message?: string
  errors?: string[]
  validationErrors?: StructuredValidationError[]
  succeeded?: boolean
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

export interface CommercialProfileView {
  status: CommercialProfileStatus
  shipperKind: BusinessShipperKind | null
  establishmentName?: string | null
  commercialRegisterNumber?: string | null
  expiresAtUtc?: string | null
  rejectionReason?: string | null
}

export interface IdentityCurrentUserView {
  userId: string
  isEnabled: boolean
  phoneNumberConfirmed: boolean
  accountStatus: 'Active' | 'Suspended' | 'Disabled' | string
  isRestrictedAccess: boolean
}

export interface SuspendedAccountStatusView {
  userId: string
  accountStatus: string
  reason: string
  suspendedAtUtc: string | null
  supportChannel: string
  supportReference: string
}

export interface SuspensionAppealSubmissionView {
  appealReferenceId: string
  userId: string
  submittedAtUtc: string
  supportChannel: string
  status: string
}

export interface CurrentUserInfo {
  userId: string
  ownerAccountId?: string
  phoneNumber: string
  fullName: string | null
  accountType: string | null
  profileType: string | null
  partnerType?: TransportPartnerType | null
  shipperKind?: BusinessShipperKind | null
  commercialProfile?: CommercialProfileView | null
  roles: string[]
  canEdit: boolean
  profileCompleted: boolean
  verification: ProfileVerificationStatusView | null
  isIdentityApproved?: boolean
  businessLogoDocumentId?: string | null
  verificationDeferredAtUtc?: string | null
  accountStatus?: string
  isRestrictedAccess?: boolean
  suspension?: SuspendedAccountStatusView | null
  profileRaw?: Record<string, unknown> | null
}

export interface TokenPairResponse {
  accessToken: string
  refreshToken: string
  tokenType?: string
  accessTokenExpiresAtUtc?: string
  expiresAtUtc?: string
  expiresIn?: number
  deviceSecretToken?: string
  deviceId?: string
  isFirstDevice?: boolean
}

export interface SessionEvictionDetails {
  errorCode: string
  reason?: string
  message: string
  replacementDeviceName?: string
  replacedAtUtc?: string
}

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

export interface RegistrationAccountTypeOption {
  code: string
  displayName: string
}

export interface RegistrationPhoneValidationResponse {
  isValid: boolean
  isAvailable: boolean
  phoneNumberE164?: string | null
}

export interface StartRegistrationRequest {
  idempotencyKey: string
  accountType: ExternalAccountType | string
  fullName: string
  phoneNumber: string
  termsAccepted: boolean
  termsVersion: string
}

export interface StartRegistrationResponse {
  registrationBindingId: string
  registrationAccessToken: string
  registrationAccessTokenExpiresAtUtc: string
  status: string
  maskedPhoneNumber: string
  otpExpiresAtUtc?: string | null
  resendAvailableAtUtc?: string | null
}

export interface RegistrationPhoneOperationResponse {
  registrationBindingId: string
  status: string
  maskedPhoneNumber: string
  otpExpiresAtUtc?: string | null
  resendAvailableAtUtc?: string | null
  failedAttempts: number
}

export interface CompleteRegistrationResponse {
  registrationBindingId: string
  status: string
  identityUserId?: string | null
  retryCount: number
  nextRetryAtUtc?: string | null
}

export interface DraftRejectionInfoDto {
  rejectedAtUtc?: string | null
  rejectionReasonSummary?: string | null
  submissionNumber: number
}

export interface DraftDocumentViewDto {
  documentId: string
  documentType: string
  fileName?: string
  originalFileName?: string
  contentType?: string
  fileSizeBytes?: number
  documentStatus?: string
  rejectionReason?: string | null
  uploadedAtUtc?: string
}

export interface DraftReadinessDto {
  isReady: boolean
  draftStatus?: string
  editVersion: number
  missingFields: string[]
  missingDocuments: string[]
  rejectedDocumentsToReplace?: string[]
  validationErrors: string[]
}

export interface PersonalIdentityDraftData {
  firstName?: string | null
  fatherName?: string | null
  grandfatherName?: string | null
  familyName?: string | null
  identityType?: 'NationalIdCard' | 'Passport' | 'DriverLicense' | 'ResidencePermit' | string | null
  nationality?: string | null
  nationalId?: string | null
  issuingAuthority?: string | null
  issueDate?: string | null
  expiryDate?: string | null
  placeOfBirth?: string | null
  dateOfBirth?: string | null
}

export interface UserProfileDraftViewDto {
  draftId?: string
  userProfileId?: string
  draftStatus: string
  accountType?: string
  editVersion: number
  fullName?: string
  identityData?: PersonalIdentityDraftData | null
  commonIdentity?: PersonalIdentityDraftData | null
  rejectionInfo?: DraftRejectionInfoDto | null
  documents: DraftDocumentViewDto[]
  updatedAtUtc?: string
  lastActivityAtUtc?: string
}

export interface SubmitDraftResponse {
  snapshotId: string
  requestId: string
  submissionNumber: number
  status: string
  submittedAtUtc: string
  ingestionStatus?: string | null
  caseId?: string | null
}
