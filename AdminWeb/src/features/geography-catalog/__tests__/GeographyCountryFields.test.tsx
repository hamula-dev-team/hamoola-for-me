// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeographyCountryAdminLabels, GeographyCountryIdentityFields } from '../components/GeographyCountryFields.tsx';
import type { UnifiedGeoFieldsState } from '../utils/geographyFormModel.ts';

const locale = vi.hoisted(() => ({ language: 'ar' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: locale }),
}));
afterEach(() => { cleanup(); locale.language = 'ar'; });

const form = {
  isoAlpha2: '', isoAlpha3: '', dialCode: '', nameAr: '', nameEn: '',
  primaryRegionLabelAr: 'المحافظة', primaryRegionLabelEn: 'Governorate',
  secondaryRegionLabelAr: 'المديرية', secondaryRegionLabelEn: 'District',
} as UnifiedGeoFieldsState;

describe('country form', () => {
  it.each([['ar', 'المحافظة'], ['en', 'Governorate']])('shows preset names in %s', (language, label) => {
    locale.language = language;
    render(<GeographyCountryAdminLabels form={form} updateField={vi.fn()} />);
    const inputs = screen.getAllByRole('combobox');
    expect((inputs[0] as HTMLInputElement).value).toBe(label);
    fireEvent.focus(inputs[0]);
    expect(screen.getByRole('option', { name: label })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'المحافظة (Governorate)' })).toBeNull();
  });

  it('selects a country through the result button', () => {
    const onSelect = vi.fn();
    render(<GeographyCountryIdentityFields form={form} isCreate updateField={vi.fn()}
      clearErrorFor={vi.fn()} errorFor={() => null} onSelectWorldCountry={onSelect} />);
    const search = screen.getByRole('textbox', { name: 'drawer.countryGlobalSearchLabel' });
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'عمان' } });
    const result = screen.getByRole('button', { name: /عمان/ });
    fireEvent.focus(result);
    fireEvent.click(result);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'OM' }));
  });
});
