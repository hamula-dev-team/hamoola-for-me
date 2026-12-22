import { expect, test } from '@playwright/test';

test.describe('Collapsible Mini-Sidebar on Hover with Pin Lock', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hamoola.adminweb.activeRole', 'SuperAdmin');
      window.localStorage.setItem('hamoola.adminweb.lang', 'ar');
      window.localStorage.setItem('hamoola.adminweb.theme', 'dark');
    });
  });

  test('expands as overlay on hover with zero layout shift, pins cleanly, and persists across reload', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/catalogs/geography');
    await page.evaluate(() => {
      window.localStorage.setItem('hamoola.adminweb.sidebarPinned', 'false');
    });
    await page.reload();
    await page.waitForLoadState('networkidle');

    const sidebar = page.getByTestId('desktop-sidebar');
    const workspace = page.getByTestId('admin-main-workspace');
    const tabsBar = page.getByRole('tablist').first();

    await expect(tabsBar).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(sidebar).toHaveAttribute('data-pinned', 'false');
    await expect(sidebar).toHaveAttribute('data-expanded', 'false');

    // Mini mode width = 72px, pin button and labels hidden
    const miniBox = await sidebar.boundingBox();
    expect(Math.round(miniBox?.width ?? 0)).toBe(72);
    await expect(page.getByTestId('sidebar-pin-toggle')).toBeHidden();
    await expect(sidebar.getByText('إدارة الجغرافيا والمواقع')).toBeHidden();

    const workspaceBeforeHover = await workspace.evaluate((el) =>
      window.getComputedStyle(el).paddingInlineStart,
    );
    const tabsBeforeHover = await tabsBar.boundingBox();
    const mainBeforeHover = await page.locator('main').boundingBox();
    expect(workspaceBeforeHover).toBe('72px');

    // Hovering over mini sidebar expands to 260px overlay without shifting page content
    await sidebar.hover({ position: { x: 36, y: 120 } });
    await page.waitForTimeout(350);

    await expect(sidebar).toHaveAttribute('data-expanded', 'true');
    const expandedOverlayBox = await sidebar.boundingBox();
    expect(Math.round(expandedOverlayBox?.width ?? 0)).toBe(260);
    await expect(page.getByTestId('sidebar-pin-toggle')).toBeVisible();
    await expect(sidebar.getByText('إدارة الجغرافيا والمواقع')).toBeVisible();
    await expect(sidebar.getByText('الدليل الجغرافي')).toHaveCount(0);

    const workspaceDuringHover = await workspace.evaluate((el) =>
      window.getComputedStyle(el).paddingInlineStart,
    );
    const tabsDuringHover = await tabsBar.boundingBox();
    const mainDuringHover = await page.locator('main').boundingBox();
    expect(workspaceDuringHover).toBe('72px');
    expect(Math.round(tabsDuringHover?.x ?? 0)).toBe(
      Math.round(tabsBeforeHover?.x ?? -1),
    );
    expect(Math.round(mainDuringHover?.width ?? 0)).toBe(
      Math.round(mainBeforeHover?.width ?? -1),
    );

    // Pinning switches to push layout, keeps expanded after mouse leaves, and persists in localStorage
    await page.getByTestId('sidebar-pin-toggle').click();
    await page.mouse.move(700, 300);
    await page.waitForTimeout(350);

    await expect(sidebar).toHaveAttribute('data-pinned', 'true');
    await expect(sidebar).toHaveAttribute('data-expanded', 'true');
    const pinnedBox = await sidebar.boundingBox();
    expect(Math.round(pinnedBox?.width ?? 0)).toBe(260);

    const workspaceWhenPinned = await workspace.evaluate((el) =>
      window.getComputedStyle(el).paddingInlineStart,
    );
    const mainWhenPinned = await page.locator('main').boundingBox();
    expect(workspaceWhenPinned).toBe('260px');
    expect(Math.round(mainWhenPinned?.width ?? 0)).toBeLessThan(
      Math.round(mainBeforeHover?.width ?? 0),
    );

    const persisted = await page.evaluate(() =>
      window.localStorage.getItem('hamoola.adminweb.sidebarPinned'),
    );
    expect(persisted).toBe('true');

    // Reload keeps pinned state
    await page.reload();
    await expect(sidebar).toHaveAttribute('data-pinned', 'true');
    const reloadedBox = await sidebar.boundingBox();
    expect(Math.round(reloadedBox?.width ?? 0)).toBe(260);

    // Unpinning restores hover-only mini sidebar cleanly
    await page.getByTestId('sidebar-pin-toggle').click();
    await page.mouse.move(700, 300);
    await page.waitForTimeout(350);
    await expect(sidebar).toHaveAttribute('data-pinned', 'false');
    await expect(sidebar).toHaveAttribute('data-expanded', 'false');
    const collapsedAgainBox = await sidebar.boundingBox();
    expect(Math.round(collapsedAgainBox?.width ?? 0)).toBe(72);

    expect(errors).toEqual([]);
  });
});
