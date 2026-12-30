import { requestPartnerApi, type PartnerApiResult } from './httpClient.ts';

export interface PartnerNotificationDto {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  sectionType?: string | null;
  actionPath?: string | null;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

export function fetchNotificationsApi(
  language: string,
): Promise<PartnerApiResult<PartnerNotificationDto[]>> {
  return requestPartnerApi<PartnerNotificationDto[]>('/api/v1/notifications', {
    method: 'GET',
    language,
  });
}

export function markNotificationReadApi(
  notificationId: string,
  language: string,
): Promise<PartnerApiResult<unknown>> {
  return requestPartnerApi<unknown>(
    `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      language,
      body: {},
    },
  );
}
