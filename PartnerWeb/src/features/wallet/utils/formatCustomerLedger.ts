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
  isPenalty: boolean;
  caseReference: string | null;
  ledgerSequence: number;
}

const CASE_REF_REGEX = /\b([A-Z]{2,5}-[A-Z0-9-]{4,})\b/i;

function extractCaseReference(memo: string): string | null {
  const match = /case\s+([A-Z0-9-]+)/i.exec(memo);
  if (match?.[1]) return match[1].toUpperCase();
  const fallback = CASE_REF_REGEX.exec(memo);
  return fallback?.[1] ? fallback[1].toUpperCase() : null;
}

function isInternalDepositTransfer(memo: string): boolean {
  const lower = memo.trim().toLowerCase();
  return (
    lower.includes('security deposit funding') ||
    lower.includes('security deposit release') ||
    lower.includes('security deposit self') ||
    lower.includes('self-deposit') ||
    lower.includes('self-refund') ||
    lower.includes('collateral deposit') ||
    lower.includes('collateral release')
  );
}

function isCompensationMemo(memo: string): boolean {
  return memo.trim().toLowerCase().includes('compensation from case');
}

function isPenaltyMemo(memo: string): boolean {
  return memo.trim().toLowerCase().includes('platform penalty from case');
}

function isEscrowHoldMemo(memo: string, balanceBucket: string): boolean {
  const lower = memo.trim().toLowerCase();
  return lower.includes('escrow hold') || (balanceBucket === 'Held' && lower.includes('escrow'));
}

function translateMemo(memo: string, balanceBucket: string, lang: 'ar' | 'en'): string {
  const m = memo.trim();
  const lower = m.toLowerCase();
  const caseRef = extractCaseReference(m);

  if (
    lower.includes('security deposit funding') ||
    lower.includes('security deposit self') ||
    lower.includes('collateral deposit') ||
    lower.includes('self-deposit')
  ) {
    return lang === 'ar' ? 'تحويل من المحفظة إلى الوديعة' : 'Transfer from wallet to deposit';
  }
  if (
    lower.includes('security deposit release') ||
    lower.includes('collateral release') ||
    lower.includes('self-refund')
  ) {
    return lang === 'ar' ? 'تحويل من الوديعة إلى المحفظة' : 'Transfer from deposit to wallet';
  }
  if (lower.includes('collateral slash') || lower.includes('security deposit slash')) {
    return lang === 'ar'
      ? caseRef
        ? `خصم من وديعة الالتزام (${caseRef})`
        : 'خصم من وديعة الالتزام'
      : caseRef
        ? `Security deposit deduction (${caseRef})`
        : 'Security deposit deduction';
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
  if (lower.includes('platform penalty from case')) {
    return lang === 'ar'
      ? caseRef
        ? `جزاء منصة (${caseRef})`
        : 'جزاء منصة'
      : caseRef
        ? `Platform penalty (${caseRef})`
        : 'Platform penalty';
  }
  if (lower.includes('approved wallet top-up')) {
    return lang === 'ar' ? 'شحن محفظة معتمد' : 'Approved wallet top-up';
  }
  if (lower.includes('dev opening balance')) {
    return lang === 'ar' ? 'رصيد افتتاحي' : 'Opening balance';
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
  if (balanceBucket === 'SecurityDeposit') {
    return lang === 'ar' ? 'حركة وديعة الالتزام' : 'Security deposit transaction';
  }
  return m || (lang === 'ar' ? 'حركة مالية' : 'Wallet transaction');
}

/**
 * Converts internal double-entry wallet ledger lines into plain-language
 * customer statement rows (hides mirror duplicates so every logical event appears once).
 * Marks internal Wallet <-> Security Deposit moves as neutral transfers so the UI
 * never implies new income with a green "+" sign, and never displays escrow holds as received funds.
 */
export function buildCustomerLedgerRows(
  entries: LedgerEntryDto[],
  lang: 'ar' | 'en',
): CustomerLedgerDisplayRow[] {
  const hiddenMirrorIds = new Set<string>();
  const availSeqs = new Set<number>();
  const depositSeqs = new Set<number>();

  for (const e of entries) {
    if (e.balanceBucket === 'Available') availSeqs.add(e.ledgerSequence);
    if (e.balanceBucket === 'SecurityDeposit') depositSeqs.add(e.ledgerSequence);
  }

  for (const e of entries) {
    // Hide mirror Held line when paired with Available in the same commit.
    if (e.balanceBucket === 'Held' && availSeqs.has(e.ledgerSequence)) {
      hiddenMirrorIds.add(e.ledgerEntryId);
    }
    // Hide mirror Available line when paired with SecurityDeposit self-transfer in the same commit.
    if (e.balanceBucket === 'Available' && depositSeqs.has(e.ledgerSequence)) {
      hiddenMirrorIds.add(e.ledgerEntryId);
    }
  }

  return entries
    .filter((e) => !hiddenMirrorIds.has(e.ledgerEntryId))
    .map((entry) => {
      const memo = entry.entryMemo || entry.accountName;
      const isSecurityDeposit = entry.balanceBucket === 'SecurityDeposit';
      const isInternalTransfer = isInternalDepositTransfer(memo);
      const isCompensation = entry.balanceBucket === 'Available' && entry.entrySide === 'Credit' && isCompensationMemo(memo);
      const isPenalty = isPenaltyMemo(memo);
      const isEscrowHold = isEscrowHoldMemo(memo, entry.balanceBucket);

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

      const title = translateMemo(memo, entry.balanceBucket, lang);
      const rawCredit = entry.entrySide === 'Credit';
      // Escrow holds are NEVER displayed as received income.
      const isCredit = isEscrowHold ? false : rawCredit;

      const tone: CustomerLedgerDisplayRow['tone'] = isInternalTransfer
        ? 'neutral'
        : isEscrowHold || isPenalty || entry.balanceBucket === 'Held'
          ? 'warning'
          : isSecurityDeposit
            ? isCredit
              ? 'neutral'
              : 'warning'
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
        isPenalty,
        caseReference: extractCaseReference(entry.entryMemo ?? ''),
        ledgerSequence: entry.ledgerSequence,
      };
    });
}
