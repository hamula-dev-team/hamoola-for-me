import type { LedgerEntryDto } from '../types/wallet.types.ts';

export interface CustomerLedgerDisplayRow {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  currencyCode: string;
  isCredit: boolean;
  isInternalTransfer: boolean;
  tone: 'success' | 'neutral' | 'warning';
  isSecurityDeposit: boolean;
  isCompensation: boolean;
  caseReference: string | null;
  ledgerSequence: number;
}

export interface ReceivedCompensationRow {
  id: string;
  caseReference: string | null;
  amountReceived: number;
  currencyCode: string;
  ledgerSequence: number;
  memo: string;
}

const CASE_REF_REGEX = /\b([A-Z]{2,5}-[A-Z0-9-]{4,})\b/i;

function extractCaseReference(memo: string): string | null {
  const match = /case\s+([A-Z0-9-]+)/i.exec(memo);
  if (match?.[1]) return match[1].toUpperCase();
  const fallback = CASE_REF_REGEX.exec(memo);
  return fallback?.[1] ? fallback[1].toUpperCase() : null;
}

function isCompensationEntry(entry: LedgerEntryDto): boolean {
  const lower = (entry.entryMemo ?? '').trim().toLowerCase();
  return (
    entry.balanceBucket === 'Available' &&
    entry.entrySide === 'Credit' &&
    lower.includes('compensation from case')
  );
}

function isInternalDepositTransfer(memo: string): boolean {
  const lower = memo.trim().toLowerCase();
  return (
    lower.includes('security deposit funding') ||
    lower.includes('security deposit release')
  );
}

function translateMemo(memo: string, lang: 'ar' | 'en'): string {
  const m = memo.trim();
  const lower = m.toLowerCase();
  const caseRef = extractCaseReference(m);

  if (lower.includes('approved wallet top-up')) {
    return lang === 'ar' ? 'شحن محفظة معتمد' : 'Approved wallet top-up';
  }
  if (lower.includes('dev opening balance') || lower.includes('demo funding') || lower.includes('dev demo')) {
    return lang === 'ar' ? 'رصيد افتتاحي / تجريبي معتمد' : 'Approved opening / demo balance';
  }
  if (lower.includes('treasury inflow')) {
    return lang === 'ar' ? 'تغذية رصيد من الخزينة' : 'Treasury funding inflow';
  }
  if (lower.includes('security deposit funded')) {
    return lang === 'ar' ? 'تمويل وديعة الالتزام' : 'Security deposit funded';
  }
  if (lower.includes('single-payout freight earnings')) {
    return lang === 'ar' ? 'صرف مستحقات أجرة النقل' : 'Single-payout freight earnings';
  }
  if (lower.includes('release freight escrow')) {
    return lang === 'ar' ? 'تحرير أجرة النقل المحجوزة عند التسليم' : 'Freight escrow released on delivery';
  }
  if (lower.includes('outbound escrow hold')) {
    return lang === 'ar' ? 'حجز أجرة نقل لتكليف صادر' : 'Outbound subcontract escrow hold';
  }
  if (lower.includes('reserve payout amount') || lower.includes('payout hold bucket')) {
    return lang === 'ar' ? 'حجز طلب سحب' : 'Payout request reserved';
  }
  if (lower.includes('settle held payout')) {
    return lang === 'ar' ? 'إتمام صرف طلب سحب' : 'Payout disbursed';
  }
  if (lower.includes('return funds to available') || lower.includes('release payout hold')) {
    return lang === 'ar' ? 'إرجاع مبلغ سحب مرفوض' : 'Rejected payout returned';
  }
  if (lower.includes('compensation from case')) {
    return lang === 'ar'
      ? caseRef
        ? `تعويض مستلم عن قضية ${caseRef}`
        : 'تعويض مستلم'
      : caseRef
        ? `Compensation received (${caseRef})`
        : 'Compensation received';
  }
  if (lower.includes('collateral slash for case')) {
    return lang === 'ar'
      ? caseRef
        ? `خصم من وديعة الالتزام (${caseRef})`
        : 'خصم من وديعة الالتزام'
      : caseRef
        ? `Security deposit deduction (${caseRef})`
        : 'Security deposit deduction';
  }
  if (lower.includes('platform penalty from case')) {
    return lang === 'ar'
      ? caseRef
        ? `جزاء منصة (${caseRef})`
        : 'جزاء منصة'
      : caseRef
        ? `Platform penalty (${caseRef})`
        : 'Platform penalty';
  }
  if (lower.includes('security deposit funding')) {
    return lang === 'ar'
      ? 'تحويل من المحفظة إلى الوديعة'
      : 'Transfer from wallet to deposit';
  }
  if (lower.includes('security deposit release')) {
    return lang === 'ar'
      ? 'تحويل من الوديعة إلى المحفظة'
      : 'Transfer from deposit to wallet';
  }
  if (lower.includes('escrow hold')) {
    return lang === 'ar' ? 'حجز أجرة نقل' : 'Freight escrow hold';
  }
  if (lower.includes('escrow release') || lower.includes('escrow settled')) {
    return lang === 'ar' ? 'تسوية أجرة نقل محجوزة' : 'Freight escrow settlement';
  }
  if (lower.includes('escrow refund')) {
    return lang === 'ar' ? 'استرداد أجرة نقل محجوزة' : 'Freight escrow refund';
  }
  if (lower.includes('refund')) {
    return lang === 'ar' ? 'استرداد مالي' : 'Refund';
  }
  if (lower.includes('adjustment')) {
    return lang === 'ar' ? 'تسوية مالية معتمدة' : 'Approved balance adjustment';
  }
  return m || (lang === 'ar' ? 'حركة مالية' : 'Wallet transaction');
}

/**
 * Converts internal double-entry wallet ledger lines into plain-language
 * customer statement rows (hides mirror duplicates so every event appears once).
 * Marks internal Wallet <-> Security Deposit moves as neutral transfers so the UI
 * never implies a net-worth gain with a green "+" sign.
 */
export function buildCustomerLedgerRows(
  entries: LedgerEntryDto[],
  lang: 'ar' | 'en',
): CustomerLedgerDisplayRow[] {
  const hiddenMirrorIds = new Set<string>();
  const availSeqs = new Set<number>();
  const securityDepositSeqs = new Set<number>();

  for (const e of entries) {
    if (e.balanceBucket === 'Available') availSeqs.add(e.ledgerSequence);
    if (e.balanceBucket === 'SecurityDeposit') securityDepositSeqs.add(e.ledgerSequence);
  }

  for (const e of entries) {
    // Hide mirror Held line when paired with Available in the same commit.
    if (e.balanceBucket === 'Held' && availSeqs.has(e.ledgerSequence)) {
      hiddenMirrorIds.add(e.ledgerEntryId);
    }
    // Hide mirror Available line when paired with SecurityDeposit self-transfer in the same commit.
    if (e.balanceBucket === 'Available' && securityDepositSeqs.has(e.ledgerSequence)) {
      hiddenMirrorIds.add(e.ledgerEntryId);
    }
  }

  return entries
    .filter((e) => !hiddenMirrorIds.has(e.ledgerEntryId))
    .map((entry) => {
      const memo = entry.entryMemo || entry.accountName;
      const isSecurityDeposit = entry.balanceBucket === 'SecurityDeposit';
      const isCompensation = isCompensationEntry(entry);
      const isInternalTransfer = isInternalDepositTransfer(memo);
      const bucketLabel = isInternalTransfer
        ? lang === 'ar'
          ? 'تحويل داخلي'
          : 'Internal transfer'
        : isSecurityDeposit
          ? lang === 'ar'
            ? 'وديعة الالتزام'
            : 'Security deposit'
          : entry.balanceBucket === 'Held'
            ? lang === 'ar'
              ? 'الرصيد المحجوز'
              : 'Held balance'
            : lang === 'ar'
              ? 'الرصيد المتاح'
              : 'Available balance';
      const title = translateMemo(memo, lang);
      const isCredit = entry.entrySide === 'Credit';
      const tone: CustomerLedgerDisplayRow['tone'] = isInternalTransfer
        ? 'neutral'
        : entry.balanceBucket === 'Held'
          ? 'warning'
          : isCredit || isCompensation
            ? 'success'
            : 'neutral';

      return {
        id: entry.ledgerEntryId,
        title,
        subtitle: `#${entry.ledgerSequence} • ${bucketLabel}`,
        amount: entry.amount,
        currencyCode: entry.currencyCode,
        isCredit,
        isInternalTransfer,
        tone,
        isSecurityDeposit,
        isCompensation,
        caseReference: extractCaseReference(entry.entryMemo ?? ''),
        ledgerSequence: entry.ledgerSequence,
      };
    });
}

/**
 * Extracts strictly verified compensation credits received by this shipper.
 * NEVER infers approved compensation, uncovered compensation, or platform penalties
 * from a single ledger line — those require a dedicated self-service Finance contract.
 */
export function extractReceivedCompensations(
  entries: LedgerEntryDto[],
): ReceivedCompensationRow[] {
  return entries
    .filter(isCompensationEntry)
    .map((entry) => ({
      id: entry.ledgerEntryId,
      caseReference: extractCaseReference(entry.entryMemo ?? ''),
      amountReceived: entry.amount,
      currencyCode: entry.currencyCode,
      ledgerSequence: entry.ledgerSequence,
      memo: entry.entryMemo ?? '',
    }));
}
