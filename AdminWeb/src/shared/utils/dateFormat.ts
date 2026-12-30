function parseTimestampInput(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '—') return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

/**
 * Formats an ISO or local timestamp string into a local YYYY-MM-DD date.
 */
export function formatLocalDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = parseTimestampInput(value);
  if (!parsed) return value;
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

/**
 * Formats an ISO or local timestamp string into a local YYYY-MM-DD HH:mm string.
 */
export function formatLocalDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = parseTimestampInput(value);
  if (!parsed) return value;
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(parsed);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}`;
}
