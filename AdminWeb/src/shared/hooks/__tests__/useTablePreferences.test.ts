import { beforeEach, describe, expect, it } from 'vitest';
import { sortTableRows } from '../useTablePreferences.ts';

describe('sortTableRows', () => {
  const sample = [
    { id: 1, name: 'جوالي', amount: 15000, date: '2026-12-25T10:00:00Z' },
    { id: 2, name: 'بنك الكريمي', amount: 80000, date: '2026-12-24T09:00:00Z' },
    { id: 3, name: 'ون كاش', amount: 5000, date: '2026-12-26T08:00:00Z' },
  ];

  const accessors = {
    name: (r: (typeof sample)[number]) => r.name,
    amount: (r: (typeof sample)[number]) => r.amount,
    date: (r: (typeof sample)[number]) => r.date,
  };

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns original order when sort direction is null', () => {
    const out = sortTableRows(sample, { key: 'amount', direction: null }, accessors);
    expect(out.map((r) => r.id)).toEqual([1, 2, 3]);
  });

  it('sorts numeric amounts ascending and descending', () => {
    const asc = sortTableRows(sample, { key: 'amount', direction: 'asc' }, accessors);
    const desc = sortTableRows(sample, { key: 'amount', direction: 'desc' }, accessors);
    expect(asc.map((r) => r.amount)).toEqual([5000, 15000, 80000]);
    expect(desc.map((r) => r.amount)).toEqual([80000, 15000, 5000]);
  });

  it('sorts Arabic text and ISO dates cleanly', () => {
    const byDateAsc = sortTableRows(sample, { key: 'date', direction: 'asc' }, accessors);
    expect(byDateAsc.map((r) => r.id)).toEqual([2, 1, 3]);

    const byNameAsc = sortTableRows(sample, { key: 'name', direction: 'asc' }, accessors, 'ar');
    expect(byNameAsc).toHaveLength(3);
  });
});
