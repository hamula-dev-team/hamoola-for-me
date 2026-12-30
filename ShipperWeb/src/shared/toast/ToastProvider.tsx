import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../components/icons/AppIcon.tsx';
import { isReauthToastSuppressed } from '../session/sessionManager.ts';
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
  error: 'alertCircle',
  warning: 'shieldAlert',
  success: 'checkCircle',
  info: 'helpCircle',
};

const VARIANT_CLASSES: Record<ToastVariant, { container: string; icon: string; bar: string }> = {
  error: {
    container:
      'border-[#FECACA] bg-white text-[#0F172A] dark:border-[#F87171]/40 dark:bg-[#131C31] dark:text-[#F1F5F9]',
    icon: 'text-[#DC2626] dark:text-[#F87171]',
    bar: 'bg-[#DC2626] dark:bg-[#F87171]',
  },
  warning: {
    container:
      'border-[#FDE68A] bg-white text-[#0F172A] dark:border-[#FBBF24]/40 dark:bg-[#131C31] dark:text-[#F1F5F9]',
    icon: 'text-[#B45309] dark:text-[#FBBF24]',
    bar: 'bg-[#F59E0B] dark:bg-[#FBBF24]',
  },
  success: {
    container:
      'border-[#BBF7D0] bg-white text-[#0F172A] dark:border-[#4ADE80]/40 dark:bg-[#131C31] dark:text-[#F1F5F9]',
    icon: 'text-[#15803D] dark:text-[#4ADE80]',
    bar: 'bg-[#15803D] dark:bg-[#4ADE80]',
  },
  info: {
    container:
      'border-[#BFDBFE] bg-white text-[#0F172A] dark:border-[#38BDF8]/40 dark:bg-[#131C31] dark:text-[#F1F5F9]',
    icon: 'text-[#0F4C81] dark:text-[#38BDF8]',
    bar: 'bg-[#0F4C81] dark:bg-[#38BDF8]',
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
        'hamoola-toast-item relative overflow-hidden rounded-[12px] border shadow-lg',
        toast.exiting ? 'hamoola-toast-exit' : 'hamoola-toast-enter',
        styles.container,
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5 px-3.5 py-3">
        <AppIcon
          name={ICON_BY_VARIANT[toast.variant]}
          size="md"
          strokeWidth={1.75}
          className={`mt-0.5 shrink-0 ${styles.icon}`}
        />
        <p className="min-w-0 flex-1 text-start text-[13px] font-semibold leading-snug line-clamp-2">
          {toast.message}
        </p>
        <button
          type="button"
          aria-label={t('toast.dismissAria')}
          onClick={() => onBeginExit(toast.id)}
          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#38BDF8]"
        >
          <AppIcon name="close" size="xs" />
        </button>
      </div>

      <div
        aria-hidden="true"
        style={{
          animationName: 'hamoola-toast-progress',
          animationDuration: `${toast.durationMs}ms`,
          animationTimingFunction: 'linear',
          animationFillMode: 'forwards',
        }}
        className={`hamoola-toast-bar absolute inset-x-0 bottom-0 h-[3px] ${styles.bar}`}
      />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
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

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    if (variant === 'error' && isReauthToastSuppressed()) {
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
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div className="hamoola-toast-viewport">
          {toasts.map((toast) => (
            <ToastItemCard key={toast.id} toast={toast} onBeginExit={beginExit} />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}
