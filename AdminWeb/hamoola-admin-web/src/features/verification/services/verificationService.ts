import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';
import type {
  ApproveVerificationCaseRequest,
  ClaimCaseResponse,
  DocumentAuditRecord,
  GetVerificationQueueParams,
  RejectVerificationCaseRequest,
  ReleaseClaimResponse,
  RenewClaimResponse,
  ReviewDocumentRequest,
  VerificationCaseDetail,
  VerificationDecisionResult,
  VerificationQueueResponse,
} from '../types';

function buildClaimHeaders(claimId: string): Record<string, string> {
  if (!claimId || !claimId.trim()) {
    throw new Error('معرّف الاستلام (X-Claim-Id) مطلوب لتنفيذ هذا الإجراء.');
  }
  return { 'X-Claim-Id': claimId.trim() };
}

const isMockMode = () => import.meta.env.VITE_API_MODE !== 'live';

const MOCK_QUEUE: VerificationQueueResponse = {
  items: [
    {
      caseId: 'case-mock-101',
      verificationRequestId: 'req-mock-101',
      userId: 'usr-shipper-002',
      userProfileId: 'prof-shipper-002',
      snapshotId: 'snap-101',
      accountType: 'CompanyMerchant',
      submissionNumber: 1,
      fullName: 'شركة المدار للتجارة — ترقية الملف التجاري',
      phoneNumber: '+966502223344',
      status: 'Open',
      isClaimActive: false,
      isResubmission: false,
      submittedAtUtc: '2026-12-04T15:00:00Z',
      createdAtUtc: '2026-12-04T15:00:00Z',
      draftSubjectType: 'CompanyMerchantCommercial',
    },
    {
      caseId: 'case-mock-102',
      verificationRequestId: 'req-mock-102',
      userId: 'usr-driver-001',
      userProfileId: 'prof-driver-001',
      snapshotId: 'snap-102',
      accountType: 'Driver',
      submissionNumber: 1,
      fullName: 'سعد القحطاني — رخصة قيادة مهنية',
      phoneNumber: '+966505556677',
      status: 'Open',
      isClaimActive: false,
      isResubmission: false,
      submittedAtUtc: '2026-12-04T18:30:00Z',
      createdAtUtc: '2026-12-04T18:30:00Z',
      draftSubjectType: 'DriverLicense',
    },
  ],
  page: 1,
  pageSize: 20,
  totalCount: 2,
};

export const verificationService = {
  async getReviewQueue(
    paramsOrPage?: GetVerificationQueueParams | number,
    legacyPageSize?: number
  ): Promise<VerificationQueueResponse> {
    if (isMockMode()) {
      return MOCK_QUEUE;
    }
    const params: GetVerificationQueueParams =
      typeof paramsOrPage === 'number'
        ? { page: paramsOrPage, pageSize: legacyPageSize }
        : paramsOrPage ?? {};

    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page ?? 1));
    searchParams.set('pageSize', String(params.pageSize ?? 20));
    if (params.accountType) {
      searchParams.set('accountType', params.accountType);
    }
    if (params.status) {
      searchParams.set('status', params.status);
    }
    if (typeof params.isResubmission === 'boolean') {
      searchParams.set('isResubmission', String(params.isResubmission));
    }
    if (params.searchTerm && params.searchTerm.trim()) {
      searchParams.set('searchTerm', params.searchTerm.trim());
    }
    if (params.fromDateUtc) {
      searchParams.set('fromDateUtc', params.fromDateUtc);
    }
    if (params.toDateUtc) {
      searchParams.set('toDateUtc', params.toDateUtc);
    }
    if (params.draftSubjectType) {
      searchParams.set('draftSubjectType', params.draftSubjectType);
    }

    const url = `${API_ENDPOINTS.VERIFICATION_QUEUE}?${searchParams.toString()}`;
    const res = await apiClient.get<ApiResponse<VerificationQueueResponse>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع طابور مراجعة التحقق.');
    }
    return res.data;
  },

  async claimCase(caseId: string): Promise<ClaimCaseResponse> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.CLAIM(caseId);
    const res = await apiClient.post<ApiResponse<ClaimCaseResponse>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر استلام حالة التحقق.');
    }
    return res.data;
  },

  async renewClaim(caseId: string, claimId: string): Promise<RenewClaimResponse> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.RENEW_CLAIM(caseId, claimId);
    const res = await apiClient.post<ApiResponse<RenewClaimResponse>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تمديد مهلة استلام الحالة.');
    }
    return res.data;
  },

  async releaseClaim(
    caseId: string,
    claimId: string,
    reason?: string
  ): Promise<ReleaseClaimResponse> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.RELEASE_CLAIM(caseId, claimId);
    const res = await apiClient.post<ApiResponse<ReleaseClaimResponse>>(url, {
      reason: reason?.trim() || null,
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تحرير استلام الحالة.');
    }
    return res.data;
  },

  async getCaseDetails(caseId: string, claimId: string): Promise<VerificationCaseDetail> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.DETAILS(caseId);
    const res = await apiClient.get<ApiResponse<VerificationCaseDetail>>(url, {
      headers: buildClaimHeaders(claimId),
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع تفاصيل حالة التحقق.');
    }
    return res.data;
  },

  getDocumentPreviewUrl(caseId: string, documentId: string): string {
    return API_ENDPOINTS.VERIFICATION_CASES.DOCUMENT_PREVIEW(caseId, documentId);
  },

  async fetchDocumentBlob(
    caseId: string,
    documentId: string,
    claimId: string
  ): Promise<{ blob: Blob; objectUrl: string; contentType: string }> {
    const url = this.getDocumentPreviewUrl(caseId, documentId);
    return apiClient.getDocumentBlob(url, buildClaimHeaders(claimId));
  },

  async reviewDocument(
    caseId: string,
    documentId: string,
    claimId: string,
    request: ReviewDocumentRequest
  ): Promise<DocumentAuditRecord> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.DOCUMENT_REVIEW(caseId, documentId);
    const res = await apiClient.put<ApiResponse<DocumentAuditRecord>>(url, request, {
      headers: buildClaimHeaders(claimId),
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر حفظ تقييم المستند.');
    }
    return res.data;
  },

  async approveCase(
    caseId: string,
    claimId: string,
    request: ApproveVerificationCaseRequest = {}
  ): Promise<VerificationDecisionResult> {
    const url = API_ENDPOINTS.VERIFICATION_CASES.APPROVE(caseId);
    const res = await apiClient.post<ApiResponse<VerificationDecisionResult>>(
      url,
      { notes: request.notes?.trim() || null },
      { headers: buildClaimHeaders(claimId) }
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل اعتماد حالة التحقق.');
    }
    return res.data;
  },

  async rejectCase(
    caseId: string,
    claimId: string,
    request: RejectVerificationCaseRequest
  ): Promise<VerificationDecisionResult> {
    if (!request.rejectionReasons || request.rejectionReasons.length === 0) {
      throw new Error('يجب تحديد سبب رفض واحد على الأقل.');
    }
    const url = API_ENDPOINTS.VERIFICATION_CASES.REJECT(caseId);
    const res = await apiClient.post<ApiResponse<VerificationDecisionResult>>(
      url,
      {
        notes: request.notes?.trim() || null,
        rejectionReasons: request.rejectionReasons,
      },
      { headers: buildClaimHeaders(claimId) }
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل رفض حالة التحقق.');
    }
    return res.data;
  },
};
