import type { ReactNode } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

export interface FormFieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  isGroup?: boolean;
  children: ReactNode;
}

/** Accessible labeled form field shell supporting Rule 09 sequential single-error display. */
export function FormFieldShell({
  id,
  label,
  hint,
  error,
  isGroup = false,
  children,
}: FormFieldShellProps) {
  return (
    <div className="space-y-1.5">
      {isGroup ? (
        <span
          id={`${id}-label`}
          className="block text-[13.5px] font-bold text-ink"
        >
          {label}
        </span>
      ) : (
        <label
          htmlFor={id}
          className="block text-[13.5px] font-bold text-ink"
        >
          {label}
        </label>
      )}
      {children}
      {hint && !error && (
        <p className="text-[12px] text-ink-muted">{hint}</p>
      )}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
        >
          <AppIcon name="alertTriangle" size="xs" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export interface ToggleFieldRowProps {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

/** Clean accessible boolean switch row with >= 44px touch height. */
export function ToggleFieldRow({
  id,
  label,
  hint,
  checked,
  disabled = false,
  onChange,
}: ToggleFieldRowProps) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-[48px] items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 ${
        disabled ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'
      }`}
    >
      <div className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-ink">
          {label}
        </span>
        {hint && (
          <span className="mt-0.5 block text-[11.5px] text-ink-muted">
            {hint}
          </span>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${
          checked ? 'bg-primary' : 'bg-line'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
            checked
              ? 'translate-x-5 rtl:-translate-x-5'
              : 'translate-x-0.5 rtl:-translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}
