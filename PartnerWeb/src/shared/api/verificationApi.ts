import { getApiBaseUrl } from '../config/portalConfig.ts';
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

export interface VerificationSectionDto {
  sectionType: 'PERSONAL_ID' | 'COMPANY' | 'FINAL' | string;
  status: 'NOT_SUBMITTED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;
  rejectionReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  canEdit: boolean;
  rejectType?: string | null;
  rejectionCode?: string | null;
}

export interface VerificationDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  fileSizeBytes: number;
  updatedAt: string;
  sectionType?: string | null;
  downloadUrl?: string | null;
  checksumSha256?: string | null;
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
  documents?: VerificationDocumentDto[];
  sections?: VerificationSectionDto[] | null;
  expiryStatus?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | string;
  nextDocumentExpiry?: string | null;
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

export async function fetchVerificationDocumentBlobApi(
  attachmentId: string,
  token: string,
): Promise<{ ok: boolean; blobUrl?: string; mimeType?: string }> {
  try {
    const response = await fetch(
      `${getApiBaseUrl()}/api/v1/verification/documents/${encodeURIComponent(attachmentId)}/stream`,
      {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      },
    );
    if (!response.ok) {
      return { ok: false };
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    return { ok: true, blobUrl, mimeType: blob.type };
  } catch {
    return { ok: false };
  }
}
