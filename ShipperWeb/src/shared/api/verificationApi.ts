import { getApiBaseUrl } from '../config/portalConfig.ts';
import { getActiveShipperToken } from '../session/sessionManager.ts';
import {
  requestShipperApi,
  requestShipperFormApi,
  type ShipperApiResult,
} from './httpClient.ts';

export interface NationalityCatalogDto {
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

export interface VerificationDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  fileSizeBytes: number;
  updatedAt: string;
  sectionType?: string | null;
  downloadUrl?: string | null;
}

export interface VerificationSectionStatusDto {
  sectionType: string;
  status: string;
  rejectionReason?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  canEdit?: boolean;
  rejectType?: string | null;
  rejectionCode?: string | null;
  expiryStatus?: string | null;
  expiryDate?: string | null;
  canUpdate?: boolean | null;
}

export interface PersonalIdDraftDto {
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
}

export interface MyPersonalIdVerificationDto {
  requestId: string | null;
  status: 'NOT_SUBMITTED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  attemptNumber: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  isLockedForReview: boolean;
  canEdit: boolean;
  draft: PersonalIdDraftDto | null;
  documents: VerificationDocumentDto[];
  sections?: VerificationSectionStatusDto[];
  expiryStatus?: string | null;
  nextDocumentExpiry?: string | null;
  canUpdate?: boolean | null;
}

export interface CompanyDraftDto {
  companyRole: string | null;
  enterpriseName: string | null;
  commercialRegistrationNumber: string | null;
  crExpiryDate: string | null;
  transportLicenseNumber: string | null;
  transportLicenseExpiryDate: string | null;
}

export interface MyCompanyVerificationDto {
  requestId: string | null;
  status: 'NOT_SUBMITTED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  attemptNumber: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  isLockedForReview: boolean;
  canEdit: boolean;
  isPersonalIdVerified: boolean;
  draft: CompanyDraftDto | null;
  documents: VerificationDocumentDto[];
  sections?: VerificationSectionStatusDto[];
  expiryStatus?: string | null;
  nextDocumentExpiry?: string | null;
  canUpdate?: boolean | null;
}

export interface ShipperProfileSummaryDto {
  shipperId: string;
  portalAccountId: string;
  personalIdentityId: string;
  shipperType: string;
  operationalStatus: string;
  statusReason: string | null;
  approvedAt: string | null;
  identityOperationalStatus: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  idDocumentType: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  commercialEntityId: string | null;
  enterpriseName: string | null;
  commercialRegistrationNumber: string | null;
  crExpiryDate: string | null;
}

export function fetchActiveNationalitiesApi(
  language: string,
): Promise<ShipperApiResult<NationalityCatalogDto[]>> {
  return requestShipperApi<NationalityCatalogDto[]>('/api/v1/identity/nationalities', {
    method: 'GET',
    language,
  });
}

export function fetchMyPersonalIdVerificationApi(
  token: string,
  language: string,
): Promise<ShipperApiResult<MyPersonalIdVerificationDto>> {
  return requestShipperApi<MyPersonalIdVerificationDto>(
    '/api/v1/verification/personal-id/me',
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function submitPersonalIdVerificationApi(
  token: string,
  formData: FormData,
  language: string,
): Promise<ShipperApiResult<MyPersonalIdVerificationDto>> {
  return requestShipperFormApi<MyPersonalIdVerificationDto>(
    '/api/v1/verification/personal-id/submit',
    {
      language,
      token,
      formData,
    },
  );
}

export function fetchMyCompanyVerificationApi(
  token: string,
  language: string,
): Promise<ShipperApiResult<MyCompanyVerificationDto>> {
  return requestShipperApi<MyCompanyVerificationDto>(
    '/api/v1/verification/company/me',
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function submitCompanyVerificationApi(
  token: string,
  formData: FormData,
  language: string,
): Promise<ShipperApiResult<MyCompanyVerificationDto>> {
  return requestShipperFormApi<MyCompanyVerificationDto>(
    '/api/v1/verification/company/submit',
    {
      language,
      token,
      formData,
    },
  );
}

export function fetchMyVerifiedShipperProfileApi(
  token: string,
  language: string,
): Promise<ShipperApiResult<ShipperProfileSummaryDto>> {
  return requestShipperApi<ShipperProfileSummaryDto>('/api/v1/profiles/shipper/me', {
    method: 'GET',
    language,
    token,
  });
}

export async function fetchVerificationDocumentBlobUrlApi(
  documentId: string,
  downloadUrl?: string | null,
  signal?: AbortSignal,
): Promise<string | null> {
  const token = getActiveShipperToken();
  if (!token || !documentId) return null;

  const rawPath =
    downloadUrl && downloadUrl.trim().length > 0
      ? downloadUrl.trim()
      : `/api/v1/verification/documents/${encodeURIComponent(documentId)}/stream`;
  const url = /^https?:\/\//i.test(rawPath)
    ? rawPath
    : `${getApiBaseUrl().replace(/\/+$/, '')}${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
      signal,
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
