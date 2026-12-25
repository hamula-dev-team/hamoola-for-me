import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../../../shared/i18n/index.ts';
import type {
  PayoutRequestDto,
  WalletTopUpRequestDto,
} from '../../types/topupsPayouts.types.ts';
import { TopUpsPayoutsCardsGrid } from '../TopUpsPayoutsCardsGrid.tsx';

const sampleTopUp: WalletTopUpRequestDto = {
  topupRequestId: '11111111-1111-1111-1111-111111111111',
  requestCode: 'TOP-111111',
  walletId: '22222222-2222-2222-2222-222222222222',
  ownerAccountId: '20000000-0000-0000-0000-000000000102',
  requestedByActorUserId: '20000000-0000-0000-0000-000000000102',
  ownerDisplayName: 'سالم عبدالله حسين اليافعي',
  ownerRoleLabel: 'TRANSPORT_PARTNER',
  platformFinancialAccountId: '33333333-3333-3333-3333-333333333333',
  platformAccountDisplayAr: 'حساب خزينة حمولة — الكريمي',
  platformAccountDisplayEn: 'Hamoula Treasury — Kuraimi',
  platformAccountIdentifier: '3001234567',
  financialProviderId: '80000000-0000-0000-0000-000000000001',
  providerCode: 'AL_KURAIMI_BANK',
  providerCategory: 'Bank',
  providerNameAr: 'بنك الكريمي الإسلامي',
  providerNameEn: 'Al-Kuraimi Bank',
  providerLogoUrl: 'codava:al-kuraimi-islamic-microfinance-bank',
  topupMethod: 'BankTransfer',
  currencyCode: 'YER',
  amount: 75000,
  externalReferenceNumber: 'KUR-998877',
  topupStatus: 'PendingFinanceReview',
  requestVersion: 1,
  createdAtUtc: new Date().toISOString(),
  updatedAtUtc: new Date().toISOString(),
};

const samplePayout: PayoutRequestDto = {
  payoutRequestId: '44444444-4444-4444-4444-444444444444',
  requestCode: 'PAY-444444',
  walletId: '22222222-2222-2222-2222-222222222222',
  ownerAccountId: '20000000-0000-0000-0000-000000000102',
  requestedByActorUserId: '20000000-0000-0000-0000-000000000102',
  ownerDisplayName: 'سالم عبدالله حسين اليافعي',
  ownerRoleLabel: 'TRANSPORT_PARTNER',
  userFinancialAccountId: '55555555-5555-5555-5555-555555555555',
  userBeneficiaryFullName: 'سالم عبدالله حسين اليافعي',
  userAccountIdentifier: '777100002',
  userIdentifierType: 'WalletMobileNumber',
  financialProviderId: '80000000-0000-0000-0000-000000000004',
  providerCode: 'JAIB_WALLET',
  providerCategory: 'MobileEWallet',
  providerNameAr: 'محفظة جيب',
  providerNameEn: 'Jaib Wallet',
  providerLogoUrl: 'codava:jaib',
  payoutMethod: 'WalletTransfer',
  currencyCode: 'YER',
  requestedAmount: 25000,
  providerFeeAmount: 500,
  netDisbursementAmount: 24500,
  payoutStatus: 'PendingFinanceReview',
  holdLedgerCommitId: '66666666-6666-6666-6666-666666666666',
  requestVersion: 1,
  createdAtUtc: new Date().toISOString(),
  updatedAtUtc: new Date().toISOString(),
};

describe('TopUpsPayoutsCardsGrid', () => {
  it('renders localized top-up card without leaking raw English role codes', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <TopUpsPayoutsCardsGrid
          tab="topups"
          topups={[sampleTopUp]}
          payouts={[]}
          loading={false}
          apiUnavailable={false}
          hasActiveFilters={false}
          topupSlaMinutes={60}
          payoutSlaMinutes={120}
          decimalsMap={{ YER: 0 }}
          onInspectTopUp={vi.fn()}
          onInspectPayout={vi.fn()}
          onClearFilters={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('بنك الكريمي الإسلامي')).toBeTruthy();
    expect(screen.getByText('KUR-998877')).toBeTruthy();
    expect(screen.queryByText('TRANSPORT_PARTNER')).toBeNull();
  });

  it('renders payout card with net disbursement and beneficiary identifier', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <TopUpsPayoutsCardsGrid
          tab="payouts"
          topups={[]}
          payouts={[samplePayout]}
          loading={false}
          apiUnavailable={false}
          hasActiveFilters={false}
          topupSlaMinutes={60}
          payoutSlaMinutes={120}
          decimalsMap={{ YER: 0 }}
          onInspectTopUp={vi.fn()}
          onInspectPayout={vi.fn()}
          onClearFilters={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('محفظة جيب')).toBeTruthy();
    expect(screen.getByText('24,500 YER')).toBeTruthy();
    expect(screen.getByText('777100002')).toBeTruthy();
  });
});
