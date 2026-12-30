import { useCallback, useEffect, useRef, useState } from 'react';
import { adminOperationsStream } from '../realtime/adminOperationsStream.ts';

export interface UseAdminQueueLiveSyncOptions {
  /** One or more SSE topics emitted by /api/v1/admin/operations/stream. */
  topics: readonly string[];
  /** Silent refetch callback executed when safe (not editing). */
  onRefresh: () => void | Promise<void>;
  /** When true, avoids force-refreshing the UI and exposes `hasPendingUpdate` instead (Rule 19). */
  isEditing: boolean;
  language?: string;
  enabled?: boolean;
}

export interface UseAdminQueueLiveSyncResult {
  hasPendingUpdate: boolean;
  applyPendingUpdate: () => void;
}

/**
 * Subscribes an AdminWeb operational queue screen to the unified singleton SSE stream
 * and triggers silent refetches on `window.focus` / `visibilitychange`.
 */
export function useAdminQueueLiveSync({
  topics,
  onRefresh,
  isEditing,
  language,
  enabled = true,
}: UseAdminQueueLiveSyncOptions): UseAdminQueueLiveSyncResult {
  const [hasPendingUpdate, setHasPendingUpdate] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  const isEditingRef = useRef(isEditing);
  const topicsKey = topics.join('|');

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    isEditingRef.current = isEditing;
  }, [isEditing]);

  const applyPendingUpdate = useCallback(() => {
    setHasPendingUpdate(false);
    void onRefreshRef.current();
  }, []);

  useEffect(() => {
    if (!enabled || !topicsKey) return;
    const topicList = topicsKey.split('|').filter(Boolean);

    const handleSignal = () => {
      if (isEditingRef.current) {
        setHasPendingUpdate(true);
        return;
      }
      setHasPendingUpdate(false);
      void onRefreshRef.current();
    };

    const unsubscribers = topicList.map((topic) =>
      adminOperationsStream.subscribe(topic, handleSignal, language),
    );

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      handleSignal();
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      for (const unsub of unsubscribers) {
        unsub();
      }
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [enabled, language, topicsKey]);

  return { hasPendingUpdate, applyPendingUpdate };
}
