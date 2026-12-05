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

const isMockMode = () => import.meta.env.VITE_API_MODE !== 'live';

const MOCK_LOGS: AdminAuditLogDto[] = [
  {
    id: 'aud-001',
    performedByUserId: 'adm-001',
    performedByRole: 'SuperAdmin',
    action: 'SettingUpdated',
    targetType: 'SystemSettings',
    targetId: 'Auth:SessionLifetimeDays',
    details: 'تحديث مدة صلاحية الجلسة إلى 15 يوماً',
    ipAddress: '127.0.0.1',
    severity: 'Info',
    timestampUtc: '2026-12-05T02:15:00Z',
  },
  {
    id: 'aud-002',
    performedByUserId: 'adm-003',
    performedByRole: 'VerificationReviewer',
    action: 'VerificationApproved',
    targetType: 'VerificationCase',
    targetId: 'case-101',
    details: 'اعتماد ملف شريك النقل (شركة روافد)',
    ipAddress: '127.0.0.1',
    severity: 'Info',
    timestampUtc: '2026-12-04T19:40:00Z',
  },
  {
    id: 'aud-003',
    performedByUserId: 'adm-002',
    performedByRole: 'Admin',
    action: 'LoadHoldApplied',
    targetType: 'Load',
    targetId: 'HML-2026-1094',
    details: 'تعليق تشغيلي لمطابقة تصريح الحمولة الثقيلة',
    ipAddress: '127.0.0.1',
    severity: 'Warning',
    timestampUtc: '2026-12-04T16:10:00Z',
  },
];

export const auditService = {
  async getLogs(params: {
    action?: string;
    targetType?: string;
    severity?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<AdminAuditLogDto>> {
    if (isMockMode()) {
      const filtered = MOCK_LOGS.filter((item) => {
        if (params.action && item.action !== params.action) return false;
        if (params.targetType && item.targetType !== params.targetType) return false;
        if (params.severity && String(item.severity) !== params.severity) return false;
        return true;
      });
      return {
        items: filtered,
        page: params.page || 1,
        pageSize: params.pageSize || 20,
        totalCount: filtered.length,
        totalPages: 1,
      };
    }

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
    if (isMockMode()) {
      return {
        totalCount: MOCK_LOGS.length,
        bySeverity: { Info: 2, Warning: 1 },
        byAction: { SettingUpdated: 1, VerificationApproved: 1, LoadHoldApplied: 1 },
      };
    }

    const res = await apiClient.get<ApiResponse<AdminAuditSummaryDto>>(
      API_ENDPOINTS.ADMINISTRATION.AUDIT_SUMMARY
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع ملخص الرقابة.');
    }
    return res.data;
  },
};
