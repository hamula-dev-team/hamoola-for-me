export type NotificationSeverity = 'Info' | 'Success' | 'Warning' | 'Critical';
export type NotificationCategory = 'Marketplace' | 'Execution' | 'Finance' | 'Disputes' | 'System';
export type NotificationTab = 'all' | 'unread' | 'urgent';

export interface NotificationUnreadSummaryDto {
  totalUnread: number;
  criticalUnread: number;
  latestCreatedAtUtc: string | null;
}

export interface InAppNotificationDto {
  notificationId: string;
  portalScope: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  eventCode: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  actionRoute: string | null;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  readAtUtc: string | null;
  createdAtUtc: string;
}

export interface NotificationPreferenceItemDto {
  category: NotificationCategory;
  inAppEnabled: boolean;
  isMandatoryLocked: boolean;
}

export interface MarkAllReadResultDto {
  markedCount: number;
}
