export interface FilterChipOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface FilterChipsProps<T extends string> {
  options: Array<FilterChipOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

/** Accessible horizontal filter chip strip with >= 40px comfortable hit area. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: FilterChipsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-2"
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={isActive}
            className={`admin-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isActive
                ? 'border-primary bg-primary text-on-accent shadow-xs'
                : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                dir="ltr"
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-surface/20 text-on-accent'
                    : 'bg-canvas text-ink-muted'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
