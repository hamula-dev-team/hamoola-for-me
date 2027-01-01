import { type ReactNode, useEffect } from 'react';
import { useActiveWorkScope, useDirtyWorkScope } from '../../auth/sessionManager.ts';
import { useEscapeLayer, useFocusRestore } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface CenteredModalProps {
  open: boolean;
  isDirty?: boolean;
  title: string;
  subtitle?: string;
  closeAriaLabel: string;
  size?: 'md' | 'lg' | 'xl' | '2xl';
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<CenteredModalProps['size']>, string> = {
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  xl: 'max-w-[1080px]',
  '2xl': 'max-w-[1180px]',
};

/** Centered wide rectangular modal dialog for balanced, low-scroll desktop forms. */
export function CenteredModal({
  open,
  isDirty = false,
  title,
  subtitle,
  closeAriaLabel,
  size = 'xl',
  onClose,
  children,
  footer,
}: CenteredModalProps) {
  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);
  useActiveWorkScope(open);
  useDirtyWorkScope(open && isDirty);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-3 backdrop-blur-[1.5px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`admin-surface-card flex max-h-[94vh] w-full ${SIZE_CLASSES[size]} flex-col overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line-subtle px-5 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-ink">{title}</h2>
            {subtitle && (
              <span className="inline-flex items-center gap-1.5 rounded-[999px] border border-line-subtle bg-surface-subtle px-3 py-0.5 text-[12px] font-semibold text-ink-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-copper-accent" />
                <span>{subtitle}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={closeAriaLabel}
            className="admin-btn-press inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>

        {footer && (
          <footer className="shrink-0 border-t border-line-subtle bg-surface-subtle px-5 py-3 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
