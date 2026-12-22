import {
  type AdminApiResult,
  fetchAdminBlobApi,
  requestAdminApi,
  sendAdminKeepalivePost,
} from './httpClient.ts';

export interface AdminVerificationDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  fileSizeBytes: number;
  updatedAt: string;
}

export interface AdminVerificationRequestDto {
  requestId: string;
  userId: string;
  portalAccountId: string;
  requestType: 'PERSONAL_ID' | 'DRIVER' | 'COMPANY';
  subRoleLabel: string;
  submissionGroupId: string | null;
  attemptNumber: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  applicantName: string;
  applicantPhone: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedByStaffId: string | null;
  rejectionReason: string | null;
  isAssignedToCaller: boolean;
  isAssignedToOther: boolean;
  assignedStaffId: string | null;
  assignedStaffNameAr: string | null;
  assignedStaffNameEn: string | null;
  assignedStaffEmployeeCode: string | null;
  assignedAt: string | null;
  assignmentExpiresAt: string | null;
  assignmentVersion: number | null;
  hasSavedDraft: boolean;
  reviewDraftData: Record<string, string> | null;
  reviewDraftNotes: string | null;
  submittedDraft: Record<string, string>;
  documents: AdminVerificationDocumentDto[];
}

export interface AdminQueueNoticeDto {
  requestId: string;
  requestType: 'PERSONAL_ID' | 'DRIVER' | 'COMPANY';
  reasonCode: 'UNLOCKED_BY_ADMIN' | 'TAKEN_OVER_BY_ADMIN' | 'EXPIRED';
  createdAt: string;
  blockedUntil: string | null;
}

export interface AdminQueueVisualPolicyDto {
  indicatorsEnabled: boolean;
  availableEnabled: boolean;
  availableColor: string;
  inReviewEnabled: boolean;
  inReviewColor: string;
  rejectedEnabled: boolean;
  rejectedColor: string;
}

export interface AdminVerificationQueueSummaryDto {
  availableCount: number;
  myActiveCount: number;
  teamActiveCount: number | null;
  rejectedCount?: number;
  reviewTimeoutMinutes: number;
  maxActiveAssignmentsPerStaff: number;
  cooldownMinutes?: number;
  visualPolicy?: AdminQueueVisualPolicyDto | null;
  pendingNotices?: AdminQueueNoticeDto[];
}

export interface AdminApprovedDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  fileSizeBytes: number;
  approvedAt: string;
}

export interface AdminShipperListItemDto {
  shipperId: string;
  portalAccountId: string;
  userId: string;
  shipperType: string;
  operationalStatus: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
  statusReason: string | null;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  fullName: string;
  idDocumentType: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  customerCode?: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  enterpriseName: string | null;
  commercialRegistrationNumber: string | null;
  crExpiryDate: string | null;
  sourceRequestId: string;
  identitySourceRequestId: string;
  approvedByStaffId: string;
  approvedByStaffCode: string | null;
  approvedAt: string;
  approvedIdentityDocuments?: AdminApprovedDocumentDto[];
  approvedCompanyDocuments?: AdminApprovedDocumentDto[];
}

export interface AdminAuditLogDto {
  id: string;
  actorStaffId: string;
  actorEmployeeCode: string;
  actorFullNameAr: string;
  actorFullNameEn: string;
  permissionUsed: string | null;
  actionCode: string;
  targetSchema: string;
  targetTable: string;
  targetId: string | null;
  reason: string | null;
  metadataJson: string;
  createdAt: string;
}

export function fetchAdminVerificationQueueSummaryApi(
  token: string,
  language: string,
): Promise<AdminApiResult<AdminVerificationQueueSummaryDto>> {
  return requestAdminApi<AdminVerificationQueueSummaryDto>(
    '/api/v1/verification/admin/requests/summary',
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function fetchAdminVerificationRequestsApi(
  token: string,
  language: string,
  scope?: 'MINE' | 'AVAILABLE' | 'TEAM' | 'HISTORY',
): Promise<AdminApiResult<AdminVerificationRequestDto[]>> {
  const qs = scope ? `?scope=${encodeURIComponent(scope)}` : '';
  return requestAdminApi<AdminVerificationRequestDto[]>(
    `/api/v1/verification/admin/requests${qs}`,
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function pickAdminVerificationRequestApi(
  token: string,
  requestId: string,
  language: string,
): Promise<AdminApiResult<AdminVerificationRequestDto>> {
  return requestAdminApi<AdminVerificationRequestDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/pick`,
    {
      method: 'POST',
      language,
      token,
    },
  );
}

export function saveAdminVerificationDraftApi(
  token: string,
  requestId: string,
  assignmentVersion: number,
  draftData: Record<string, string> | null,
  notes: string | null,
  language: string,
): Promise<AdminApiResult<AdminVerificationRequestDto>> {
  return requestAdminApi<AdminVerificationRequestDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/draft`,
    {
      method: 'PUT',
      language,
      token,
      body: { assignmentVersion, draftData, notes },
    },
  );
}

export function returnAdminVerificationRequestApi(
  token: string,
  requestId: string,
  payload: {
    assignmentVersion?: number | null;
    draftData?: Record<string, string> | null;
    notes?: string | null;
    voluntaryClose?: boolean;
  },
  language: string,
): Promise<AdminApiResult<AdminVerificationRequestDto>> {
  return requestAdminApi<AdminVerificationRequestDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/return`,
    {
      method: 'POST',
      language,
      token,
      body: payload,
    },
  );
}

export function returnAdminVerificationRequestKeepaliveApi(
  token: string | null | undefined,
  requestId: string,
  payload: {
    assignmentVersion?: number | null;
    voluntaryClose?: boolean;
  },
  language: string,
): Promise<boolean> {
  return sendAdminKeepalivePost(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/return`,
    {
      language,
      token,
      body: payload,
    },
  );
}

export function acknowledgeAdminQueueNoticeApi(
  token: string,
  requestId: string,
  language: string,
): Promise<AdminApiResult<boolean>> {
  return requestAdminApi<boolean>(
    `/api/v1/verification/admin/requests/notices/${encodeURIComponent(requestId)}/acknowledge`,
    {
      method: 'POST',
      language,
      token,
    },
  );
}

export function takeoverAdminVerificationRequestApi(
  token: string,
  requestId: string,
  language: string,
): Promise<AdminApiResult<AdminVerificationRequestDto>> {
  return requestAdminApi<AdminVerificationRequestDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/takeover`,
    {
      method: 'POST',
      language,
      token,
    },
  );
}

export function closeAdminVerificationRequestApi(
  token: string,
  requestId: string,
  reason: string | null,
  assignmentVersion: number | null | undefined,
  language: string,
): Promise<AdminApiResult<unknown>> {
  return requestAdminApi<unknown>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/close`,
    {
      method: 'POST',
      language,
      token,
      body: { reason: reason?.trim() || null, assignmentVersion: assignmentVersion ?? null },
    },
  );
}

export function approveAdminVerificationRequestApi(
  token: string,
  requestId: string,
  verifiedData: Record<string, string>,
  language: string,
  assignmentVersion?: number | null,
): Promise<AdminApiResult<unknown>> {
  return requestAdminApi<unknown>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/approve`,
    {
      method: 'POST',
      language,
      token,
      body: { verifiedData, assignmentVersion: assignmentVersion ?? null },
    },
  );
}

export function rejectAdminVerificationRequestApi(
  token: string,
  requestId: string,
  reason: string,
  language: string,
  assignmentVersion?: number | null,
): Promise<AdminApiResult<unknown>> {
  return requestAdminApi<unknown>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/reject`,
    {
      method: 'POST',
      language,
      token,
      body: { reason, assignmentVersion: assignmentVersion ?? null },
    },
  );
}

export function fetchAdminShippersApi(
  token: string,
  language: string,
): Promise<AdminApiResult<AdminShipperListItemDto[]>> {
  return requestAdminApi<AdminShipperListItemDto[]>(
    '/api/v1/profiles/admin/shippers',
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export function fetchAdminAuditLogsApi(
  token: string,
  language: string,
): Promise<AdminApiResult<AdminAuditLogDto[]>> {
  return requestAdminApi<AdminAuditLogDto[]>(
    '/api/v1/staff/audit-logs?limit=200',
    {
      method: 'GET',
      language,
      token,
    },
  );
}

export async function fetchAdminVerificationDocumentBlobUrlApi(
  token: string,
  requestId: string,
  documentType: string,
  language: string,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/verification/requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(documentType)}/content`,
    {
      language,
      token,
    },
  );
  if (!blob) {
    return null;
  }
  return URL.createObjectURL(blob);
}

export async function fetchAdminApprovedDocumentBlobUrlApi(
  token: string,
  documentId: string,
  language: string,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/profiles/admin/documents/${encodeURIComponent(documentId)}/content`,
    {
      language,
      token,
    },
  );
  if (!blob) {
    return null;
  }
  return URL.createObjectURL(blob);
}
