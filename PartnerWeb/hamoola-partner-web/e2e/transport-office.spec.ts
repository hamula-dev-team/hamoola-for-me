import { test, expect } from '@playwright/test';

test.describe('TransportOffice Portal Authentication & Clean Dashboard Check', () => {
  test('Login screen renders cleanly without legacy device challenge OTP UI', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { name: 'دخول مكتب النقل' })).toBeVisible();
    await expect(page.locator('#office-phone')).toBeVisible();
    await expect(page.locator('#office-password')).toBeVisible();
    await expect(page.locator('#reg-device-otp')).toHaveCount(0);
  });

  test('Registration 3-step screen renders without removed DEVICE_OTP step', async ({ page }) => {
    await page.goto('/auth/register');
    await expect(page.locator('input[type="tel"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /إرسال رمز التحقق/ })).toBeVisible();
  });
});
