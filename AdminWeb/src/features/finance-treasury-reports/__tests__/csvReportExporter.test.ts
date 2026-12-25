import { describe, expect, it } from 'vitest';
import { buildUtf8Csv } from '../utils/csvReportExporter.ts';

describe('csvReportExporter', () => {
  it('prefixes UTF-8 BOM and properly escapes Arabic commas and quotes for Excel', () => {
    const csv = buildUtf8Csv(
      ['حساب الخزينة', 'المبلغ'],
      [['حساب "حمولة", الكريمي', 2150000]],
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"حساب ""حمولة"", الكريمي",2150000');
  });
});
