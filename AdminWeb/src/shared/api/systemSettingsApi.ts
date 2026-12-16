import { type AdminApiResult, requestAdminApi } from './httpClient.ts';

export type SystemSettingValueType = 'INTEGER' | 'DECIMAL' | 'BOOLEAN' | 'STRING';

export interface SystemSettingItemDto {
  key: string;
  category: string;
  valueType: SystemSettingValueType;
  valueText: string;
  defaultValueText: string;
  minNumericValue: number | null;
  maxNumericValue: number | null;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  unitAr: string | null;
  unitEn: string | null;
  isEditable: boolean;
  version: number;
  updatedAt: string;
}

export interface UpdateSystemSettingRequestBody {
  valueText: string;
  expectedVersion: number;
  reason?: string | null;
}

export function fetchSystemSettingsApi(
  token: string,
  language: string,
  category?: string,
): Promise<AdminApiResult<SystemSettingItemDto[]>> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  return requestAdminApi<SystemSettingItemDto[]>(`/api/v1/administration/system-settings${query}`, {
    method: 'GET',
    language,
    token,
  });
}

export function updateSystemSettingApi(
  token: string,
  language: string,
  key: string,
  body: UpdateSystemSettingRequestBody,
): Promise<AdminApiResult<SystemSettingItemDto>> {
  return requestAdminApi<SystemSettingItemDto>(
    `/api/v1/administration/system-settings/${encodeURIComponent(key)}`,
    {
      method: 'PUT',
      language,
      token,
      body,
    },
  );
}
