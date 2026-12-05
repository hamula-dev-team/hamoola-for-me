import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/api/endpoints';

export interface PlatformUserDirectoryItem {
  userId: string;
  profileId: string | null;
  phoneNumber: string;
  fullName: string | null;
  accountType: string | null;
  verificationStatus: string | null;
  accountStatus: string;
  isEnabled: boolean;
  createdAtUtc: string;
  verificationDeferredAtUtc: string | null;
  businessLogoDocumentId: string | null;
}

export interface SystemSettingEntry {
  key: string;
  value: string;
  description: string | null;
  updatedAtUtc: string;
  updatedByAdminId: string | null;
}

const isMockMode = () => import.meta.env.VITE_API_MODE !== 'live';

let MOCK_USERS: PlatformUserDirectoryItem[] = [
  {
    userId: 'usr-shipper-002',
    profileId: 'prof-shipper-002',
    phoneNumber: '+966502223344',
    fullName: 'شركة المدار للتجارة والتوريد',
    accountType: 'Shipper',
    verificationStatus: 'Approved',
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-12-01T10:00:00Z',
    verificationDeferredAtUtc: null,
    businessLogoDocumentId: null,
  },
  {
    userId: 'usr-partner-001',
    profileId: 'prof-partner-001',
    phoneNumber: '+966503334455',
    fullName: 'شركة روافد النقل الموحد',
    accountType: 'TransportPartner',
    verificationStatus: 'Approved',
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-12-01T09:00:00Z',
    verificationDeferredAtUtc: null,
    businessLogoDocumentId: null,
  },
  {
    userId: 'usr-driver-001',
    profileId: 'prof-driver-001',
    phoneNumber: '+966505556677',
    fullName: 'سعد القحطاني',
    accountType: 'IndependentDriver',
    verificationStatus: 'Submitted',
    accountStatus: 'Active',
    isEnabled: true,
    createdAtUtc: '2026-12-02T14:00:00Z',
    verificationDeferredAtUtc: null,
    businessLogoDocumentId: null,
  },
];

let MOCK_SETTINGS: SystemSettingEntry[] = [
  {
    key: 'Auth:SessionLifetimeDays',
    value: '15',
    description: 'مدة صلاحية جلسة المستخدم بالأيام قبل طلب إعادة المصادقة',
    updatedAtUtc: '2026-12-05T02:15:00Z',
    updatedByAdminId: 'adm-001',
  },
  {
    key: 'Loads:EscrowPaymentWindowMinutes',
    value: '120',
    description: 'مهلة تأكيد حجز الضمان المالي بعد الترسية (بالدقائق)',
    updatedAtUtc: '2026-12-05T02:15:00Z',
    updatedByAdminId: 'adm-001',
  },
  {
    key: 'Loads:PlatformCommissionPercent',
    value: '0',
    description: 'نسبة العمولة الافتراضية على الصفقات (%)',
    updatedAtUtc: '2026-12-05T02:15:00Z',
    updatedByAdminId: 'adm-001',
  },
];

export const platformUsersService = {
  async listUsers(params?: {
    accountType?: string;
    accountStatus?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PlatformUserDirectoryItem[]> {
    if (isMockMode()) {
      return MOCK_USERS.filter((u) => {
        if (params?.accountType && params.accountType !== 'all' && u.accountType !== params.accountType) {
          return false;
        }
        if (params?.accountStatus && params.accountStatus !== 'all' && u.accountStatus !== params.accountStatus) {
          return false;
        }
        if (params?.search?.trim()) {
          const q = params.search.trim().toLowerCase();
          return (
            (u.fullName || '').toLowerCase().includes(q) ||
            u.phoneNumber.includes(q)
          );
        }
        return true;
      });
    }

    const query = new URLSearchParams();
    if (params?.accountType && params.accountType !== 'all') query.set('accountType', params.accountType);
    if (params?.accountStatus && params.accountStatus !== 'all') query.set('accountStatus', params.accountStatus);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    query.set('page', String(params?.page ?? 1));
    query.set('pageSize', String(params?.pageSize ?? 50));

    const url = `${API_ENDPOINTS.ADMINISTRATION.USERS}?${query.toString()}`;
    const res = await apiClient.get<ApiResponse<PlatformUserDirectoryItem[]>>(url);
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تحميل قائمة مستخدمي المنصة.');
    }
    return res.data;
  },

  async suspendUser(userId: string, reason: string): Promise<void> {
    if (isMockMode()) {
      MOCK_USERS = MOCK_USERS.map((u) => (u.userId === userId ? { ...u, accountStatus: 'Suspended' } : u));
      return;
    }
    const res = await apiClient.post<ApiResponse<unknown>>(
      API_ENDPOINTS.ADMINISTRATION.USER_SUSPEND(userId),
      { reason }
    );
    if (!res.succeeded) {
      throw new Error(res.message || 'تعذر تعليق الحساب.');
    }
  },

  async disableUser(userId: string, reason: string): Promise<void> {
    if (isMockMode()) {
      MOCK_USERS = MOCK_USERS.map((u) => (u.userId === userId ? { ...u, accountStatus: 'Disabled', isEnabled: false } : u));
      return;
    }
    const res = await apiClient.post<ApiResponse<unknown>>(
      API_ENDPOINTS.ADMINISTRATION.USER_DISABLE(userId),
      { reason }
    );
    if (!res.succeeded) {
      throw new Error(res.message || 'تعذر تعطيل الحساب.');
    }
  },

  async reactivateUser(userId: string, reason: string): Promise<void> {
    if (isMockMode()) {
      MOCK_USERS = MOCK_USERS.map((u) => (u.userId === userId ? { ...u, accountStatus: 'Active', isEnabled: true } : u));
      return;
    }
    const res = await apiClient.post<ApiResponse<unknown>>(
      API_ENDPOINTS.ADMINISTRATION.USER_REACTIVATE(userId),
      { reason }
    );
    if (!res.succeeded) {
      throw new Error(res.message || 'تعذر إعادة تفعيل الحساب.');
    }
  },

  async listSettings(): Promise<SystemSettingEntry[]> {
    if (isMockMode()) {
      return MOCK_SETTINGS;
    }
    const res = await apiClient.get<ApiResponse<SystemSettingEntry[]>>(
      API_ENDPOINTS.ADMINISTRATION.SETTINGS
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تحميل إعدادات النظام.');
    }
    return res.data;
  },

  async updateSetting(key: string, value: string): Promise<SystemSettingEntry> {
    if (isMockMode()) {
      let updated: SystemSettingEntry | undefined;
      MOCK_SETTINGS = MOCK_SETTINGS.map((s) => {
        if (s.key === key) {
          updated = { ...s, value, updatedAtUtc: new Date().toISOString() };
          return updated;
        }
        return s;
      });
      if (!updated) {
        updated = {
          key,
          value,
          description: null,
          updatedAtUtc: new Date().toISOString(),
          updatedByAdminId: 'adm-001',
        };
        MOCK_SETTINGS = [...MOCK_SETTINGS, updated];
      }
      return updated;
    }
    const res = await apiClient.put<ApiResponse<SystemSettingEntry>>(
      API_ENDPOINTS.ADMINISTRATION.SETTINGS_BY_KEY(key),
      { value }
    );
    if (!res.succeeded || !res.data) {
      throw new Error(res.message || 'تعذر تحديث الإعداد.');
    }
    return res.data;
  },
};
