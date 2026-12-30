import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  formatCsvUtcDate,
  sanitizeCsvCell,
} from './exportShipperCsv.ts';

describe('exportShipperCsv', () => {
  it('prefixes UTF-8 BOM for Arabic Excel and splits numeric amount and currency cleanly', () => {
    const csv = buildCsvContent(
      ['PublicLoadNumber', 'Route', 'Amount', 'Currency'],
      [['HML-EXEC-005', 'صنعاء ← المكلا', 520000, 'YER']],
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"صنعاء ← المكلا"');
    expect(csv).toContain('"520000","YER"');
  });

  it('guards against formula injection and +phone coercion', () => {
    expect(sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(sanitizeCsvCell('+967771000001')).toBe(`"'+967771000001"`);
    expect(sanitizeCsvCell('-cmd|x')).toBe(`"'-cmd|x"`);
  });

  it('formats ISO UTC date cleanly', () => {
    expect(formatCsvUtcDate('2026-12-30T14:09:00Z')).toBe('2026-12-30 14:09 UTC');
  });
});
