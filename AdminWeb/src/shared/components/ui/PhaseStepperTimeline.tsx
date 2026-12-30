import { AppIcon } from '../icons/AppIcon.tsx';

export type StepperPhaseStatus =
  | 'completed'
  | 'active'
  | 'pending'
  | 'exception';

export interface PhaseStepItem {
  id: string;
  code: string;
  label: string;
  subtitle?: string;
  status: StepperPhaseStatus;
}

export interface PhaseStepperTimelineProps {
  steps: PhaseStepItem[];
  ariaLabel?: string;
}

/** Tokenized PH01-PH09 Load Lifecycle timeline stepper (Light/Dark + RTL/LTR). */
export function PhaseStepperTimeline({
  steps,
  ariaLabel = 'Load Lifecycle Progress',
}: PhaseStepperTimelineProps) {
  return (
    <ol
      aria-label={ariaLabel}
      className="flex flex-wrap items-start gap-2 sm:flex-nowrap sm:justify-between sm:gap-0"
    >
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        const nodeClass =
          step.status === 'completed'
            ? 'border-success bg-success text-on-accent'
            : step.status === 'active'
              ? 'border-primary bg-primary-soft text-primary-text ring-4 ring-primary/15'
              : step.status === 'exception'
                ? 'border-danger bg-danger-soft text-danger-strong'
                : 'border-line bg-surface-subtle text-ink-muted';

        const connectorClass =
          step.status === 'completed'
            ? 'border-success'
            : step.status === 'exception'
              ? 'border-dashed border-danger-border'
              : 'border-dashed border-line';

        return (
          <li
            key={step.id}
            className="flex min-w-[96px] flex-1 flex-col items-center text-center"
          >
            <div className="flex w-full items-center">
              <div
                className={`hidden h-0 flex-1 border-t-2 sm:block ${
                  idx === 0 ? 'border-transparent' : connectorClass
                }`}
              />
              <div
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[11.5px] font-bold transition-colors ${nodeClass}`}
              >
                {step.status === 'completed' ? (
                  <AppIcon name="check" size="xs" />
                ) : step.status === 'exception' ? (
                  <AppIcon name="alertTriangle" size="xs" />
                ) : (
                  <span className="font-mono text-[11px]">{idx + 1}</span>
                )}
                {step.status === 'active' && (
                  <span className="absolute -inset-1 animate-ping rounded-full bg-primary/25" />
                )}
              </div>
              <div
                className={`hidden h-0 flex-1 border-t-2 sm:block ${
                  isLast ? 'border-transparent' : connectorClass
                }`}
              />
            </div>

            <span className="mt-1.5 text-[12px] font-bold text-ink">
              {step.label}
            </span>
            {step.code && !/^\d+$/.test(step.code.trim()) && (
              <span
                dir="ltr"
                className="mt-0.5 font-mono text-[10.5px] font-semibold text-ink-muted tabular-nums"
              >
                {step.code}
              </span>
            )}
            {step.subtitle && (
              <span className="mt-0.5 text-[11px] text-ink-faint">
                {step.subtitle}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
