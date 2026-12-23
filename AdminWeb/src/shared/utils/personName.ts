/**
 * Formats an employee or applicant display name into concise two-word form
 * (first + last tokens) for compact navigation chips and table badges.
 */
export function formatShortPersonName(fullName: string | null | undefined): string {
  const clean = (fullName ?? '').trim();
  if (!clean) {
    return '—';
  }
  const parts = clean.split(/\s+/);
  if (parts.length <= 2) {
    return parts.join(' ');
  }
  return `${parts[0]} ${parts[parts.length - 1]}`;
}
