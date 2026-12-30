import { requestShipperApi, type ShipperApiResult } from './httpClient.ts';

export interface NotificationItemDto {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  actionRoute?: string | null;
  category?: string | null;
}

export function fetchNotificationsApi(
  language: string,
): Promise<ShipperApiResult<NotificationItemDto[]>> {
  return requestShipperApi<NotificationItemDto[]>('/api/v1/notifications', {
    method: 'GET',
    language,
  });
}

export function markNotificationReadApi(
  id: string,
  language: string,
): Promise<ShipperApiResult<boolean>> {
  return requestShipperApi<boolean>(
    `/api/v1/notifications/${encodeURIComponent(id)}/read`,
    {
      method: 'PATCH',
      language,
    },
  );
}
