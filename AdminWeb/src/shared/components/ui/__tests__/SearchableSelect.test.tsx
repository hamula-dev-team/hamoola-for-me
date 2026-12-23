// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchableSelect } from '../SearchableSelect.tsx';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);

function Example() {
  const [value, setValue] = useState('');
  return (
    <div data-testid="clipped" style={{ overflow: 'hidden' }}>
      <label htmlFor="district">المديرية</label>
      <SearchableSelect id="district" value={value} onValueChange={setValue}>
        <option value="">بدون تحديد</option>
        <option value="1">الثورة</option>
        <option value="2">المعلا</option>
      </SearchableSelect>
    </div>
  );
}

describe('SearchableSelect', () => {
  it('filters Arabic labels and selects with the keyboard outside the clipped container', () => {
    render(<Example />);
    const input = screen.getByRole('combobox', { name: 'المديرية' });
    fireEvent.focus(input);
    expect(screen.getByTestId('clipped').contains(screen.getByRole('listbox'))).toBe(false);
    fireEvent.change(input, { target: { value: 'الثوره' } });
    expect(screen.queryByRole('option', { name: 'المعلا' })).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect((input as HTMLInputElement).value).toBe('الثورة');
  });

  it('shows an empty result and closes on Escape', () => {
    render(<Example />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'missing' } });
    expect(screen.getByText('select.noResults')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('does not report a change when the current value is selected again', () => {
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
