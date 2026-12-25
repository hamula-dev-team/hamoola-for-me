import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../../shared/i18n/index.ts';
import { TreasuryAccountsCardsGrid } from '../components/TreasuryAccountsCardsGrid.tsx';
import type { TreasuryAccountMonitorDto } from '../types/treasuryReports.types.ts';

const matchedAccount: TreasuryAccountMonitorDto = {
  platformAccountId: '11111111-1111-1111-1111-111111111111',
  financialProviderId: '80000000-0000-0000-0000-000000000001',
  linkedLedgerAccountId: '22222222-2222-2222-2222-222222222222',
  providerCode: 'AL_KURAIMI_BANK',
  providerCategory: 'Bank',
  providerNameAr: 'بنك الكريمي الإسلامي',
  providerNameEn: 'Al-Kuraimi Bank',
  providerLogoUrl: 'codava:al-kuraimi-islamic-microfinance-bank',
  currencyCode: 'YER',
  identifierType: 'BankAccountNumber',
  accountDisplayNameAr: 'حساب خزينة حمولة — بنك الكريمي',
  accountDisplayNameEn: 'Hamoola Treasury — Kuraimi',
  accountHolderName: 'شركة حمولة للخدمات اللوجستية',
  accountNumberOrIdentifier: '3001234567',
  isAllowedForTopup: true,
  isAllowedForPayoutSource: true,
  isActive: true,
  dailyCollectionLimit: 5000000,
  todayCollectionTotal: 80000,
  currentLedgerBalance: 2150000,
  totalInflowAmount: 2680000,
  totalOutflowAmount: 530000,
  lastReconciliationStatus: 'Matched',
  lastReconciliationVariance: 0,
  lastReconciledAtUtc: '2026-12-25T12:00:00Z',
};

const negativeAccount: TreasuryAccountMonitorDto = {
  ...matchedAccount,
  platformAccountId: '33333333-3333-3333-3333-333333333333',
  providerCode: 'AL_NAJM_EXPRESS',
  providerCategory: 'RemittanceNetwork',
  accountDisplayNameAr: 'خزينة حمولة — شبكة النجم',
  accountNumberOrIdentifier: '9901122',
  currentLedgerBalance: -25000,
  lastReconciliationStatus: null,
};

describe('TreasuryAccountsCardsGrid', () => {
  it('renders elevated treasury monitor cards with brand icons, matched status, and overdraft warning', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <TreasuryAccountsCardsGrid
          accounts={[matchedAccount, negativeAccount]}
          loading={false}
          apiUnavailable={false}
          decimalsMap={{ YER: 0 }}
          onOpenStatement={vi.fn()}
          onOpenReconcile={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('حساب خزينة حمولة — بنك الكريمي')).toBeTruthy();
    expect(screen.getByText('2,150,000 YER')).toBeTruthy();
    expect(screen.getByText('آخر جرد بنكي: متطابق 100%')).toBeTruthy();
    expect(screen.getByText('-25,000 YER')).toBeTruthy();
    expect(screen.getByText(/حساب مكشوف بالسالب/)).toBeTruthy();
  });
});
