import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';
import type { AdminUser } from '../types/employee';

const isMockMode = () => import.meta.env.VITE_API_MODE !== 'live';

const MOCK_EMPLOYEES: AdminUser[] = [
  {
    userId: 'adm-001',
    phoneNumber: '+966500000001',
    fullName: 'عبدالعزيز المنصور',
    role: 'SuperAdmin',
    roles: ['SuperAdmin'],
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-11-15T09:00:00Z',
  },
  {
    userId: 'adm-002',
    phoneNumber: '+966500000002',
    fullName: 'ماجد السالم',
    role: 'Admin',
    roles: ['Admin'],
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-11-20T10:30:00Z',
  },
  {
    userId: 'adm-003',
    phoneNumber: '+966500000003',
    fullName: 'سارة الحربي',
    role: 'VerificationReviewer',
    roles: ['VerificationReviewer'],
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-11-25T14:00:00Z',
  },
];

export const employeeService = {
  /**
   * Retrieves the read-only list of configured administrative accounts (SuperAdmin only).
   */
  async getEmployees(): Promise<AdminUser[]> {
    if (isMockMode()) {
      return MOCK_EMPLOYEES;
    }
    const res = await apiClient.get<ApiResponse<AdminUser[]>>(
      API_ENDPOINTS.ADMINISTRATION.EMPLOYEES
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع قائمة موظفي الإدارة.');
    }
    return res.data;
  },
};
