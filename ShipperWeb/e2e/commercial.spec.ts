import { expect, test } from '@playwright/test'

test.describe('Commercial Web Portal & PWA', () => {
  test('renders clean real login, registration navigation, PWA manifest, and mobile responsiveness without mock badges', async ({
    page,
  }) => {
    await page.goto('/auth/login')
    await expect(page.getByRole('heading', { name: 'دخول المنشأة التجارية' })).toBeVisible()
    await expect(page.getByText(/Prototype|محاكاة|تجريبي/)).toHaveCount(0)

    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(manifestHref).toBeTruthy()

    await expect(page.locator('#commercial-phone')).toBeVisible()
    await expect(page.locator('#commercial-password')).toBeVisible()
    await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible()

    // Navigate to register and verify 3-step UI
    await page.getByRole('link', { name: 'إنشاء حساب' }).click()
    await expect(page).toHaveURL(/\/auth\/register$/)
    await expect(page.getByRole('heading', { name: 'حساب منشأة تجارية' })).toBeVisible()

    // Navigate to forgot password
    await page.goto('/auth/forgot-password')
    await expect(page.getByRole('heading', { name: 'استعادة كلمة المرور' })).toBeVisible()

    // Responsive check at mobile width
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).resolves.toBeTruthy()
  })
})
