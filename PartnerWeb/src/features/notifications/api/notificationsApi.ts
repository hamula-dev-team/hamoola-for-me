import {
  type PartnerActorHeadersContext,
  requestPartnerApi,
  requestPartnerPaginatedApi,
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
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<NotificationUnreadSummaryDto> {
  return requestPartnerApi<NotificationUnreadSummaryDto>(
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
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<{ items: InAppNotificationDto[]; totalCount: number; hasNextPage: boolean }> {
  const qs = new URLSearchParams();
  if (params.tab) qs.set('tab', params.tab);
  if (params.category && params.category !== 'All') qs.set('category', params.category);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await requestPartnerPaginatedApi<InAppNotificationDto[]>(
    `/api/v1/notifications${suffix}`,
    { method: 'GET', signal },
    actor,
  );
  return {
    items: res.data ?? [],
    totalCount: res.meta?.totalCount ?? (res.data?.length ?? 0),
    hasNextPage: Boolean(res.meta?.hasNextPage),
  };
}

export function setNotificationReadState(
  notificationId: string,
  markRead: boolean,
  actor: PartnerActorHeadersContext,
): Promise<InAppNotificationDto> {
  return requestPartnerApi<InAppNotificationDto>(
    `/api/v1/notifications/${notificationId}/${markRead ? 'read' : 'unread'}`,
    { method: 'POST' },
    actor,
  );
}

export function markAllNotificationsRead(
  category: NotificationCategory | null,
  actor: PartnerActorHeadersContext,
): Promise<MarkAllReadResultDto> {
  return requestPartnerApi<MarkAllReadResultDto>(
    '/api/v1/notifications/mark-all-read',
    { method: 'POST', body: JSON.stringify({ category }) },
    actor,
  );
}

export function listNotificationPreferences(
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<NotificationPreferenceItemDto[]> {
  return requestPartnerApi<NotificationPreferenceItemDto[]>(
    '/api/v1/notifications/preferences',
    { method: 'GET', signal },
    actor,
  );
}

export function updateNotificationPreference(
  category: NotificationCategory,
  inAppEnabled: boolean,
  actor: PartnerActorHeadersContext,
): Promise<NotificationPreferenceItemDto> {
  return requestPartnerApi<NotificationPreferenceItemDto>(
    '/api/v1/notifications/preferences',
    { method: 'PUT', body: JSON.stringify({ category, inAppEnabled }) },
    actor,
  );
}
