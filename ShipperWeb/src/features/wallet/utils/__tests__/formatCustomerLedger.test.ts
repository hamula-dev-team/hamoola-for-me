import { describe, expect, it } from 'vitest';
import type { LedgerEntryDto } from '../../types/wallet.types.ts';
import {
  buildCustomerLedgerRows,
  extractReceivedCompensations,
} from '../formatCustomerLedger.ts';

function entry(overrides: Partial<LedgerEntryDto>): LedgerEntryDto {
  return {
    ledgerEntryId: overrides.ledgerEntryId ?? 'e-1',
    lineNumber: overrides.lineNumber ?? 1,
    ledgerAccountId: 'la-1',
    accountCode: 'WAL-1',
    accountName: 'Wallet',
    accountType: 'Wallet',
    walletId: 'w-1',
    balanceBucket: 'Available',
    entrySide: 'Credit',
    amount: 1000,
    currencyCode: 'YER',
    ledgerSequence: 1,
    entryMemo: '',
    ...overrides,
  };
}

describe('formatCustomerLedger', () => {
  it('hides mirror Available line on SecurityDeposit self-transfer so each event appears once', () => {
    const entries: LedgerEntryDto[] = [
      entry({
        ledgerEntryId: 'd-avail',
        balanceBucket: 'Available',
        entrySide: 'Debit',
        amount: 50000,
        ledgerSequence: 10,
        entryMemo: 'Security deposit funding from available balance',
      }),
      entry({
        ledgerEntryId: 'd-sd',
        balanceBucket: 'SecurityDeposit',
        entrySide: 'Credit',
        amount: 50000,
        ledgerSequence: 10,
        entryMemo: 'Security deposit funding from available balance',
      }),
    ];

    const rows = buildCustomerLedgerRows(entries, 'ar');
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('d-sd');
    expect(rows[0].isSecurityDeposit).toBe(true);
    expect(rows[0].isInternalTransfer).toBe(true);
    expect(rows[0].tone).toBe('neutral');
    expect(rows[0].title).toBe('تحويل من المحفظة إلى الوديعة');
    expect(rows[0].title).not.toContain('كفالة');
  });

  it('extracts ONLY actually credited compensation lines without mixing platform penalties (Scenario 1 & 2)', () => {
    // Scenario 1: Approved 70k, Paid 50k, Uncovered 20k, Platform Penalty 10k.
    // On shipper's ledger, ONLY the 50k Available Credit appears.
    const scenario1: LedgerEntryDto[] = [
      entry({
        ledgerEntryId: 'comp-1',
        balanceBucket: 'Available',
        entrySide: 'Credit',
        amount: 50000,
        ledgerSequence: 21,
        entryMemo: 'Compensation from case SDC-2026-0001',
      }),
      // Even if a penalty entry appeared somewhere, it must NOT be counted as shipper compensation:
      entry({
        ledgerEntryId: 'pen-1',
        balanceBucket: 'NotApplicable',
        entrySide: 'Credit',
        amount: 10000,
        ledgerSequence: 21,
        entryMemo: 'Platform penalty from case SDC-2026-0001',
      }),
    ];

    const comp1 = extractReceivedCompensations(scenario1);
    expect(comp1).toHaveLength(1);
    expect(comp1[0].amountReceived).toBe(50000);
    expect(comp1[0].caseReference).toBe('SDC-2026-0001');

    // Scenario 2: Approved 40k, Paid 40k, Platform Penalty 20k (10k uncollected).
    const scenario2: LedgerEntryDto[] = [
      entry({
        ledgerEntryId: 'comp-2',
        balanceBucket: 'Available',
        entrySide: 'Credit',
        amount: 40000,
        ledgerSequence: 30,
        entryMemo: 'Compensation from case SDC-2026-0002',
      }),
    ];

    const comp2 = extractReceivedCompensations(scenario2);
    expect(comp2).toHaveLength(1);
    expect(comp2[0].amountReceived).toBe(40000);
    expect(comp2[0].caseReference).toBe('SDC-2026-0002');
  });

  it('labels internal security deposit refund as neutral transfer from deposit to wallet', () => {
    const entries: LedgerEntryDto[] = [
      entry({
        ledgerEntryId: 'r-sd',
        balanceBucket: 'SecurityDeposit',
        entrySide: 'Debit',
        amount: 10000,
        ledgerSequence: 40,
        entryMemo: 'Security deposit release back to available balance',
      }),
      entry({
        ledgerEntryId: 'r-avail',
        balanceBucket: 'Available',
        entrySide: 'Credit',
        amount: 10000,
        ledgerSequence: 40,
        entryMemo: 'Security deposit release back to available balance',
      }),
    ];
    const rows = buildCustomerLedgerRows(entries, 'ar');
    expect(rows).toHaveLength(1);
    expect(rows[0].isInternalTransfer).toBe(true);
    expect(rows[0].tone).toBe('neutral');
    expect(rows[0].title).toBe('تحويل من الوديعة إلى المحفظة');
  });
});
