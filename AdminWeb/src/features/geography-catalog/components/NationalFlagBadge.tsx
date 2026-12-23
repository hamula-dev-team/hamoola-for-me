import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

/**
 * Renders an official ISO-3166-1 alpha-2 country flag using bundled `flag-icons` SVGs
 * for all 250+ world countries, with a clean globe icon when code is incomplete.
 */
export function NationalFlagBadge({
  isoAlpha2,
  size = 'md',
}: {
  isoAlpha2: string;
  size?: 'sm' | 'md';
}) {
  const code = isoAlpha2.trim().toLowerCase();
  const isValidIso2 = /^[a-z]{2}$/.test(code);
  const sizeClass = size === 'sm' ? 'h-4 w-6' : 'h-5 w-7';

  if (isValidIso2) {
    return (
      <span
        aria-hidden="true"
        className={`fi fi-${code} fis-reset inline-block ${sizeClass} shrink-0 overflow-hidden rounded-[4px] border border-line-subtle bg-cover bg-center shadow-2xs`}
      />
    );
  }

  return (
    <span
      dir="ltr"
      className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface-subtle font-mono text-[10px] font-bold text-ink-muted`}
    >
      {code ? code.toUpperCase() : <AppIcon name="globe" size="xs" />}
    </span>
  );
}
