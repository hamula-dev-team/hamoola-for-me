import { AppIcon } from '../icons/AppIcon.tsx';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export interface ToastBannerProps {
  toasts: ToastItem[];
  dismissAriaLabel: string;
  onDismiss: (id: string) => void;
}

const TONE_STYLE: Record<ToastItem['tone'], string> = {
  success: 'border-success-border bg-surface text-ink',
  error: 'border-danger-border bg-surface text-ink',
  info: 'border-primary-border bg-surface text-ink',
};

const ICON_COLOR: Record<ToastItem['tone'], string> = {
  success: 'bg-success-soft text-success',
  error: 'bg-danger-soft text-danger',
  info: 'bg-primary-soft text-primary-text',
};

/** Accessible floating feedback toast stack. */
export function ToastBanner({
  toasts,
  dismissAriaLabel,
  onDismiss,
}: ToastBannerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-5 z-50 flex flex-col gap-2 sm:inset-x-auto sm:end-5 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`flex items-center gap-3 rounded-[14px] border p-3.5 shadow-lg ${TONE_STYLE[toast.tone]}`}
        >
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${ICON_COLOR[toast.tone]}`}
          >
            <AppIcon
              name={
                toast.tone === 'success'
                  ? 'check'
                  : toast.tone === 'error'
                    ? 'alertTriangle'
                    : 'info'
              }
              size="sm"
            />
          </span>
          <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink">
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
      ))}
    </div>
  );
}

