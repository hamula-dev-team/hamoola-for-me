import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePartnerSession as usePartnerDevSession } from '../../../shared/auth/partnerSessionContext.ts';
import { getUnreadSummary } from '../api/notificationsApi.ts';
import type { NotificationUnreadSummaryDto } from '../types/notifications.types.ts';

const POLL_INTERVAL_MS = 30_000;
const listeners = new Set<() => void>();

export function broadcastNotificationsChanged(): void {
  listeners.forEach((fn) => fn());
}

export function usePartnerNotificationSummary() {
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerDevSession();
  const [summary, setSummary] = useState<NotificationUnreadSummaryDto>({
    totalUnread: 0,
    criticalUnread: 0,
    latestCreatedAtUtc: null,
  });
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const abortRef = useRef<AbortController | null>(null);

  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );

  const refreshSummary = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const data = await getUnreadSummary(actor, ctrl.signal);
      if (!ctrl.signal.aborted) {
        setSummary(data);
        setIsOffline(false);
      }
    } catch {
      // Quiet background failure — never toast or disrupt navigation (Rule 13).
    }
  }, [actor]);

  useEffect(() => {
    void refreshSummary();
    const listener = () => {
      void refreshSummary();
    };
    listeners.add(listener);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refreshSummary();
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refreshSummary();
      }
    };
    const onOnline = () => {
      setIsOffline(false);
      void refreshSummary();
    };
    const onOffline = () => setIsOffline(true);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      listeners.delete(listener);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      abortRef.current?.abort();
    };
  }, [refreshSummary]);

  return { summary, isOffline, refreshSummary, actor };
}
