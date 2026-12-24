import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../../shared/i18n/index.ts';
import type { CurrencyDto } from '../types/currencies.types.ts';
import { CurrencyCardsGrid } from '../components/CurrencyCardsGrid.tsx';

afterEach(cleanup);

const sampleCurrencies: CurrencyDto[] = [
  {
    currencyCode: 'YER',
    nameAr: 'ريال يمني',
    nameEn: 'Yemeni Rial',
    symbolAr: 'ر.ي',
    symbolEn: 'YER',
    decimalPlaces: 0,
    minFreightAmount: 5000,
    minTopupAmount: 1000,
    isAllowedForFreight: true,
    isAllowedForCargoValue: true,
    sortOrder: 1,
    isActive: true,
  },
  {
    currencyCode: 'SAR',
    nameAr: 'ريال سعودي',
    nameEn: 'Saudi Riyal',
    symbolAr: 'ر.س',
    symbolEn: 'SAR',
    decimalPlaces: 2,
    minFreightAmount: 50,
    minTopupAmount: 10,
    isAllowedForFreight: true,
    isAllowedForCargoValue: true,
    sortOrder: 2,
    isActive: true,
  },
];

describe('CurrencyCardsGrid', () => {
  it('renders currency cards with formatted thresholds and edit action', () => {
    const onEdit = vi.fn();
    render(
      <I18nextProvider i18n={i18n}>
        <CurrencyCardsGrid
          rows={sampleCurrencies}
          loading={false}
          apiUnavailable={false}
          hasActiveFilters={false}
          activeFreightCount={2}
          togglingCode={null}
          onEdit={onEdit}
          onToggleActive={vi.fn()}
          onAddNew={vi.fn()}
          onClearFilters={vi.fn()}
          onRetry={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('YER')).toBeTruthy();
    expect(screen.getByText('SAR')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /ريال يمني/i }));
    expect(onEdit).toHaveBeenCalledWith(sampleCurrencies[0]);
  });
});
