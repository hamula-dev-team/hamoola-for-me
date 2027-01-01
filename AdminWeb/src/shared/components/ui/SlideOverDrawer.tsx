import { type ReactNode } from 'react';
import { useActiveWorkScope, useDirtyWorkScope } from '../../auth/sessionManager.ts';
import { useEscapeLayer, useFocusRestore } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface SlideOverDrawerProps {
  open: boolean;
  isDirty?: boolean;
  title: string;
  subtitle?: string;
  closeAriaLabel: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** End-side slide-over drawer for Create/Edit forms without losing table context. */
export function SlideOverDrawer({
  open,
  isDirty = false,
  title,
  subtitle,
  closeAriaLabel,
  maxWidthClass = 'max-w-[460px]',
  onClose,
  children,
  footer,
}: SlideOverDrawerProps) {
  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);
  useActiveWorkScope(open);
  useDirtyWorkScope(open && isDirty);

  if (!open) return null;

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex justify-end bg-scrim backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`admin-drawer-panel flex h-full w-full ${maxWidthClass} flex-col border-s border-line-subtle bg-surface shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold text-ink">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-[13px] text-ink-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeAriaLabel}
            className="admin-btn-press inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <footer className="border-t border-line-subtle bg-surface-subtle px-5 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
