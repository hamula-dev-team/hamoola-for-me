import { createContext, useContext } from 'react';
import type { PartnerNotificationDto } from '../api/notificationsApi.ts';

export interface NotificationsContextValue {
  notifications: PartnerNotificationDto[];
  unreadCount: number;
  isLoading: boolean;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

export const NotificationsContext =
  createContext<NotificationsContextValue | null>(null);

export function usePartnerNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error(
      'usePartnerNotifications must be used inside NotificationsProvider',
    );
  }
  return ctx;
}

export function useOptionalPartnerNotifications(): NotificationsContextValue | null {
  return useContext(NotificationsContext);
}
