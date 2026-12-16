import { useEffect } from 'react';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface ConfirmDialogProps {
  open: boolean;
  tone?: 'warning' | 'danger' | 'neutral';
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Focused confirmation dialog for deactivation, unsaved changes, or conflict actions. */
export function ConfirmDialog({
  open,
  tone = 'warning',
  title,
  description,
  confirmLabel,
  cancelLabel,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const badgeTone =
    tone === 'danger'
      ? 'bg-danger-soft text-danger'
      : tone === 'warning'
        ? 'bg-warning-soft text-warning'
        : 'bg-primary-soft text-primary-text';

  const confirmClass =
    tone === 'danger'
      ? 'bg-danger hover:bg-danger-hover'
      : tone === 'warning'
        ? 'bg-warning hover:bg-warning-hover'
        : 'bg-primary hover:bg-primary-hover';

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="admin-modal-panel w-full max-w-md rounded-[16px] border border-line-subtle bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${badgeTone}`}
          >
            <AppIcon
              name={tone === 'neutral' ? 'info' : 'alertTriangle'}
              size="md"
            />
          </span>
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-dialog-title"
              className="text-[17px] font-bold text-ink"
            >
              {title}
            </h3>
            <p
              id="confirm-dialog-desc"
              className="mt-2 text-[14px] leading-relaxed text-ink-secondary"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] px-4 text-[14px] font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-60 ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
