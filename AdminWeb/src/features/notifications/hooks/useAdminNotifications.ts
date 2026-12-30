import { useCallback, useEffect, useRef, useState } from 'react';
import { adminOperationsStream } from '../../../shared/realtime/adminOperationsStream.ts';
import { adminNotificationsApi } from '../api/adminNotificationsApi.ts';
import type { NotificationUnreadSummaryDto } from '../types/notifications.types.ts';

const POLL_INTERVAL_MS = 30_000;
const listeners = new Set<() => void>();

export function broadcastAdminNotificationsChanged(): void {
  listeners.forEach((fn) => fn());
}

export function useAdminNotificationSummary() {
  const [summary, setSummary] = useState<NotificationUnreadSummaryDto>({
    totalUnread: 0,
    criticalUnread: 0,
    latestCreatedAtUtc: null,
  });
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const abortRef = useRef<AbortController | null>(null);

  const refreshSummary = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const data = await adminNotificationsApi.getUnreadSummary(ctrl.signal);
      if (!ctrl.signal.aborted) {
        setSummary(data);
        setIsOffline(false);
      }
    } catch {
      // Quiet background failure (Rule 13).
    }
  }, []);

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

    const unsubSuggestions = adminOperationsStream.subscribe('cargo_suggestions', listener);
    const unsubSafety = adminOperationsStream.subscribe('safety_reviews', listener);
    const unsubLocationSuggestions = adminOperationsStream.subscribe('location_suggestions', listener);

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
      unsubSuggestions();
      unsubSafety();
      unsubLocationSuggestions();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      abortRef.current?.abort();
    };
  }, [refreshSummary]);

  return { summary, isOffline, refreshSummary };
}
