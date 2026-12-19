import { AppIcon } from '../icons/AppIcon.tsx';
import type { AppIconName } from '../icons/iconNames.ts';

export type ToastTone = 'success' | 'warning' | 'error' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  durationMs?: number;
  paused?: boolean;
}

export interface ToastBannerProps {
  toasts: ToastItem[];
  dismissAriaLabel: string;
  onDismiss: (id: string) => void;
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
}

const DEFAULT_DURATION_MS: Record<ToastTone, number> = {
  error: 5500,
  warning: 4500,
  success: 3500,
  info: 3500,
};

const TONE_CARD_STYLE: Record<ToastTone, string> = {
  success: 'border-success-border bg-surface text-ink',
  warning: 'border-warning-border bg-surface text-ink',
  error: 'border-danger-border bg-surface text-ink',
  info: 'border-primary-border bg-surface text-ink',
};

const TONE_ICON_BADGE: Record<ToastTone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-danger-soft text-danger',
  info: 'bg-primary-soft text-primary-text',
};

const TONE_BAR_COLOR: Record<ToastTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-danger',
  info: 'bg-primary',
};

const TONE_ICON: Record<ToastTone, AppIconName> = {
  success: 'check',
  warning: 'shieldWarning',
  error: 'alertTriangle',
  info: 'info',
};

/** Direction-aware floating toast notification stack compliant with Rule 12. */
export function ToastBanner({
  toasts,
  dismissAriaLabel,
  onDismiss,
  onPause,
  onResume,
}: ToastBannerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-3 sm:inset-x-auto sm:bottom-6 sm:end-6 sm:w-full sm:min-w-[280px] sm:max-w-[380px]">
      {toasts.map((toast) => {
        const isError = toast.tone === 'error';
        const duration = toast.durationMs ?? DEFAULT_DURATION_MS[toast.tone];

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            onMouseEnter={() => onPause?.(toast.id)}
            onMouseLeave={() => onResume?.(toast.id)}
            onFocus={() => onPause?.(toast.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                onResume?.(toast.id);
              }
            }}
            className={`toast-enter pointer-events-auto relative overflow-hidden rounded-[14px] border shadow-lg ${TONE_CARD_STYLE[toast.tone]}`}
          >
            <div className="flex items-center gap-3 p-3.5">
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${TONE_ICON_BADGE[toast.tone]}`}
              >
                <AppIcon name={TONE_ICON[toast.tone]} size="sm" />
              </span>
              <p className="min-w-0 flex-1 text-start text-[13.5px] font-semibold leading-snug text-ink">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={dismissAriaLabel}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <AppIcon name="close" size="xs" />
              </button>
            </div>
            <div className="h-[3px] w-full bg-surface-muted/70">
              <div
                className={`toast-countdown h-full w-full ${TONE_BAR_COLOR[toast.tone]}`}
                style={{
                  animationName: 'toastCountdown',
                  animationDuration: `${duration}ms`,
                  animationTimingFunction: 'linear',
                  animationFillMode: 'forwards',
                  animationPlayState: toast.paused ? 'paused' : 'running',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
