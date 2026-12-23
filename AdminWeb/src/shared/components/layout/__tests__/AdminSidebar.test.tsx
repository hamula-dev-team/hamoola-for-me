import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n/index.ts';
import { AdminSessionProvider } from '../../../auth/adminSession.tsx';
import { ThemeProvider } from '../../../theme/ThemeProvider.tsx';
import { AdminShell } from '../AdminShell.tsx';

function renderShell() {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <AdminSessionProvider>
          <MemoryRouter initialEntries={['/catalogs/geography']}>
            <AdminShell allowedRoles={['Admin', 'SuperAdmin']} breadcrumb={['الرئيسية', 'الجغرافيا']}>
              <div>Workspace Body</div>
            </AdminShell>
          </MemoryRouter>
        </AdminSessionProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

describe('AdminShell Collapsible Mini-Sidebar', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage('ar');
  });

  afterEach(() => {
    cleanup();
  });

  it('starts collapsed at 72px when unpinned, expands on hover without shifting workspace, and adapts mini-mode UI', () => {
    renderShell();
    const aside = screen.getByTestId('desktop-sidebar');
    const workspace = screen.getByTestId('admin-main-workspace');

    expect(aside.getAttribute('data-pinned')).toBe('false');
    expect(aside.getAttribute('data-expanded')).toBe('false');
    expect(aside.style.width).toBe('72px');
    expect(workspace.className).toContain('lg:ps-[72px]');

    // Pin button and nav labels must not appear when collapsed
    expect(screen.queryByTestId('sidebar-pin-toggle')).toBeNull();
    expect(screen.queryByText('التشغيل والبيانات')).toBeNull();
    expect(screen.queryByText('إدارة الجغرافيا والمواقع')).toBeNull();
    expect(screen.queryByText('حمولة')).toBeNull();

    // Hover expands sidebar to 260px overlay while workspace stays lg:ps-[72px] (Zero Layout Shift)
    fireEvent.mouseEnter(aside);
    expect(aside.getAttribute('data-expanded')).toBe('true');
    expect(aside.style.width).toBe('260px');
    expect(workspace.className).toContain('lg:ps-[72px]');

    expect(screen.getByTestId('sidebar-pin-toggle')).toBeTruthy();
    expect(screen.getByText('التشغيل والبيانات')).toBeTruthy();
    expect(screen.getByText('إدارة الجغرافيا والمواقع')).toBeTruthy();
    expect(screen.queryByText('الدليل الجغرافي')).toBeNull();
    expect(screen.queryByText('التغطية والجاهزية')).toBeNull();
    expect(screen.queryByText('مقترحات المواقع')).toBeNull();
    expect(screen.getByText('حمولة')).toBeTruthy();

    // Leaving mouse collapses cleanly again when unpinned
    fireEvent.mouseLeave(aside);
    expect(aside.getAttribute('data-expanded')).toBe('false');
    expect(aside.style.width).toBe('72px');
    expect(screen.queryByTestId('sidebar-pin-toggle')).toBeNull();
  });

  it('persists isPinned in localStorage and locks 260px push layout ignoring mouseLeave', () => {
    renderShell();
    const aside = screen.getByTestId('desktop-sidebar');
    const workspace = screen.getByTestId('admin-main-workspace');

    fireEvent.mouseEnter(aside);
    const pinBtn = screen.getByTestId('sidebar-pin-toggle');
    expect(pinBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(pinBtn);
    expect(aside.getAttribute('data-pinned')).toBe('true');
    expect(aside.getAttribute('data-expanded')).toBe('true');
    expect(aside.style.width).toBe('260px');
    expect(workspace.className).toContain('lg:ps-[260px]');
    expect(window.localStorage.getItem('hamoola.adminweb.sidebarPinned')).toBe('true');

    // Mouse leave must be ignored while pinned
    fireEvent.mouseLeave(aside);
    expect(aside.getAttribute('data-expanded')).toBe('true');
    expect(aside.style.width).toBe('260px');
  });

  it('opens QuickJumpModal and filters navigation screens when clicking the quick search trigger', () => {
    renderShell();
    const aside = screen.getByTestId('desktop-sidebar');

    fireEvent.mouseEnter(aside);
    fireEvent.click(screen.getByTestId('sidebar-quick-jump-trigger'));

    const dialog = screen.getByRole('dialog');
    const searchInput = dialog.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'البضائع' } });
    expect(dialog.textContent).toContain('البضائع والوثائق');
    expect(dialog.textContent).not.toContain('إدارة الجغرافيا والمواقع');
  });
});
