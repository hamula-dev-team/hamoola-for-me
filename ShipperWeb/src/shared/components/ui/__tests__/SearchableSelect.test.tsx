// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchableSelect } from '../SearchableSelect.tsx';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);

function Example({ disabled = false }: { disabled?: boolean }) {
  const [value, setValue] = useState('');
  return (
    <>
      <label htmlFor="district">المديرية</label>
      <SearchableSelect id="district" value={value} onValueChange={setValue}
        emptyPrompt="ابحث عن المديرية" disabled={disabled}>
        <option value="">بدون تحديد</option>
        <option value="1">الثورة</option>
        <option value="2">المعلا</option>
      </SearchableSelect>
    </>
  );
}

describe('SearchableSelect', () => {
  it('filters Arabic options and selects with the keyboard', () => {
    render(<Example />);
    const input = screen.getByRole('combobox', { name: 'المديرية' });
    expect(input.getAttribute('placeholder')).toBe('ابحث عن المديرية');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'الثوره' } });
    expect(screen.getByRole('option', { name: 'الثورة' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'المعلا' })).toBeNull();
    fireEvent.change(input, { target: { value: 'الثّورة' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect((input as HTMLInputElement).value).toBe('الثورة');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows no results, closes on Escape, and allows clearing', () => {
    render(<Example />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'missing' } });
    expect(screen.getByText('select.noResults')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(input);
    fireEvent.click(screen.getByRole('option', { name: 'المعلا' }));
    fireEvent.click(input);
    fireEvent.click(screen.getByRole('option', { name: 'بدون تحديد' }));
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('keeps disabled fields closed', () => {
    render(<Example disabled />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    expect(input.disabled).toBe(true);
    fireEvent.click(input);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('does not reset dependent fields when the current option is selected again', () => {
    const onValueChange = vi.fn();
    render(
      <SearchableSelect value="1" onValueChange={onValueChange}>
        <option value="1">الثورة</option>
        <option value="2">المعلا</option>
      </SearchableSelect>,
    );
    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'الثورة' }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
