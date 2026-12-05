import { expect, test } from '@playwright/test'

test.describe('Operations dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/preview/dashboard')
  })

  test('shows no development or sample-data language on the dashboard', async ({ page }) => {
    const bodyText = await page.locator('body').innerText()
    expect(bodyText).not.toMatch(/Mock|محاكاة|تجريبي|تطويري|مواقع افتراضية|تخطيطي/i)
    expect(bodyText).not.toMatch(/موثق ومعتمد|مكتب نقل معتمد/)
    expect(bodyText).not.toMatch(/HML-\d+|الحديدة|صنعاء|عدن|تعز/)
    await expect(page.getByRole('button', { name: 'إنشاء حمولة' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'إنشاء حمولة في حمولاتي' })).toHaveCount(0)
  })

  test('uses unavailable states instead of mock operational counts and records', async ({ page }) => {
    const summaryValues = page.getByTestId('dashboard-summary-value')
    const kpiValues = page.getByTestId('dashboard-kpi-value')
    await expect(summaryValues).toHaveCount(3)
    await expect(kpiValues).toHaveCount(4)

    for (const value of await summaryValues.all()) await expect(value).toHaveText('—')
    for (const value of await kpiValues.all()) await expect(value).toHaveText('—')
    await expect(page.getByTestId('dashboard-data-unavailable')).toHaveText('البيانات غير متاحة')
    await expect(page.getByTestId('attention-data-state')).toHaveText('البيانات غير متاحة')
    await expect(page.getByTestId('recent-loads-data-state')).toHaveText('البيانات غير متاحة')
    await expect(page.getByTestId('sidebar-count-badge')).toHaveCount(0)
    await expect(page.getByTestId('header-unread-count')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'تحديث المؤشرات' })).toHaveCount(0)
  })

  test('keeps the operations map area clean and links to the full map', async ({ page }) => {
    const mapPanel = page.getByRole('region', { name: 'خريطة العمليات' })
    await expect(mapPanel.getByTestId('dashboard-map-empty')).toContainText('لا توجد رحلات لعرضها حاليًا.')
    await expect(mapPanel.getByRole('button', { name: 'فتح الخريطة' })).toBeVisible()
    await expect(mapPanel.getByText(/HML-|الحديدة|صنعاء|عدن|تعز/)).toHaveCount(0)
    await expect(mapPanel.locator('svg text')).toHaveCount(0)

    await mapPanel.getByRole('button', { name: 'فتح الخريطة' }).click()
    await expect(page).toHaveURL(/\/preview\/map$/)
  })

  test('keeps quick actions and navigation working', async ({ page }) => {
    await page.getByRole('button', { name: 'بحث سريع' }).click()
    await expect(page.getByRole('searchbox').first()).toBeFocused()

    await page.goto('/preview/dashboard')
    await page.getByRole('button', { name: 'استعراض السوق' }).click()
    await expect(page).toHaveURL(/\/preview\/loads\/market$/)

    await page.goto('/preview/dashboard')
    await page.getByRole('button', { name: 'إنشاء حمولة' }).click()
    await expect(page).toHaveURL(/\/preview\/loads\/mine$/)
  })

  test('fits mobile, tablet, and desktop while keeping the shared shell available', async ({ page }) => {
    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/preview/dashboard')
      await expect(page.getByRole('heading', { name: 'لوحة العمليات' }).first()).toBeVisible()
      await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).resolves.toBeTruthy()
      await expect(page.getByRole('button', { name: 'بحث سريع' })).toBeVisible()
      await expect(page.locator('header button[aria-label="الإشعارات"]')).toBeVisible()
      if (width < 1024) {
        await page.getByRole('button', { name: 'فتح القائمة' }).click()
      }
      await expect(page.getByRole('link', { name: /سوق الحمولات/ }).first()).toBeVisible()
    }
  })
})
