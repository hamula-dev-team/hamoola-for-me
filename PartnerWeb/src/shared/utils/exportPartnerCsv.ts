export type CsvPrimitive = string | number | boolean | null | undefined;

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

/** Escapes RFC 4180 cells and neutralizes spreadsheet formula injection (including leading +phone numbers). */
export function sanitizeCsvCell(value: CsvPrimitive): string {
  if (value === null || value === undefined) return '""';
  const raw = typeof value === 'number'
    ? (Number.isFinite(value) ? String(value) : '')
    : String(value);
  const safe = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Formats ISO-8601 timestamps cleanly as YYYY-MM-DD HH:mm UTC for Excel sorting. */
export function formatCsvUtcDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())} UTC`;
}

/** Builds a UTF-8 BOM CSV string safe for Arabic Microsoft Excel and LibreOffice Calc. */
export function buildCsvContent(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvPrimitive>>,
): string {
  return (
    '\uFEFF' +
    [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\r\n')
  );
}

/** Triggers a browser download for a UTF-8 BOM CSV file without external dependencies. */
export function downloadPartnerCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvPrimitive>>,
  filename: string,
): void {
  const csvContent = buildCsvContent(headers, rows);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
