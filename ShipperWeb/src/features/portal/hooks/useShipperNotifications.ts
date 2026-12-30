import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  fetchNotificationsApi,
  markNotificationReadApi,
} from '../../../shared/api/notificationsApi.ts';
import { shipperRealtimeBus } from '../../../shared/realtime/realtimeBus.ts';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';

export interface ShipperNotificationViewItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  tone: 'danger' | 'warning' | 'success' | 'info';
  actionRoute?: string;
  source: 'remote' | 'derived';
}

const READ_STORAGE_KEY = 'hamoola.shipperweb.readDerivedNotifications';

function readDerivedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeDerivedIds(ids: Set<string>) {
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage errors.
  }
}

export function useShipperNotifications() {
  const { t, i18n } = useTranslation('common');
  const { user, isAuthenticated, refreshSession } = useShipperSession();
  const [remoteItems, setRemoteItems] = useState<ShipperNotificationViewItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [readDerived, setReadDerived] = useState<Set<string>>(readDerivedIds);

  const loadRemote = useCallback(async () => {
    if (!isAuthenticated) {
      setRemoteItems(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchNotificationsApi(i18n.language);
      if (res.ok && Array.isArray(res.data)) {
        setRemoteItems(
          res.data.map((item) => ({
            id: item.id,
            title: item.title,
            body: item.body,
            isRead: item.isRead,
            tone: 'info',
            actionRoute: item.actionRoute ?? undefined,
            source: 'remote',
          })),
        );
      } else {
        setRemoteItems(null);
      }
    } finally {
      setLoading(false);
    }
  }, [i18n.language, isAuthenticated]);

  useEffect(() => {
    void loadRemote();
  }, [loadRemote]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubscribe = shipperRealtimeBus.subscribe((event) => {
      const type = event.eventType.toLowerCase();
      if (
        type.includes('notification') ||
        type.includes('verification') ||
        type.includes('shipper')
      ) {
        void loadRemote();
        void refreshSession();
      }
    });
    return unsubscribe;
  }, [isAuthenticated, loadRemote, refreshSession]);

  const derivedItems = useMemo<ShipperNotificationViewItem[]>(() => {
    if (!user) return [];
    const items: ShipperNotificationViewItem[] = [];

    if (user.identity.status === 'REJECTED') {
      const id = `derived:personal-id:rejected:${user.verificationRequestId ?? '0'}:${user.verificationAttemptNumber}`;
      items.push({
        id,
        title: t('notifications.items.identityRejectedTitle'),
        body:
          user.identity.rejectionReason?.trim() ||
          t('notifications.items.identityRejectedFallback'),
        isRead: readDerived.has(id),
        tone: 'danger',
        actionRoute: '/verify-identity',
        source: 'derived',
      });
    } else if (user.identity.status === 'APPROVED') {
      if (user.identity.expiryStatus === 'EXPIRED') {
        const id = `derived:personal-id:expired:${user.identity.idExpiryDate}`;
        items.push({
          id,
          title: t('notifications.items.identityExpiredTitle'),
          body: t('notifications.items.identityExpiredBody'),
          isRead: readDerived.has(id),
          tone: 'danger',
          actionRoute: '/verify-identity',
          source: 'derived',
        });
      } else if (user.identity.expiryStatus === 'EXPIRING_SOON') {
        const id = `derived:personal-id:expiring:${user.identity.idExpiryDate}`;
        items.push({
          id,
          title: t('notifications.items.identityExpiringTitle'),
          body: t('notifications.items.identityExpiringBody'),
          isRead: readDerived.has(id),
          tone: 'warning',
          actionRoute: '/verify-identity',
          source: 'derived',
        });
      }
    }

    if (user.company.status === 'REJECTED') {
      const id = `derived:company:rejected:${user.company.requestId ?? '0'}:${user.company.attemptNumber}`;
      items.push({
        id,
        title: t('notifications.items.companyRejectedTitle'),
        body:
          user.company.rejectionReason?.trim() ||
          t('notifications.items.companyRejectedFallback'),
        isRead: readDerived.has(id),
        tone: 'danger',
        actionRoute: '/upgrade-business',
        source: 'derived',
      });
    } else if (user.company.status === 'APPROVED') {
      if (user.company.expiryStatus === 'EXPIRED') {
        const id = `derived:company:expired:${user.company.crExpiryDate}`;
        items.push({
          id,
          title: t('notifications.items.companyExpiredTitle'),
          body: t('notifications.items.companyExpiredBody'),
          isRead: readDerived.has(id),
          tone: 'danger',
          actionRoute: '/upgrade-business',
          source: 'derived',
        });
      } else if (user.company.expiryStatus === 'EXPIRING_SOON') {
        const id = `derived:company:expiring:${user.company.crExpiryDate}`;
        items.push({
          id,
          title: t('notifications.items.companyExpiringTitle'),
          body: t('notifications.items.companyExpiringBody'),
          isRead: readDerived.has(id),
          tone: 'warning',
          actionRoute: '/upgrade-business',
          source: 'derived',
        });
      }
    }

    if (
      items.length === 0 &&
      user.verificationStatus === 'VERIFIED' &&
      user.identity.status === 'APPROVED'
    ) {
      const id = `derived:personal-id:approved:${user.verificationRequestId ?? user.id}`;
      items.push({
        id,
        title: t('notifications.items.identityApprovedTitle'),
        body: t('notifications.items.identityApprovedBody', {
          name: user.firstName || t('brand.portalTitle'),
        }),
        isRead: readDerived.has(id),
        tone: 'success',
        source: 'derived',
      });
    }

    return items;
  }, [readDerived, t, user]);

  const items = remoteItems && remoteItems.length > 0 ? remoteItems : derivedItems;
  const unreadCount = items.filter((i) => !i.isRead).length;

  const markAsRead = useCallback(
    async (item: ShipperNotificationViewItem) => {
      if (item.isRead) return;
      if (item.source === 'remote') {
        setRemoteItems((prev) =>
          prev
            ? prev.map((x) => (x.id === item.id ? { ...x, isRead: true } : x))
            : prev,
        );
        await markNotificationReadApi(item.id, i18n.language);
        return;
      }
      setReadDerived((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        writeDerivedIds(next);
        return next;
      });
    },
    [i18n.language],
  );

  return {
    items,
    unreadCount,
    loading,
    markAsRead,
    refresh: loadRemote,
  };
}
