import {
  createApiClient,
  requestApiEnvelope,
} from '../../../shared/api/httpClient.ts';
import type {
  InAppNotificationDto,
  MarkAllReadResultDto,
  NotificationCategory,
  NotificationPreferenceItemDto,
  NotificationTab,
  NotificationUnreadSummaryDto,
} from '../types/notifications.types.ts';

const requestNotif = createApiClient('/api/v1/admin/notifications');

export const adminNotificationsApi = {
  getUnreadSummary(signal?: AbortSignal): Promise<NotificationUnreadSummaryDto> {
    return requestNotif<NotificationUnreadSummaryDto>('/unread-summary', {
      method: 'GET',
      signal,
    });
  },

  async list(
    params: {
      tab?: NotificationTab;
      category?: NotificationCategory | 'All';
      search?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ): Promise<{ items: InAppNotificationDto[]; totalCount: number; hasNextPage: boolean }> {
    const qs = new URLSearchParams();
    if (params.tab) qs.set('tab', params.tab);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const env = await requestApiEnvelope<InAppNotificationDto[]>(
      `/api/v1/admin/notifications${suffix}`,
      { method: 'GET', signal },
    );
    return {
      items: env.data ?? [],
      totalCount: env.meta?.totalCount ?? (env.data?.length ?? 0),
      hasNextPage: Boolean(env.meta?.hasNextPage),
    };
  },

  setReadState(notificationId: string, markRead: boolean): Promise<InAppNotificationDto> {
    return requestNotif<InAppNotificationDto>(
      `/${notificationId}/${markRead ? 'read' : 'unread'}`,
      { method: 'POST' },
    );
  },

  markAllRead(category: NotificationCategory | null): Promise<MarkAllReadResultDto> {
    return requestNotif<MarkAllReadResultDto>('/mark-all-read', {
      method: 'POST',
      body: JSON.stringify({ category }),
    });
  },

  listPreferences(signal?: AbortSignal): Promise<NotificationPreferenceItemDto[]> {
    return requestNotif<NotificationPreferenceItemDto[]>('/preferences', {
      method: 'GET',
      signal,
    });
  },

  updatePreference(
    category: NotificationCategory,
    inAppEnabled: boolean,
  ): Promise<NotificationPreferenceItemDto> {
    return requestNotif<NotificationPreferenceItemDto>('/preferences', {
      method: 'PUT',
      body: JSON.stringify({ category, inAppEnabled }),
    });
  },
};
