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

const SSE_BURST_DEBOUNCE_MS = 200;
const FOCUS_DEBOUNCE_MS = 250;
const FOCUS_COOLDOWN_MS = 15_000;

/**
 * Subscribes an AdminWeb operational queue screen to the unified singleton SSE stream
 * and triggers silent, debounced refetches on `window.focus` / `visibilitychange`.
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
  const lastRefreshAtRef = useRef<number>(Date.now());
  const topicsKey = topics.join('|');

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    isEditingRef.current = isEditing;
  }, [isEditing]);

  const applyPendingUpdate = useCallback(() => {
    setHasPendingUpdate(false);
    lastRefreshAtRef.current = Date.now();
    void onRefreshRef.current();
  }, []);

  useEffect(() => {
    if (!enabled || !topicsKey) return;
    const topicList = topicsKey.split('|').filter(Boolean);
    let sseTimer: number | null = null;
    let focusTimer: number | null = null;

    const triggerRefresh = () => {
      if (isEditingRef.current) {
        setHasPendingUpdate(true);
        return;
      }
      setHasPendingUpdate(false);
      lastRefreshAtRef.current = Date.now();
      void onRefreshRef.current();
    };

    const handleSseSignal = () => {
      if (isEditingRef.current) {
        setHasPendingUpdate(true);
        return;
      }
      if (sseTimer !== null) {
        window.clearTimeout(sseTimer);
      }
      sseTimer = window.setTimeout(() => {
        sseTimer = null;
        triggerRefresh();
      }, SSE_BURST_DEBOUNCE_MS);
    };

    const unsubscribers = topicList.map((topic) =>
      adminOperationsStream.subscribe(topic, handleSseSignal, language),
    );

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      if (focusTimer !== null) {
        window.clearTimeout(focusTimer);
      }
      focusTimer = window.setTimeout(() => {
        focusTimer = null;
        if (document.visibilityState === 'hidden') return;
        if (Date.now() - lastRefreshAtRef.current < FOCUS_COOLDOWN_MS) return;
        triggerRefresh();
      }, FOCUS_DEBOUNCE_MS);
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      if (sseTimer !== null) window.clearTimeout(sseTimer);
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      for (const unsub of unsubscribers) {
        unsub();
      }
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [enabled, language, topicsKey]);

  return { hasPendingUpdate, applyPendingUpdate };
}
