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
  isSensitive: boolean;
  version: number;
  updatedAt: string;
  rowVersion?: string | null;
}

export type SystemSettingDto = SystemSettingItemDto;

export interface UpdateSystemSettingRequestBody {
  valueText: string;
  expectedVersion: number;
  reason?: string | null;
}

export interface BatchUpdateSystemSettingItem {
  key: string;
  valueText: string;
  expectedVersion: number;
  rowVersion?: string | null;
}

export interface TestSmsGatewayRequestBody {
  phoneNumber: string;
  message?: string;
}

export interface TestSmsGatewayResultDto {
  delivered: boolean;
  provider: string;
  endpoint: string;
  detail: string;
}

export function fetchSystemSettingsApi(
  token: string,
  language: string,
  category?: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<SystemSettingItemDto[]>> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  return requestAdminApi<SystemSettingItemDto[]>(`/api/v1/staff/system-settings${query}`, {
    method: 'GET',
    language,
    token,
    signal,
  });
}

export function updateSystemSettingApi(
  token: string,
  language: string,
  key: string,
  body: UpdateSystemSettingRequestBody,
): Promise<AdminApiResult<SystemSettingItemDto>> {
  return requestAdminApi<SystemSettingItemDto>(
    `/api/v1/staff/system-settings/${encodeURIComponent(key)}`,
    {
      method: 'PUT',
      language,
      token,
      body,
    },
  );
}

export function batchUpdateSystemSettingsApi(
  token: string,
  items: BatchUpdateSystemSettingItem[],
  reason: string,
  language: string,
): Promise<AdminApiResult<SystemSettingDto[]>> {
  return requestAdminApi<SystemSettingDto[]>('/api/v1/staff/system-settings/batch', {
    method: 'PUT',
    language,
    token,
    body: { items, reason },
  });
}

export function testSmsGatewayApi(
  token: string,
  body: TestSmsGatewayRequestBody,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<TestSmsGatewayResultDto>> {
  return requestAdminApi<TestSmsGatewayResultDto>(
    '/api/v1/staff/system-settings/sms-gateway/test',
    {
      method: 'POST',
      language,
      token,
      body,
      signal,
    },
  );
}
