import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../../../shared/i18n/index.ts';
import {
  formatLedgerEntryTitle,
  type LedgerCommitDto,
  type LedgerEntryDto,
  type WalletRecordDto,
} from '../../types/ledgerSagas.types.ts';
import { LedgerWalletsCardsGrid } from '../LedgerWalletsCardsGrid.tsx';

const sampleCommit: LedgerCommitDto = {
  ledgerCommitId: '11111111-2222-3333-4444-555555555555',
  commitReference: 'LC-261225-00000156',
  sourceOperationType: 'WalletTopUpRequest',
  sourceOperationId: '01a2aaab-0000-0000-0000-000000000001',
  sourceOperationCode: 'TOP-01A2AA',
  commitType: 'WalletTopUp',
  currencyCode: 'YER',
  totalDebitAmount: 80000,
  totalCreditAmount: 80000,
  postedSequence: 156,
  createdByActorUserId: '99999999-0000-0000-0000-000000000001',
  postedAtUtc: '2026-12-25T00:51:10Z',
  affectedOwnerAccountId: '20000000-0000-0000-0000-000000000102',
  affectedOwnerDisplayName: 'سالم عبدالله حسين اليافعي',
  affectedOwnerRoleLabel: 'TRANSPORT_PARTNER',
  providerCode: 'AL_KURAIMI_BANK',
  providerCategory: 'Bank',
  providerNameAr: 'بنك الكريمي الإسلامي',
  providerNameEn: 'Al-Kuraimi Bank',
  providerLogoUrl: 'codava:al-kuraimi-islamic-microfinance-bank',
};

const sampleWallet: WalletRecordDto = {
  walletId: '77777777-7777-7777-7777-777777777777',
  ownerAccountId: '20000000-0000-0000-0000-000000000102',
  ownerDisplayName: 'سالم عبدالله حسين اليافعي',
  ownerRoleLabel: 'TRANSPORT_PARTNER',
  currencyCode: 'YER',
  availableBalance: 305000,
  heldBalance: 0,
  walletStatus: 'Active',
  lastAppliedLedgerSequence: 160,
  concurrencyVersion: 4,
  balanceUpdatedAtUtc: '2026-12-25T01:00:00Z',
};

describe('LedgerWalletsCardsGrid', () => {
  it('renders ledger commit card with localized movement, owner, and treasury brand without leaking raw English codes', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <LedgerWalletsCardsGrid
          tab="ledger"
          commits={[sampleCommit]}
          sagas={[]}
          outboxMessages={[]}
          wallets={[]}
          loading={false}
          apiUnavailable={false}
          hasActiveFilters={false}
          decimalsMap={{ YER: 0 }}
          onInspectCommit={vi.fn()}
          onInspectSaga={vi.fn()}
          onInspectOutbox={vi.fn()}
          onInspectWallet={vi.fn()}
          onClearFilters={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('شحن محفظة')).toBeTruthy();
    expect(screen.getByText('سالم عبدالله حسين اليافعي')).toBeTruthy();
    expect(screen.getByText('بنك الكريمي الإسلامي')).toBeTruthy();
    expect(screen.getByText('TOP-01A2AA')).toBeTruthy();
    expect(screen.getByText('80,000 YER')).toBeTruthy();
    expect(screen.queryByText('WalletTopUpRequest')).toBeNull();
    expect(screen.queryByText('TRANSPORT_PARTNER')).toBeNull();
  });

  it('renders wallet reconciliation card with Available & Held balance boxes and localized role', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <LedgerWalletsCardsGrid
          tab="wallets"
          commits={[]}
          sagas={[]}
          outboxMessages={[]}
          wallets={[sampleWallet]}
          loading={false}
          apiUnavailable={false}
          hasActiveFilters={false}
          decimalsMap={{ YER: 0 }}
          onInspectCommit={vi.fn()}
          onInspectSaga={vi.fn()}
          onInspectOutbox={vi.fn()}
          onInspectWallet={vi.fn()}
          onClearFilters={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('305,000 YER')).toBeTruthy();
    expect(screen.getByText('0 YER')).toBeTruthy();
    expect(screen.getByText('إدارة ومطابقة المحفظة')).toBeTruthy();
    expect(screen.queryByText('TRANSPORT_PARTNER')).toBeNull();
  });

  it('formats double-entry ledger account lines into clean Arabic labels without SYS: or WALLET: leaks', () => {
    const treasuryEntry: LedgerEntryDto = {
      ledgerEntryId: 'e1',
      lineNumber: 1,
      ledgerAccountId: 'a1',
      accountCode: 'SYS:PLAT:AL_KURAIMI_BANK:DEV01_YER',
      accountName: 'Platform Account',
      accountType: 'System',
      balanceBucket: 'NotApplicable',
      entrySide: 'Debit',
      amount: 80000,
      currencyCode: 'YER',
      ledgerSequence: 156,
      accountDisplayKey: 'PlatformTreasury',
      treasuryAccountDisplayAr: 'حساب خزينة حمولة — بنك الكريمي (ريال يمني)',
    };

    const walletEntry: LedgerEntryDto = {
      ledgerEntryId: 'e2',
      lineNumber: 2,
      ledgerAccountId: 'a2',
      accountCode: 'WALLET:77777777777777777777777777777777',
      accountName: 'Wallet YER',
      accountType: 'Wallet',
      walletId: '77777777-7777-7777-7777-777777777777',
      balanceBucket: 'Available',
      entrySide: 'Credit',
      amount: 80000,
      currencyCode: 'YER',
      ledgerSequence: 156,
      accountDisplayKey: 'WalletAvailable',
      ownerDisplayName: 'سالم عبدالله حسين اليافعي',
    };

    const treasuryLabel = formatLedgerEntryTitle(
      treasuryEntry,
      null,
      true,
      i18n.t,
    );
    const walletLabel = formatLedgerEntryTitle(
      walletEntry,
      null,
      true,
      i18n.t,
    );

    expect(treasuryLabel).toBe('حساب خزينة حمولة — بنك الكريمي (ريال يمني)');
    expect(treasuryLabel.includes('SYS:')).toBe(false);
    expect(walletLabel).toContain('سالم عبدالله حسين اليافعي');
    expect(walletLabel.includes('WALLET:')).toBe(false);
  });
});
