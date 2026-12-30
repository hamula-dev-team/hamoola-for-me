import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  formatCsvUtcDate,
  sanitizeCsvCell,
} from './exportPartnerCsv.ts';

describe('exportPartnerCsv', () => {
  it('prefixes UTF-8 BOM for Arabic Excel and preserves Arabic text cleanly', () => {
    const csv = buildCsvContent(
      ['LoadNumber', 'Client', 'Amount', 'Currency'],
      [['HML-OUT-001', 'مؤسسة هائل سعيد أنعم التجارية', 285000, 'YER']],
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"مؤسسة هائل سعيد أنعم التجارية"');
    expect(csv).toContain('"285000","YER"');
  });

  it('neutralizes formula injection payloads and leading-plus phone numbers', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(sanitizeCsvCell('+967771000002')).toBe(`"'+967771000002"`);
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe(`"'@HYPERLINK(""x"")"`);
    expect(sanitizeCsvCell('-100+200')).toBe(`"'-100+200"`);
  });

  it('formats ISO timestamps into sortable UTC string', () => {
    expect(formatCsvUtcDate('2026-12-30T08:05:00Z')).toBe('2026-12-30 08:05 UTC');
    expect(formatCsvUtcDate(null)).toBe('');
  });
});
