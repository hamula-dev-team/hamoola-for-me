import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isReauthSuppressed } from '../auth/sessionManager.ts';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import type { AppIconName } from '../components/icons/iconNames.ts';
import { ToastContext, type ToastVariant } from './toastContext.ts';

interface ToastRecord {
  id: number;
  message: string;
  variant: ToastVariant;
  durationMs: number;
  exiting: boolean;
}

const DURATION_BY_VARIANT: Record<ToastVariant, number> = {
  error: 5500,
  warning: 4500,
  success: 3500,
  info: 3500,
};

const ICON_BY_VARIANT: Record<ToastVariant, AppIconName> = {
  error: 'shieldWarning',
  warning: 'shieldWarning',
  success: 'checkCircle',
  info: 'info',
};

const VARIANT_CLASSES: Record<ToastVariant, { container: string; icon: string; bar: string }> = {
  error: {
    container: 'border-danger-border bg-surface text-ink',
    icon: 'text-danger-strong',
    bar: 'bg-danger',
  },
  warning: {
    container: 'border-warning-border bg-surface text-ink',
    icon: 'text-warning-strong',
    bar: 'bg-warning',
  },
  success: {
    container: 'border-success-border bg-surface text-ink',
    icon: 'text-success-strong',
    bar: 'bg-success',
  },
  info: {
    container: 'border-primary-border bg-surface text-ink',
    icon: 'text-primary-text',
    bar: 'bg-primary',
  },
};

function ToastItemCard({
  toast,
  onBeginExit,
}: {
  toast: ToastRecord;
  onBeginExit: (id: number) => void;
}) {
  const { t } = useTranslation('common');
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(toast.durationMs);
  const startedAtRef = useRef(0);
  const styles = VARIANT_CLASSES[toast.variant];
  const isError = toast.variant === 'error';

  useEffect(() => {
    if (toast.exiting || paused) {
      return;
    }

    startedAtRef.current = performance.now();
    const timer = window.setTimeout(() => {
      onBeginExit(toast.id);
    }, remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      const elapsed = performance.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [onBeginExit, paused, toast.exiting, toast.id]);

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={[
        'admin-toast-item relative overflow-hidden rounded-[14px] border shadow-lg',
        toast.exiting ? 'admin-toast-exit' : 'admin-toast-enter',
        styles.container,
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5 px-3.5 py-3">
        <AppIcon
          name={ICON_BY_VARIANT[toast.variant]}
          size="md"
          className={`mt-0.5 shrink-0 ${styles.icon}`}
        />
        <p className="min-w-0 flex-1 text-start text-[13px] font-semibold leading-snug line-clamp-2">
          {toast.message}
        </p>
        <button
          type="button"
          aria-label={t('toast.dismissAria')}
          onClick={() => onBeginExit(toast.id)}
          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <AppIcon name="close" size="xs" />
        </button>
      </div>

      <div
        aria-hidden="true"
        style={{
          animationName: 'admin-toast-progress',
          animationDuration: `${toast.durationMs}ms`,
          animationTimingFunction: 'linear',
          animationFillMode: 'forwards',
        }}
        className={`admin-toast-bar absolute inset-x-0 bottom-0 h-[3px] ${styles.bar}`}
      />
    </div>
  );
}

export function ToastProvider({
  children,
  reauthSuppressed = false,
}: {
  children: ReactNode;
  reauthSuppressed?: boolean;
}) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextIdRef = useRef(1);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const beginExit = useCallback(
    (id: number) => {
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)),
      );
      window.setTimeout(() => removeToast(id), 190);
    },
    [removeToast],
  );

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      if (variant === 'error' && (reauthSuppressed || isReauthSuppressed())) {
        return;
      }
      const trimmed = message.trim();
      if (!trimmed) return;
      const id = nextIdRef.current++;
      const durationMs = DURATION_BY_VARIANT[variant];

      setToasts((prev) => {
        const next = [...prev, { id, message: trimmed, variant, durationMs, exiting: false }];
        return next.slice(-3);
      });
    },
    [reauthSuppressed],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div className="admin-toast-viewport">
          {toasts.map((toast) => (
            <ToastItemCard key={toast.id} toast={toast} onBeginExit={beginExit} />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}
