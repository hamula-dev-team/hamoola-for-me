import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../../shared/i18n/index.ts';
import type {
  FinancialProviderDto,
  PlatformFinancialAccountDto,
} from '../../types/providers.types.ts';
import { ProviderTreasuryCard } from '../ProviderTreasuryCard.tsx';

const sampleProvider: FinancialProviderDto = {
  providerId: 'prov-1',
  providerCode: 'AL_KURAIMI_BANK',
  providerCategory: 'Bank',
  countryIso2: 'YE',
  nameAr: 'بنك الكريمي الإسلامي',
  nameEn: 'Al-Kuraimi Bank',
  logoUrl: 'codava:kuraimi',
  supportedCurrencies: ['YER', 'SAR', 'USD'],
  supportsManualReceiptTopup: true,
  supportsApiTopup: false,
  supportsManualPayout: true,
  supportsApiPayout: false,
  isApiEnabled: false,
  sortOrder: 1,
  isActive: true,
};

const yerAccount: PlatformFinancialAccountDto = {
  platformAccountId: 'acc-yer',
  financialProviderId: 'prov-1',
  linkedLedgerAccountId: 'la-1',
  linkedLedgerAccountCode: 'SYS:PLAT:AL_KURAIMI_BANK:DEV01',
  currencyCode: 'YER',
  identifierType: 'BankAccountNumber',
  accountDisplayNameAr: 'حساب خزينة حمولة — الكريمي (ريال يمني)',
  accountDisplayNameEn: 'Hamoula Treasury — Kuraimi (YER)',
  accountHolderName: 'شركة حمولة للخدمات اللوجستية',
  accountNumberOrIdentifier: '3001234567',
  branchOrRoutingNotes: null,
  isAllowedForTopup: true,
  isAllowedForPayoutSource: true,
  dailyCollectionLimit: 50000000,
  ledgerBalance: 250000,
  todayCollectionTotal: 0,
  sortOrder: 1,
  isActive: true,
};

describe('ProviderTreasuryCard', () => {
  it('renders configured currency account details and add buttons for missing currencies', () => {
    const onAdd = vi.fn();
    const map = new Map<string, PlatformFinancialAccountDto>([['YER', yerAccount]]);

    render(
      <MemoryRouter>
        <I18nextProvider i18n={i18n}>
          <ProviderTreasuryCard
            provider={sampleProvider}
            currencySlots={['YER', 'SAR', 'USD']}
            accountsByCurrency={map}
            isArabic
            activePlatformTopupCount={2}
            togglingId={null}
            onAddAccount={onAdd}
            onEditAccount={vi.fn()}
            onToggleAccount={vi.fn()}
          />
        </I18nextProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('3001234567')).toBeTruthy();
    expect(screen.getByTitle('SYS:PLAT:AL_KURAIMI_BANK:DEV01')).toBeTruthy();

    const addSar = screen.getByRole('button', { name: /SAR/i });
    fireEvent.click(addSar);
    expect(onAdd).toHaveBeenCalledWith('prov-1', 'SAR');

    expect(screen.getByRole('button', { name: /USD/i })).toBeTruthy();
  });
});
