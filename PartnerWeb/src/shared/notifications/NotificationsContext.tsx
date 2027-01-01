import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  fetchNotificationsApi,
  markNotificationReadApi,
  type PartnerNotificationDto,
} from '../api/notificationsApi.ts';
import { fetchMyPartnerVerificationApi } from '../api/verificationApi.ts';
import { subscribePartnerSystemEvents } from '../realtime/realtimeBus.ts';
import { usePartnerSession } from '../session/partnerSession.ts';
import { getActivePartnerToken } from '../session/sessionManager.ts';
import { NotificationsContext } from './notificationsContext.ts';

const READ_STORAGE_KEY = 'hamoola_partnerweb_read_notifications';

function readStoredReadIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeStoredReadIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore storage errors
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const { isAuthenticated } = usePartnerSession();
  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [items, setItems] = useState<PartnerNotificationDto[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(readStoredReadIds);
  const [isLoading, setIsLoading] = useState(false);

  const refreshNotifications = useCallback(async () => {
    const token = getActivePartnerToken();
    if (!isAuthenticated || !token) {
      setItems([]);
      return;
    }

    setIsLoading(true);
    const [apiRes, verRes] = await Promise.all([
      fetchNotificationsApi(locale),
      fetchMyPartnerVerificationApi(token, locale),
    ]);

    const merged: PartnerNotificationDto[] = [];
    if (apiRes.ok && Array.isArray(apiRes.data)) {
      merged.push(...apiRes.data);
    }

    if (verRes.ok && verRes.data) {
      const v = verRes.data;
      const timestamp = v.reviewedAt || v.submittedAt || new Date().toISOString();

      if (v.isAlreadyVerified && v.expiryStatus === 'VALID') {
        merged.push({
          id: `verify-approved-${v.requestId ?? 'partner'}`,
          title: t('portal:screens.NotificationsScreen.verifiedTitle'),
          body: t('portal:screens.NotificationsScreen.verifiedBody'),
          isRead: false,
          createdAt: timestamp,
          actionPath: '/verify-partner',
          tone: 'success',
        });
      } else if (v.isLockedForReview) {
        merged.push({
          id: `verify-review-${v.requestId ?? 'partner'}-${v.attemptNumber}`,
          title: t('portal:screens.NotificationsScreen.underReviewTitle'),
          body: t('portal:screens.NotificationsScreen.underReviewBody'),
          isRead: false,
          createdAt: timestamp,
          actionPath: '/verify-partner',
          tone: 'info',
        });
      }

      if (v.sections && v.sections.length > 0) {
        for (const sec of v.sections) {
          if (sec.status === 'REJECTED') {
            const sectionLabel = t(
              `portal:screens.VerifyPartnerScreen.sections.${sec.sectionType}`,
              sec.sectionType,
            );
            merged.push({
              id: `verify-rejected-${sec.sectionType}-${v.attemptNumber}`,
              title: t('portal:screens.NotificationsScreen.rejectedTitle', {
                section: sectionLabel,
              }),
              body:
                sec.rejectionReason ||
                t('portal:screens.NotificationsScreen.rejectedBodyFallback'),
              isRead: false,
              createdAt: sec.reviewedAt || timestamp,
              sectionType: sec.sectionType,
              actionPath: '/verify-partner',
              tone: 'danger',
            });
          }
        }
      } else if (v.status === 'REJECTED') {
        merged.push({
          id: `verify-rejected-all-${v.requestId ?? 'partner'}-${v.attemptNumber}`,
          title: t('portal:screens.NotificationsScreen.rejectedTitle', {
            section: t('portal:screens.VerifyPartnerScreen.title'),
          }),
          body:
            v.rejectionReason ||
            t('portal:screens.NotificationsScreen.rejectedBodyFallback'),
          isRead: false,
          createdAt: timestamp,
          actionPath: '/verify-partner',
          tone: 'danger',
        });
      }

      if (v.expiryStatus === 'EXPIRING_SOON') {
        merged.push({
          id: `verify-expiring-${v.nextDocumentExpiry ?? 'soon'}`,
          title: t('portal:screens.NotificationsScreen.expiringSoonTitle'),
          body: t('portal:screens.NotificationsScreen.expiringSoonBody'),
          isRead: false,
          createdAt: timestamp,
          actionPath: '/verify-partner',
          tone: 'warning',
        });
      } else if (v.expiryStatus === 'EXPIRED') {
        merged.push({
          id: `verify-expired-${v.nextDocumentExpiry ?? 'now'}`,
          title: t('portal:screens.NotificationsScreen.expiredTitle'),
          body: t('portal:screens.NotificationsScreen.expiredBody'),
          isRead: false,
          createdAt: timestamp,
          actionPath: '/verify-partner',
          tone: 'danger',
        });
      }
    }

    const deduped = new Map<string, PartnerNotificationDto>();
    for (const n of merged) {
      if (!deduped.has(n.id)) {
        deduped.set(n.id, n);
      }
    }

    setItems([...deduped.values()]);
    setIsLoading(false);
  }, [isAuthenticated, locale, t]);

  useEffect(() => {
    const token = getActivePartnerToken();
    if (!isAuthenticated || !token) return;
    let cancelled = false;
    void Promise.all([
      fetchNotificationsApi(locale),
      fetchMyPartnerVerificationApi(token, locale),
    ]).then(() => {
      if (!cancelled) {
        void refreshNotifications();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, locale, refreshNotifications]);

  useEffect(() => {
    if (!isAuthenticated) return;
    return subscribePartnerSystemEvents(() => {
      void refreshNotifications();
    });
  }, [isAuthenticated, refreshNotifications]);

  const notifications = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        isRead: item.isRead || readIds.has(item.id),
      })),
    [items, readIds],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const markAsRead = useCallback(
    async (id: string) => {
      setReadIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        writeStoredReadIds(next);
        return next;
      });
      await markNotificationReadApi(id, locale);
    },
    [locale],
  );

  const markAllAsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    setReadIds((prev) => {
      const next = new Set(prev);
      for (const n of unread) next.add(n.id);
      writeStoredReadIds(next);
      return next;
    });
    await Promise.all(unread.map((n) => markNotificationReadApi(n.id, locale)));
  }, [locale, notifications]);

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        isLoading,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}
