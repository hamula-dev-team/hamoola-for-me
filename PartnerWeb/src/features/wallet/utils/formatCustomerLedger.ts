import type { LedgerEntryDto } from '../types/wallet.types.ts';

export interface CustomerLedgerDisplayRow {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  currencyCode: string;
  isCredit: boolean;
  tone: 'success' | 'neutral' | 'warning';
}

function translateMemo(memo: string, lang: 'ar' | 'en'): string {
  const m = memo.trim();
  const lower = m.toLowerCase();
  if (lower.includes('approved wallet top-up')) {
    return lang === 'ar' ? 'شحن محفظة معتمد' : 'Approved wallet top-up';
  }
  if (lower.includes('dev opening balance')) {
    return lang === 'ar' ? 'رصيد افتتاحي' : 'Opening balance';
  }
  if (lower.includes('reserve payout amount')) {
    return lang === 'ar' ? 'حجز طلب سحب' : 'Payout request reserved';
  }
  if (lower.includes('payout hold bucket')) {
    return lang === 'ar' ? 'حجز طلب سحب' : 'Payout hold';
  }
  if (lower.includes('settle held payout')) {
    return lang === 'ar' ? 'إتمام صرف طلب سحب' : 'Payout disbursed';
  }
  if (lower.includes('return funds to available')) {
    return lang === 'ar' ? 'إرجاع مبلغ سحب مرفوض' : 'Rejected payout returned';
  }
  if (lower.includes('release payout hold')) {
    return lang === 'ar' ? 'إرجاع مبلغ سحب مرفوض' : 'Payout hold released';
  }
  if (lower.includes('escrow hold')) {
    return lang === 'ar' ? 'حجز ضمان شحنة' : 'Shipment escrow hold';
  }
  if (lower.includes('escrow release') || lower.includes('escrow settled')) {
    return lang === 'ar' ? 'تسوية ضمان شحنة' : 'Shipment escrow settlement';
  }
  if (lower.includes('escrow refund') || lower.includes('refund')) {
    return lang === 'ar' ? 'استرداد ضمان شحنة' : 'Shipment escrow refund';
  }
  if (lower.includes('adjustment')) {
    return lang === 'ar' ? 'تسوية مالية معتمدة' : 'Approved balance adjustment';
  }
  return m || (lang === 'ar' ? 'حركة مالية' : 'Wallet transaction');
}

/**
 * Converts internal double-entry wallet ledger lines into clean, plain-language
 * customer statement rows (hides mirror Held-bucket duplicates per Stripe/Blnk UX).
 */
export function buildCustomerLedgerRows(
  entries: LedgerEntryDto[],
  lang: 'ar' | 'en',
): CustomerLedgerDisplayRow[] {
  const hiddenMirrorIds = new Set<string>();
  const availSeqs = new Set<number>();
  for (const e of entries) {
    if (e.balanceBucket === 'Available') {
      availSeqs.add(e.ledgerSequence);
    }
  }
  for (const e of entries) {
    if (e.balanceBucket === 'Held' && availSeqs.has(e.ledgerSequence)) {
      hiddenMirrorIds.add(e.ledgerEntryId);
    }
  }

  return entries
    .filter((e) => !hiddenMirrorIds.has(e.ledgerEntryId))
    .map((entry) => {
      const bucketLabel =
        entry.balanceBucket === 'Held'
          ? lang === 'ar'
            ? 'الرصيد المحجوز'
            : 'Held balance'
          : lang === 'ar'
            ? 'الرصيد المتاح'
            : 'Available balance';
      const title = translateMemo(entry.entryMemo || entry.accountName, lang);
      const isCredit = entry.entrySide === 'Credit';
      const tone: CustomerLedgerDisplayRow['tone'] =
        entry.balanceBucket === 'Held'
          ? 'warning'
          : isCredit
            ? 'success'
            : 'neutral';

      return {
        id: entry.ledgerEntryId,
        title,
        subtitle: `#${entry.ledgerSequence} • ${bucketLabel}`,
        amount: entry.amount,
        currencyCode: entry.currencyCode,
        isCredit,
        tone,
      };
    });
}
