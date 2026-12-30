import {
  type AdminApiResult,
  fetchAdminBlobApi,
  requestAdminApi,
  sendAdminKeepalivePost,
} from './httpClient.ts';

export interface AdminVerificationDocumentDto {
  id: string;
  documentType: string;
  sectionType?: string | null;
  mimeType: string;
  fileSizeBytes: number;
  updatedAt: string;
}

export interface AdminVerificationSectionDto {
  sectionType:
    | 'PERSONAL_ID'
    | 'DRIVER_LICENSE'
    | 'COMMERCIAL_GUARANTEE'
    | 'COMPANY_DOCS'
    | 'TRANSPORT_LICENSE';
  status: 'NOT_SUBMITTED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  rejectType?: 'RETRY' | 'FINAL' | null;
  rejectionCode?: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  canEdit: boolean;
}

export interface AdminVerificationRequestDto {
  requestId: string;
  userId: string;
  portalAccountId: string;
  requestType: 'DOSSIER' | 'PERSONAL_ID' | 'DRIVER' | 'COMPANY';
  subRoleLabel: string;
  submissionGroupId: string | null;
  attemptNumber: number;
  status:
    | 'SUBMITTED'
    | 'APPROVED'
    | 'REJECTED'
    | 'PARTIALLY_REJECTED'
    | 'CANCELLED';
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
  submittedDraft: Record<string, string>;
  documents: AdminVerificationDocumentDto[];
  sections?: AdminVerificationSectionDto[] | null;
}

export interface AdminVerificationPaginationDto {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface PagedAdminVerificationRequestsDto {
  items: AdminVerificationRequestDto[];
  pagination: AdminVerificationPaginationDto;
}

export interface AdminRejectionReasonDto {
  code: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  defaultRejectType: 'RETRY' | 'FINAL';
  applicableSections: string[];
  isActive: boolean;
  sortOrder: number;
  rowVersion?: string | null;
}

export interface UpsertRejectionReasonPayload {
  code: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  defaultRejectType: 'RETRY' | 'FINAL';
  applicableSections: string[];
  isActive: boolean;
  sortOrder: number;
  expectedRowVersion?: string | null;
}

export interface AdminVerificationAuditEventDto {
  id: string;
  requestId: string;
  sectionCode: string | null;
  eventType: string;
  actorType: string;
  actorId: string | null;
  payload: string;
  createdAt: string;
}

export interface AdminQueueNoticeDto {
  requestId: string;
  requestType: 'PERSONAL_ID' | 'DRIVER' | 'COMPANY' | 'DOSSIER';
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

export type DossierPathwayKind =
  | 'INITIAL_VERIFICATION'
  | 'ACCOUNT_UPGRADE'
  | 'DOCUMENT_UPDATE';

export interface FetchAdminVerificationRequestsParams {
  scope?: 'MINE' | 'AVAILABLE' | 'TEAM' | 'REJECTED' | 'HISTORY';
  status?: string;
  requestType?: string;
  pathway?: DossierPathwayKind;
  page?: number;
  pageSize?: number;
}

export function fetchAdminVerificationRequestsApi(
  token: string,
  language: string,
  params?: FetchAdminVerificationRequestsParams,
  signal?: AbortSignal,
): Promise<AdminApiResult<PagedAdminVerificationRequestsDto>> {
  const query = new URLSearchParams();
  if (params?.scope) query.set('scope', params.scope);
  if (params?.status) query.set('status', params.status);
  if (params?.requestType) query.set('requestType', params.requestType);
  if (params?.pathway) query.set('pathway', params.pathway);
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  const qs = query.toString();
  return requestAdminApi<PagedAdminVerificationRequestsDto>(
    `/api/v1/verification/admin/requests${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      language,
      token,
      signal,
    },
  );
}

export function fetchAdminVerificationRequestDetailApi(
  token: string,
  requestId: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminVerificationRequestDto>> {
  return requestAdminApi<AdminVerificationRequestDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}`,
    {
      method: 'GET',
      language,
      token,
      signal,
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

export function returnAdminVerificationRequestApi(
  token: string,
  requestId: string,
  payload: {
    assignmentVersion?: number | null;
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
      body: {
        assignmentVersion: payload.assignmentVersion ?? null,
        voluntaryClose: Boolean(payload.voluntaryClose),
      },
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

export interface AdminSectionDecisionPayload {
  sectionType: string;
  decision: 'APPROVE' | 'REJECT';
  rejectionReason?: string | null;
  rejectionCode?: string | null;
  rejectType?: 'RETRY' | 'FINAL' | null;
}

export function decideAdminVerificationDossierApi(
  token: string,
  requestId: string,
  sectionDecisions: AdminSectionDecisionPayload[],
  assignmentVersion: number | null | undefined,
  language: string,
): Promise<AdminApiResult<unknown>> {
  return requestAdminApi<unknown>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/decide`,
    {
      method: 'POST',
      language,
      token,
      body: {
        sectionDecisions,
        assignmentVersion: assignmentVersion ?? null,
      },
    },
  );
}

export function fetchAdminRejectionReasonsApi(
  token: string,
  activeOnly: boolean,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminRejectionReasonDto[]>> {
  return requestAdminApi<AdminRejectionReasonDto[]>(
    `/api/v1/verification/admin/rejection-reasons?activeOnly=${activeOnly ? 'true' : 'false'}`,
    {
      method: 'GET',
      language,
      token,
      signal,
    },
  );
}

export function upsertAdminRejectionReasonApi(
  token: string,
  payload: UpsertRejectionReasonPayload,
  language: string,
): Promise<AdminApiResult<AdminRejectionReasonDto>> {
  return requestAdminApi<AdminRejectionReasonDto>(
    '/api/v1/verification/admin/rejection-reasons',
    {
      method: 'PUT',
      language,
      token,
      body: payload,
    },
  );
}

export interface PagedAdminVerificationAuditEventsDto {
  items: AdminVerificationAuditEventDto[];
  pagination: AdminVerificationPaginationDto;
}

export function fetchAdminVerificationAuditEventsApi(
  token: string,
  requestId: string,
  language: string,
  params?: { page?: number; pageSize?: number },
): Promise<AdminApiResult<PagedAdminVerificationAuditEventsDto>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  const qs = query.toString();
  return requestAdminApi<PagedAdminVerificationAuditEventsDto>(
    `/api/v1/verification/admin/requests/${encodeURIComponent(requestId)}/audit-events${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      language,
      token,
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

export interface AdminAuditLogKpisDto {
  total: number;
  approvals: number;
  alerts: number;
  governance: number;
}

export interface AdminAuditLogActionOptionDto {
  actionCode: string;
  targetSchema: string;
}

export interface PagedAdminAuditLogsDto {
  items: AdminAuditLogDto[];
  pagination: AdminVerificationPaginationDto;
  availableActionCodes?: string[];
  availableActions?: AdminAuditLogActionOptionDto[];
  kpis?: AdminAuditLogKpisDto;
}

export interface AdminAuditLogsQueryParams {
  actionCode?: string;
  targetSchema?: string;
  category?: string;
  search?: string;
  actorStaffId?: string;
  targetId?: string;
  fromUtc?: string;
  toUtc?: string;
  page?: number;
  pageSize?: number;
}

export function fetchAdminAuditLogsApi(
  token: string,
  language: string,
  query?: AdminAuditLogsQueryParams,
  signal?: AbortSignal,
): Promise<AdminApiResult<PagedAdminAuditLogsDto>> {
  const params = new URLSearchParams();
  if (query?.actionCode && query.actionCode !== 'ALL') {
    params.set('actionCode', query.actionCode);
  }
  if (query?.targetSchema && query.targetSchema !== 'ALL') {
    params.set('targetSchema', query.targetSchema);
  }
  if (query?.category && query.category !== 'ALL') {
    params.set('category', query.category);
  }
  if (query?.search?.trim()) {
    params.set('search', query.search.trim());
  }
  if (query?.actorStaffId?.trim()) {
    params.set('actorStaffId', query.actorStaffId.trim());
  }
  if (query?.targetId?.trim()) {
    params.set('targetId', query.targetId.trim());
  }
  if (query?.fromUtc) {
    params.set('fromUtc', query.fromUtc);
  }
  if (query?.toUtc) {
    params.set('toUtc', query.toUtc);
  }
  if (query?.page) {
    params.set('page', String(query.page));
  }
  if (query?.pageSize) {
    params.set('pageSize', String(query.pageSize));
  }
  const qs = params.toString();
  return requestAdminApi<PagedAdminAuditLogsDto>(
    `/api/v1/staff/audit-logs${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      language,
      token,
      signal,
    },
  );
}

export async function fetchAdminVerificationAttachmentStreamUrlApi(
  token: string,
  attachmentId: string,
  language: string,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/verification/documents/${encodeURIComponent(attachmentId)}/stream`,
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

export async function fetchAdminVerificationDocumentBlobUrlApi(
  token: string,
  requestId: string,
  documentType: string,
  language: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/verification/requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(documentType)}/content`,
    {
      language,
      token,
      signal,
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
  signal?: AbortSignal,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/profiles/admin/documents/${encodeURIComponent(documentId)}/content`,
    {
      language,
      token,
      signal,
    },
  );
  if (!blob) {
    return null;
  }
  return URL.createObjectURL(blob);
}
