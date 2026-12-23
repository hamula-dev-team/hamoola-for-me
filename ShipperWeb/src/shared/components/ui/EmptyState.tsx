import { AppIcon } from '../icons/AppIcon.tsx';
import type { AppIconName } from '../icons/iconNames.ts';

export interface EmptyStateProps {
  icon?: AppIconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

/** Clean outside-table empty/unconnected state with explicit action buttons. */
export function EmptyState({
  icon = 'packageBox',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="shipper-surface-card flex flex-col items-center justify-center rounded-[16px] border border-dashed border-line bg-surface px-6 py-12 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-[14px] border border-line-subtle bg-surface-subtle text-primary-text">
        <AppIcon name={icon} size="lg" />
      </span>
      <h3 className="mt-4 text-[16px] font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-ink-muted">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-primary hover:text-primary-text"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
