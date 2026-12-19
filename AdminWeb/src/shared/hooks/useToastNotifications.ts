import { useCallback, useState } from 'react';
import type { ToastItem } from '../components/ui/ToastBanner.tsx';

/**
 * Reusable timed toast notification queue for AdminWeb operational screens.
 */
export function useToastNotifications(autoDismissMs = 4500) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastItem['tone'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, tone, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, autoDismissMs);
    },
    [autoDismissMs],
  );

  return { toasts, pushToast, dismissToast };
}
