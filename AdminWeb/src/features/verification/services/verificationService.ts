import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';
import type {
  GetReviewQueueParams,
  VerificationQueueResponse,
  VerificationReviewDetails,
  VerificationReviewActionResponse,
  TransportUnitType,
  TransportUnitReviewActionResponse,
  TransportUnitReviewDecisionRequest,
  ProfileDocumentType,
} from '../types';

export const verificationService = {
  async getReviewQueue(
    paramsOrPage?: GetReviewQueueParams | number,
    legacyPageSize?: number
  ): Promise<VerificationQueueResponse> {
    const params: GetReviewQueueParams =
      typeof paramsOrPage === 'number'
        ? { page: paramsOrPage, pageSize: legacyPageSize }
        : paramsOrPage ?? {};

    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page ?? 1));
    searchParams.set('pageSize', String(params.pageSize ?? 20));
    if (params.profileType) {
      searchParams.set('profileType', params.profileType);
    }
    if (params.search && params.search.trim()) {
      searchParams.set('search', params.search.trim());
    }

    const url = `${API_ENDPOINTS.VERIFICATIONS.REVIEW_QUEUE}?${searchParams.toString()}`;
    const res = await apiClient.get<ApiResponse<VerificationQueueResponse>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع طابور مراجعة التحقق.');
    }
    return res.data;
  },

  async getReviewDetails(verificationId: string): Promise<VerificationReviewDetails> {
    const url = API_ENDPOINTS.VERIFICATIONS.REVIEW_DETAILS(verificationId);
    const res = await apiClient.get<ApiResponse<VerificationReviewDetails>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع تفاصيل ملف التحقق.');
    }
    return res.data;
  },

  getDocumentContentUrl(documentId: string): string {
    return API_ENDPOINTS.VERIFICATIONS.DOCUMENT_CONTENT(documentId);
  },

  async fetchDocumentBlob(documentId: string): Promise<{ blob: Blob; objectUrl: string; contentType: string }> {
    const url = this.getDocumentContentUrl(documentId);
    return apiClient.getDocumentBlob(url);
  },

  async approve(verificationId: string): Promise<VerificationReviewActionResponse> {
    const url = API_ENDPOINTS.VERIFICATIONS.APPROVE(verificationId);
    const res = await apiClient.post<ApiResponse<VerificationReviewActionResponse>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل اعتماد طلب التحقق.');
    }
    return res.data;
  },

  async reject(
    verificationId: string,
    internalReason: string,
    publicNotes?: string
  ): Promise<VerificationReviewActionResponse> {
    const url = API_ENDPOINTS.VERIFICATIONS.REJECT(verificationId);
    const res = await apiClient.post<ApiResponse<VerificationReviewActionResponse>>(url, {
      internalReason,
      publicNotes: publicNotes?.trim() || undefined,
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل رفض طلب التحقق.');
    }
    return res.data;
  },

  async requestClarification(
    verificationId: string,
    publicNotes: string,
    internalReason?: string,
    targetedFields?: string[],
    targetedDocuments?: ProfileDocumentType[]
  ): Promise<VerificationReviewActionResponse> {
    const url = API_ENDPOINTS.VERIFICATIONS.REQUEST_CLARIFICATION(verificationId);
    const res = await apiClient.post<ApiResponse<VerificationReviewActionResponse>>(url, {
      publicNotes,
      internalReason: internalReason?.trim() || undefined,
      targetedFields,
      targetedDocuments,
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل إرسال طلب الاستيضاح.');
    }
    return res.data;
  },

  async reopen(
    verificationId: string,
    internalReason: string
  ): Promise<VerificationReviewActionResponse> {
    const url = API_ENDPOINTS.VERIFICATIONS.REOPEN(verificationId);
    const res = await apiClient.post<ApiResponse<VerificationReviewActionResponse>>(url, {
      internalReason,
    });
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل إعادة فتح الطلب.');
    }
    return res.data;
  },

  async approveTransportUnit(
    verificationId: string,
    unitType: TransportUnitType,
    decision: TransportUnitReviewDecisionRequest = {}
  ): Promise<TransportUnitReviewActionResponse> {
    return this.decideTransportUnit(verificationId, unitType, 'approve', decision);
  },

  async rejectTransportUnit(
    verificationId: string,
    unitType: TransportUnitType,
    decision: TransportUnitReviewDecisionRequest
  ): Promise<TransportUnitReviewActionResponse> {
    return this.decideTransportUnit(verificationId, unitType, 'reject', decision);
  },

  async requestTransportUnitClarification(
    verificationId: string,
    unitType: TransportUnitType,
    decision: TransportUnitReviewDecisionRequest
  ): Promise<TransportUnitReviewActionResponse> {
    return this.decideTransportUnit(verificationId, unitType, 'request-clarification', decision);
  },

  async decideTransportUnit(
    verificationId: string,
    unitType: TransportUnitType,
    action: 'approve' | 'reject' | 'request-clarification',
    decision: TransportUnitReviewDecisionRequest
  ): Promise<TransportUnitReviewActionResponse> {
    const url = API_ENDPOINTS.VERIFICATIONS.TRANSPORT_UNIT_DECISION(verificationId, unitType, action);
    const res = await apiClient.post<ApiResponse<TransportUnitReviewActionResponse>>(url, decision);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تحديث حالة وحدة النقل.');
    }
    return res.data;
  },
};
