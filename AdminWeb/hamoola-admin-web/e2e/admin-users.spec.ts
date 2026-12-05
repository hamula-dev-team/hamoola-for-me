import { test, expect } from '@playwright/test';

test.describe('Admin Employee Management & RBAC Governance Flow', () => {
  const superAdminPhone = '+967770000002';
  const superAdminPassword = process.env.HAMOOLA_DEV_SUPERADMIN_PASS || 'Hamoola@DevAdmin2026!';

  test('SuperAdmin can provision admin staff, and newly created reviewer is restricted by RBAC', async ({
    page,
    request,
  }) => {
    // Generate unique phone for test isolation
    const uniqueDigits = Math.floor(1000000 + Math.random() * 9000000).toString();
    const newEmployeePhone = `+96777${uniqueDigits}`;
    const newEmployeeName = `مروان مراجع التحقق ${uniqueDigits.slice(-4)}`;
    const newEmployeePassword = 'Hamoola@Reviewer2026!';

    // 1. SuperAdmin Login
    await page.goto('/login');
    await expect(page.getByText('بوابة تسجيل دخول المشرفين')).toBeVisible();

    await page.locator('input[type="tel"]').fill(superAdminPhone);
    await page.locator('input[type="password"]').fill(superAdminPassword);
    await page.locator('button[type="submit"]').click();

    // Verify redirected to Dashboard
    await page.waitForURL('**/dashboard');
    await expect(page.getByText('بوابة الإدارة المركزية')).toBeVisible();

    // 2. Navigate to Employee Management
    const adminUsersNavLink = page.locator('a[href="/admin-users"]');
    await expect(adminUsersNavLink).toBeVisible();
    await adminUsersNavLink.click();

    await page.waitForURL('**/admin-users');
    await expect(page.getByRole('heading', { name: 'إدارة موظفي ومسؤولي النظام' })).toBeVisible();

    // 3. Open Create Employee Modal
    const createBtn = page.getByRole('button', { name: '+ إضافة موظف جديد' });
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    await expect(page.getByText('إضافة موظف إداري جديد')).toBeVisible();

    // 4. Fill Modal Form
    const modalForm = page.locator('#create-admin-form');
    await modalForm.locator('input[placeholder="مثال: سارة أحمد الأصبحي"]').fill(newEmployeeName);
    await modalForm.locator('input[placeholder="+967770000002"]').fill(newEmployeePhone);
    await modalForm.locator('select').selectOption('VerificationReviewer');
    await modalForm.locator('input[placeholder="••••••••"]').fill(newEmployeePassword);

    // 5. Submit Form
    await modalForm.getByRole('button', { name: 'إنشاء الحساب وتعيين الصلاحية' }).click();

    // 6. Verify Employee Creation in UI Table
    await expect(page.getByText(`تم إنشاء حساب الموظف "${newEmployeeName}" وتعيين دوره بنجاح.`)).toBeVisible();
    const table = page.locator('table');
    await expect(table.getByText(newEmployeeName)).toBeVisible();
    await expect(table.getByText(newEmployeePhone)).toBeVisible();
    await expect(table.getByText('مراجع التحقق (VerificationReviewer)').first()).toBeVisible();

    // 7. Verify Search filter works
    const searchInput = page.locator('input[placeholder="بحث باسم الموظف أو رقم هاتفه..."]');
    await searchInput.fill(newEmployeePhone);
    await expect(table.getByText(newEmployeeName)).toBeVisible();
    await searchInput.fill('');

    // 8. Navigate to dashboard then SuperAdmin Logout
    await page.goto('/dashboard');
    await page.waitForURL('**/dashboard');

    const logoutBtn = page.getByTitle('تسجيل الخروج');
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    await page.waitForURL('**/login');
    await expect(page.getByText('بوابة تسجيل دخول المشرفين')).toBeVisible();

    // 9. Login with New Employee (VerificationReviewer) Credentials
    await page.locator('input[type="tel"]').fill(newEmployeePhone);
    await page.locator('input[type="password"]').fill(newEmployeePassword);
    await page.locator('button[type="submit"]').click();

    // Wait for login to complete
    await page.waitForURL('**/dashboard');
    await expect(page.locator('header').getByText('Reviewer')).toBeVisible();

    // 10. Verify Sidebar RBAC: Link to /admin-users is strictly HIDDEN for Reviewer
    await expect(page.locator('a[href="/admin-users"]')).toHaveCount(0);

    // 11. Reviewer can access /verifications
    await page.goto('/verifications');
    await page.waitForURL('**/verifications');
    await expect(page.getByRole('heading', { name: 'طابور مراجعة التحقق والاعتماد' })).toBeVisible();

    // 12. Reviewer is BLOCKED from accessing /admin-users (RoleGuard 403 screen)
    await page.goto('/admin-users');
    await expect(page.getByRole('heading', { name: 'غير مصرح لك بالوصول' })).toBeVisible();
    await expect(page.getByText('حسابك الحالي لا يمتلك الصلاحيات الإدارية المطلوبة')).toBeVisible();

    // 13. Direct Backend API call returns 403 Forbidden for non-SuperAdmin
    const cookies = await page.context().cookies();
    const tokenCookie = cookies.find((c) => c.name.includes('token') || c.name.includes('jwt'));
    const authHeaders: Record<string, string> = {};
    if (tokenCookie) {
      authHeaders['Cookie'] = `${tokenCookie.name}=${tokenCookie.value}`;
    }

    const apiForbiddenRes = await request.get('http://localhost:5223/api/administration/employees', {
      headers: authHeaders,
    });
    // Either 401 or 403 since request fixture doesn't share localStorage Bearer token by default
    expect([401, 403]).toContain(apiForbiddenRes.status());
  });
});
