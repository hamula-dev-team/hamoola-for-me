import { requestPartnerApi, type PartnerApiResult } from './httpClient.ts';

export interface NationalityCatalogDto {
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

export interface PersonalIdDraftDto {
  firstName: string | null;
  secondName: string | null;
  thirdName: string | null;
  lastName: string | null;
  idDocumentType: string | null;
  nationalityCode: string | null;
  idNumber: string | null;
  idIssuingAuthority: string | null;
  idIssueDate: string | null;
  idExpiryDate: string | null;
  placeOfBirth: string | null;
  dateOfBirth: string | null;
}

export interface CompanyDraftDto {
  companyRole: string | null;
  enterpriseName: string | null;
  commercialRegistrationNumber: string | null;
  crExpiryDate: string | null;
  transportLicenseNumber: string | null;
  transportLicenseExpiryDate: string | null;
}

export interface MyPartnerVerificationDto {
  requestId: string | null;
  personalIdRequestId: string | null;
  submissionGroupId: string | null;
  status: 'NOT_SUBMITTED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  attemptNumber: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  isLockedForReview: boolean;
  canEdit: boolean;
  isAlreadyVerified: boolean;
  personalIdDraft: PersonalIdDraftDto | null;
  companyDraft: CompanyDraftDto | null;
}

export function fetchActiveNationalitiesApi(
  language: string,
): Promise<PartnerApiResult<NationalityCatalogDto[]>> {
  return requestPartnerApi<NationalityCatalogDto[]>('/api/v1/identity/nationalities', {
    method: 'GET',
    language,
  });
}

export function fetchMyPartnerVerificationApi(
  token: string,
  language: string,
): Promise<PartnerApiResult<MyPartnerVerificationDto>> {
  return requestPartnerApi<MyPartnerVerificationDto>('/api/v1/verification/partner/me', {
    method: 'GET',
    language,
    token,
  });
}

export function submitPartnerVerificationApi(
  token: string,
  formData: FormData,
  language: string,
): Promise<PartnerApiResult<MyPartnerVerificationDto>> {
  return requestPartnerApi<MyPartnerVerificationDto>('/api/v1/verification/partner/submit', {
    method: 'POST',
    language,
    token,
    body: formData,
  });
}
