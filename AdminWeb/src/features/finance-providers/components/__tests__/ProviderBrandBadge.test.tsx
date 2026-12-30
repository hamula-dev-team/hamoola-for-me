import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../../../shared/i18n/index.ts';
import {
  extractCodavaSlug,
  resolveCodavaSlug,
} from '../../../../shared/components/icons/paymentBrandResolver.ts';
import { validateProviderForm } from '../../schemas/providersValidation.ts';
import { ProviderBrandBadge } from '../ProviderBrandBadge.tsx';

afterEach(cleanup);

describe('Codava Payment Icons integration', () => {
  it('resolves explicit codava:<slug> logoUrl and seeded providerCode fallbacks', () => {
    expect(extractCodavaSlug('codava:jaib')).toBe('jaib');
    expect(extractCodavaSlug('https://example.com/logo.png')).toBeNull();
    expect(resolveCodavaSlug('AL_KURAIMI_BANK', null)).toBe(
      'al-kuraimi-islamic-microfinance-bank',
    );
    expect(resolveCodavaSlug('UNKNOWN_BANK', 'codava:floosak')).toBe('floosak');
  });

  it('renders self-hosted /payment-icons image for known Yemeni provider', () => {
    render(
      <ProviderBrandBadge
        providerCode="JAIB_WALLET"
        category="MobileEWallet"
        logoUrl="codava:jaib"
        alt="محفظة جيب"
      />,
    );
    const img = screen.getByRole('img', { name: 'محفظة جيب' });
    expect(img.getAttribute('data-payment-icon')).toBe('jaib');
    expect(img.getAttribute('src')).toContain('/payment-icons/');
  });

  it('falls back to monogram badge when provider has no codava slug or URL', () => {
    render(
      <ProviderBrandBadge
        providerCode="CUSTOM_LOCAL"
        category="Bank"
        logoUrl={null}
        alt="Custom Bank"
      />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('CU')).toBeTruthy();
  });

  it('validates codava:<slug> and rejects invalid logoUrl schemes', () => {
    const base = {
      providerCode: 'TEST_WALLET',
      providerCategory: 'MobileEWallet' as const,
      countryIso2: 'YE',
      nameAr: 'محفظة اختبار',
      nameEn: 'Test Wallet',
      logoUrl: 'codava:jawali',
      supportedCurrencies: ['YER'],
      supportsManualReceiptTopup: true,
      supportsApiTopup: false,
      supportsManualPayout: true,
      supportsApiPayout: false,
      isApiEnabled: false,
      sortOrder: 1,
      isActive: true,
    };

    expect(validateProviderForm(base, undefined)).toBeNull();
    expect(
      validateProviderForm({ ...base, logoUrl: 'javascript:alert(1)' }, undefined),
    ).toEqual({
      field: 'logoUrl',
      messageKey: 'validation.logoUrlInvalid',
    });
  });
});
