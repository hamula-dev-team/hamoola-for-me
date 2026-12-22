import { AppIcon } from '../icons/AppIcon.tsx';

export type StatusBadgeTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusBadgeTone;
  variant?: 'soft' | 'solid';
  showDot?: boolean;
  pulseDot?: boolean;
  locked?: boolean;
  title?: string;
}

const SOFT_CLASSES: Record<StatusBadgeTone, string> = {
  success: 'bg-success-soft text-success-strong',
  warning: 'bg-warning-soft text-warning-strong',
  danger: 'bg-danger-soft text-danger-strong',
  info: 'bg-primary-soft text-primary-text',
  neutral: 'bg-canvas text-ink-secondary',
};

const SOLID_CLASSES: Record<StatusBadgeTone, string> = {
  success: 'bg-success text-on-accent',
  warning: 'bg-warning text-on-accent',
  danger: 'bg-danger text-on-accent',
  info: 'bg-primary text-on-accent',
  neutral: 'bg-ink text-surface',
};

const DOT_CLASSES: Record<StatusBadgeTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-primary',
  neutral: 'bg-ink-muted',
};

/** Accessible two-tier status pill with static/pulsing dot and protected lock state. */
export function StatusBadge({
  label,
  tone = 'neutral',
  variant = 'soft',
  showDot = false,
  pulseDot = false,
  locked = false,
  title,
}: StatusBadgeProps) {
  const paletteClass =
    variant === 'solid' ? SOLID_CLASSES[tone] : SOFT_CLASSES[tone];

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none whitespace-nowrap ${paletteClass}`}
    >
      {locked && <AppIcon name="lock" size="xs" />}
      {!locked && showDot && (
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${
            variant === 'solid' ? 'bg-on-accent' : DOT_CLASSES[tone]
          } ${pulseDot ? 'animate-pulse' : ''}`}
        />
      )}
      <span>{label}</span>
    </span>
  );
}
