import {
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  InAppNotificationDto,
  MarkAllReadResultDto,
  NotificationCategory,
  NotificationPreferenceItemDto,
  NotificationTab,
  NotificationUnreadSummaryDto,
} from '../types/notifications.types.ts';

export function getUnreadSummary(
  actor: RequestActorContext,
  signal?: AbortSignal,
): Promise<NotificationUnreadSummaryDto> {
  return requestShipperApi<NotificationUnreadSummaryDto>(
    '/api/v1/notifications/unread-summary',
    { method: 'GET', signal },
    actor,
  );
}

export async function listNotifications(
  params: {
    tab?: NotificationTab;
    category?: NotificationCategory | 'All';
    search?: string;
    page?: number;
    pageSize?: number;
  },
  actor: RequestActorContext,
  signal?: AbortSignal,
): Promise<{ items: InAppNotificationDto[]; hasNextPage: boolean }> {
  const limit = params.pageSize ?? 20;
  const qs = new URLSearchParams();
  if (params.tab) qs.set('tab', params.tab);
  if (params.category && params.category !== 'All') qs.set('category', params.category);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  qs.set('pageSize', String(limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await requestShipperApi<InAppNotificationDto[]>(
    `/api/v1/notifications${suffix}`,
    { method: 'GET', signal },
    actor,
  );
  const items = Array.isArray(data) ? data : [];
  return {
    items,
    hasNextPage: items.length === limit,
  };
}

export function setNotificationReadState(
  notificationId: string,
  markRead: boolean,
  actor: RequestActorContext,
): Promise<InAppNotificationDto> {
  return requestShipperApi<InAppNotificationDto>(
    `/api/v1/notifications/${notificationId}/${markRead ? 'read' : 'unread'}`,
    { method: 'POST' },
    actor,
  );
}

export function markAllNotificationsRead(
  category: NotificationCategory | null,
  actor: RequestActorContext,
): Promise<MarkAllReadResultDto> {
  return requestShipperApi<MarkAllReadResultDto>(
    '/api/v1/notifications/mark-all-read',
    { method: 'POST', body: JSON.stringify({ category }) },
    actor,
  );
}

export function listNotificationPreferences(
  actor: RequestActorContext,
  signal?: AbortSignal,
): Promise<NotificationPreferenceItemDto[]> {
  return requestShipperApi<NotificationPreferenceItemDto[]>(
    '/api/v1/notifications/preferences',
    { method: 'GET', signal },
    actor,
  );
}

export function updateNotificationPreference(
  category: NotificationCategory,
  inAppEnabled: boolean,
  actor: RequestActorContext,
): Promise<NotificationPreferenceItemDto> {
  return requestShipperApi<NotificationPreferenceItemDto>(
    '/api/v1/notifications/preferences',
    { method: 'PUT', body: JSON.stringify({ category, inAppEnabled }) },
    actor,
  );
}
