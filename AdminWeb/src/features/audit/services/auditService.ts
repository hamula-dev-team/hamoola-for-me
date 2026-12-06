import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';

export interface AdminAuditLogDto {
  id: string;
  performedByUserId: string;
  performedByRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: string | null;
  metadataJson?: string | null;
  ipAddress: string;
  severity: 'Info' | 'Warning' | 'SecurityAlert' | 'Critical' | number;
  timestampUtc: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface AdminAuditSummaryDto {
  totalCount: number;
  bySeverity: Record<string, number>;
  byAction: Record<string, number>;
}

export const auditService = {
  async getLogs(params: {
    action?: string;
    targetType?: string;
    severity?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<AdminAuditLogDto>> {
    const query = new URLSearchParams();
    if (params.action) query.set('action', params.action);
    if (params.targetType) query.set('targetType', params.targetType);
    if (params.severity) query.set('severity', params.severity);
    query.set('page', String(params.page || 1));
    query.set('pageSize', String(params.pageSize || 20));

    const url = `${API_ENDPOINTS.ADMINISTRATION.AUDIT_LOGS}?${query.toString()}`;
    const res = await apiClient.get<ApiResponse<PagedResult<AdminAuditLogDto>>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع سجلات الرقابة الإدارية.');
    }
    return res.data;
  },

  async getSummary(): Promise<AdminAuditSummaryDto> {
    const res = await apiClient.get<ApiResponse<AdminAuditSummaryDto>>(
      API_ENDPOINTS.ADMINISTRATION.AUDIT_SUMMARY
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع ملخص الرقابة.');
    }
    return res.data;
  },
};
