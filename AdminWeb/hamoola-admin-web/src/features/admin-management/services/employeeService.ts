import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';
import type { AdminUser, CreateAdminEmployeeRequest } from '../types/employee';

export const employeeService = {
  /**
   * Retrieves the list of all administrative employees (SuperAdmin only)
   */
  async getEmployees(): Promise<AdminUser[]> {
    const res = await apiClient.get<ApiResponse<AdminUser[]>>(
      API_ENDPOINTS.ADMINISTRATION.EMPLOYEES
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في استرجاع قائمة موظفي الإدارة.');
    }
    return res.data;
  },

  /**
   * Creates a new administrative employee with specified role and initial password (SuperAdmin only)
   */
  async createEmployee(request: CreateAdminEmployeeRequest): Promise<AdminUser> {
    const res = await apiClient.post<ApiResponse<AdminUser>>(
      API_ENDPOINTS.ADMINISTRATION.EMPLOYEES,
      request
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'فشل في إنشاء حساب الموظف.');
    }
    return res.data;
  },
};
