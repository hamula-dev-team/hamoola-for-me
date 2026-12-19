import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastItem, ToastTone } from '../components/ui/ToastBanner.tsx';

export type { ToastItem, ToastTone };

const DEFAULT_DURATION_BY_TONE: Record<ToastTone, number> = {
  error: 5500,
  warning: 4500,
  success: 3500,
  info: 3500,
};

interface TimerState {
  timerId?: number;
  startedAt: number;
  remainingMs: number;
  paused: boolean;
}

const MAX_VISIBLE_TOASTS = 3;

/**
 * Reusable timed toast notification queue with Rule 12 tone durations,
 * max-3 stacking, and hover/focus pause-and-resume support.
 */
export function useToastNotifications(defaultDurationOverrideMs?: number) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, TimerState>>(new Map());

  const clearTimer = useCallback((id: string) => {
    const entry = timersRef.current.get(id);
    if (entry?.timerId !== undefined) {
      window.clearTimeout(entry.timerId);
    }
    timersRef.current.delete(id);
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimer],
  );

  const scheduleDismiss = useCallback(
    (id: string, delayMs: number) => {
      const existing = timersRef.current.get(id);
      if (existing?.timerId !== undefined) {
        window.clearTimeout(existing.timerId);
      }
      const timerId = window.setTimeout(() => {
        dismissToast(id);
      }, Math.max(0, delayMs));
      timersRef.current.set(id, {
        timerId,
        startedAt: Date.now(),
        remainingMs: delayMs,
        paused: false,
      });
    },
    [dismissToast],
  );

  const pushToast = useCallback(
    (tone: ToastTone, message: string, durationMs?: number) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const resolvedDuration =
        durationMs ??
        defaultDurationOverrideMs ??
        DEFAULT_DURATION_BY_TONE[tone];

      setToasts((prev) => {
        if (prev.length >= MAX_VISIBLE_TOASTS) {
          const evicted = prev.slice(0, prev.length - (MAX_VISIBLE_TOASTS - 1));
          for (const item of evicted) {
            clearTimer(item.id);
          }
        }
        return [
          ...prev.slice(-(MAX_VISIBLE_TOASTS - 1)),
          { id, tone, message, durationMs: resolvedDuration, paused: false },
        ];
      });

      scheduleDismiss(id, resolvedDuration);
    },
    [clearTimer, defaultDurationOverrideMs, scheduleDismiss],
  );

  const pauseToast = useCallback((id: string) => {
    const entry = timersRef.current.get(id);
    if (!entry || entry.paused) return;
    if (entry.timerId !== undefined) {
      window.clearTimeout(entry.timerId);
    }
    const elapsed = Date.now() - entry.startedAt;
    const remainingMs = Math.max(0, entry.remainingMs - elapsed);
    timersRef.current.set(id, {
      startedAt: entry.startedAt,
      remainingMs,
      paused: true,
    });
    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, paused: true } : item)),
    );
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const entry = timersRef.current.get(id);
      if (!entry || !entry.paused) return;
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, paused: false } : item)),
      );
      scheduleDismiss(id, entry.remainingMs);
    },
    [scheduleDismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const entry of timers.values()) {
        if (entry.timerId !== undefined) {
          window.clearTimeout(entry.timerId);
        }
      }
      timers.clear();
    };
  }, []);

  return { toasts, pushToast, dismissToast, pauseToast, resumeToast };
}
