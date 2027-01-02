import { useEscapeLayer, useFocusRestore } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface ConfirmDialogProps {
  open: boolean;
  tone?: 'warning' | 'danger' | 'neutral';
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  tone = 'warning',
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEscapeLayer({ active: open, onDismiss: onCancel });
  useFocusRestore(open);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="partner-confirm-dialog-title"
      aria-describedby="partner-confirm-dialog-description"
      onClick={onCancel}
    >
      <div
        className="partner-modal-panel w-full max-w-md rounded-[16px] border border-line-subtle bg-surface p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${badgeTone}`}
          >
            <AppIcon
              name={tone === 'neutral' ? 'info' : 'alert-triangle'}
              size="md"
            />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="partner-confirm-dialog-title"
              className="text-[17px] font-bold text-ink"
            >
              {title}
            </h2>
            <p
              id="partner-confirm-dialog-description"
              className="mt-2 text-[14px] leading-relaxed text-ink-secondary"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] px-4 text-[14px] font-bold text-on-accent ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
