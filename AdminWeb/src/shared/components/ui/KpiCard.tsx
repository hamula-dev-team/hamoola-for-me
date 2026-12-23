import { AppIcon } from '../icons/AppIcon.tsx';
import type { AppIconName } from '../icons/iconNames.ts';

export interface KpiCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  icon: AppIconName;
  tone?: 'default' | 'indigo' | 'copper' | 'amber' | 'emerald';
  active?: boolean;
  loading?: boolean;
  onClick?: () => void;
}

const ICON_TONE_CLASSES: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'bg-surface-subtle text-ink-secondary border-line-subtle',
  indigo: 'bg-primary-soft text-primary-text border-primary-border',
  copper: 'bg-copper-soft text-copper-accent border-copper-border',
  amber: 'bg-warning-soft text-warning border-warning-border',
  emerald: 'bg-success-soft text-success border-success-border',
};

/** Interactive KPI summary card with hairline borders, subtle elevation, and tabular numbers. */
export function KpiCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  active = false,
  loading = false,
  onClick,
}: KpiCardProps) {
  const baseClass = `admin-surface-card flex w-full flex-col justify-between rounded-[16px] border bg-surface p-4 text-start ${
    active
      ? 'border-primary ring-2 ring-primary/15 shadow-sm'
      : 'border-line-subtle hover:border-line'
  }`;

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-semibold text-ink-muted">
          {label}
        </span>
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${ICON_TONE_CLASSES[tone]}`}
        >
          <AppIcon name={icon} size="sm" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        {loading ? (
          <span className="inline-block h-7 w-14 animate-pulse rounded-[8px] bg-line-subtle" />
        ) : (
          <span
            dir="ltr"
            className="text-[26px] font-bold tracking-tight text-ink tabular-nums"
          >
            {value}
          </span>
        )}
        {active && onClick && (
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full bg-copper-accent"
          />
        )}
      </div>

      {subtitle && (
        <p className="mt-1.5 text-[12px] font-medium text-ink-muted">
          {subtitle}
        </p>
      )}
    </>
  );

  if (!onClick) {
    return <article className={baseClass}>{content}</article>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${baseClass} admin-btn-press cursor-pointer hover:border-primary/45 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
    >
      {content}
    </button>
  );
}
