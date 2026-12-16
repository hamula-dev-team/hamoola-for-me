/**
 * Tier 2 Official Full-Color National Flag SVGs (`YE`, `SA`, `AE`)
 * with neutral ISO pill fallback for newly added countries.
 */
export function NationalFlagBadge({ isoAlpha2 }: { isoAlpha2: string }) {
  const code = isoAlpha2.trim().toUpperCase();

  if (code === 'YE') {
    return (
      <svg
        width="28"
        height="20"
        viewBox="0 0 28 20"
        aria-hidden="true"
        className="shrink-0 rounded-[4px] border border-[#E2E8F0]"
      >
        <rect width="28" height="6.67" y="0" fill="#CE1126" />
        <rect width="28" height="6.67" y="6.67" fill="#FFFFFF" />
        <rect width="28" height="6.67" y="13.33" fill="#000000" />
      </svg>
    );
  }

  if (code === 'SA') {
    return (
      <svg
        width="28"
        height="20"
        viewBox="0 0 28 20"
        aria-hidden="true"
        className="shrink-0 rounded-[4px] border border-[#E2E8F0]"
      >
        <rect width="28" height="20" fill="#006C35" />
        <path
          d="M7 7.5H21M9 10H19"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M8.5 13.5H19.5"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (code === 'AE') {
    return (
      <svg
        width="28"
        height="20"
        viewBox="0 0 28 20"
        aria-hidden="true"
        className="shrink-0 rounded-[4px] border border-[#E2E8F0]"
      >
        <rect width="7" height="20" x="0" y="0" fill="#FF0000" />
        <rect width="21" height="6.67" x="7" y="0" fill="#00732F" />
        <rect width="21" height="6.67" x="7" y="6.67" fill="#FFFFFF" />
        <rect width="21" height="6.67" x="7" y="13.33" fill="#000000" />
      </svg>
    );
  }

  return (
    <span
      dir="ltr"
      className="inline-flex h-5 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#CBD5E1] bg-[#F1F5F9] font-mono text-[10px] font-bold text-[#334155]"
    >
      {code || '??'}
    </span>
  );
}
