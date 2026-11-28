import { expect, test } from '@playwright/test'

test.describe('Private loads workspace', () => {
  test('separates the tabs and reports the unavailable data source without exposing fixture records', async ({ page }) => {
    await page.goto('/preview/loads/private?tab=assigned')

    const workspace = page.getByTestId('private-loads-page')
    await expect(workspace).toBeVisible()
    await expect(workspace.getByRole('heading', { name: 'الحمولات الخاصة' })).toBeVisible()
    await expect(workspace.getByText('الحمولات الموجهة إلى المكتب أو التي يوجهها المكتب إلى سائق محدد')).toBeVisible()

    const incomingTab = workspace.getByRole('tab', { name: 'الواردة' })
    const outgoingTab = workspace.getByRole('tab', { name: 'الصادرة' })
    await expect(incomingTab).toHaveAttribute('aria-selected', 'true')
    await expect(workspace.getByTestId('private-loads-unavailable')).toBeVisible()
    await expect(workspace.getByText(/لا يوجد مصدر بيانات تشغيلي موصول/)).toBeVisible()
    await expect(workspace.getByText(/لا توجد حمولات/)).toHaveCount(0)
    await expect(workspace.getByText(/محاكاة|بيانات تجريبية|أولية/)).toHaveCount(0)
    await expect(workspace.getByText(/REQ-IN-|DRV-REQ-|OPR-/)).toHaveCount(0)
    await expect(workspace.getByText(/AllOffices|AllDrivers/)).toHaveCount(0)

    await expect(workspace.getByTestId('private-loads-search')).toBeDisabled()
    await expect(workspace.getByRole('combobox', { name: 'تصفية حسب الحالة' })).toBeDisabled()
    await expect(workspace.getByRole('combobox', { name: 'تصفية حسب المدينة' })).toBeDisabled()
    await expect(workspace.getByTestId('private-loads-received-date')).toBeDisabled()
    await expect(workspace.getByRole('button', { name: /قبول|اعتذار|إرسال|اتفاق|إسناد/ })).toHaveCount(0)

    await outgoingTab.click()
    await expect(page).toHaveURL(/tab=outgoing/)
    await expect(outgoingTab).toHaveAttribute('aria-selected', 'true')
    await expect(workspace.getByTestId('private-loads-driver-filter')).toBeDisabled()
    await expect(workspace.getByTestId('private-loads-network-filter')).toBeDisabled()
    await expect(workspace.getByTestId('private-loads-sent-date')).toBeDisabled()
    await expect(workspace.getByTestId('private-loads-received-date')).toHaveCount(0)

    await incomingTab.click()
    await expect(page).toHaveURL(/tab=incoming/)
    await expect(incomingTab).toHaveAttribute('aria-selected', 'true')
  })

  test('keeps the private page responsive and preserves adjacent routes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/preview/loads/private?tab=outgoing')

    const workspace = page.getByTestId('private-loads-page')
    await expect(workspace.getByRole('tab', { name: 'الصادرة' })).toHaveAttribute('aria-selected', 'true')
    await expect(workspace.getByTestId('private-loads-unavailable')).toBeVisible()
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).resolves.toBeTruthy()

    await workspace.getByRole('tab', { name: 'الواردة' }).click()
    await expect(workspace.getByTestId('private-loads-received-date')).toBeVisible()
    await workspace.getByRole('tab', { name: 'الصادرة' }).click()
    await expect(workspace.getByTestId('private-loads-driver-filter')).toBeVisible()

    await page.goto('/preview/loads/market')
    await expect(page.getByRole('heading', { name: 'سوق الحمولات' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'قائمة الحمولات' })).toBeVisible()
    await expect(page.getByRole('button', { name: /عرض التفاصيل/ }).first()).toBeVisible()

    await page.goto('/preview/loads/mine')
    await expect(page.getByRole('tab', { name: /عمليات النقل المسندة/ })).toBeVisible()
  })

  test('opens the selected incoming cargo in a right-side drawer and preserves the filtered list', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')

    const workspace = page.getByTestId('private-loads-page')
    const query = workspace.getByTestId('private-loads-search')
    const status = workspace.getByRole('combobox', { name: 'تصفية حسب الحالة' })
    await query.fill('صنعاء')
    await status.selectOption('AwaitingOfficeResponse')
    await expect(workspace.getByRole('table').locator('tbody tr')).toHaveCount(8)

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const selectedAction = workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' })
    await selectedAction.click()

    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole('heading', { name: 'حمولة مواد إنشائية 8' })).toBeVisible()
    await expect(drawer.locator('header').getByText('CARGO-TEST-008', { exact: true })).toBeVisible()
    await expect(drawer.getByTestId('private-load-details-body').getByText('CARGO-TEST-008', { exact: true })).toHaveCount(0)
    await expect(drawer.getByText('منشأة اختبار 8')).toBeVisible()
    await expect(drawer.getByText('منطقة التحميل 8')).toBeVisible()
    await expect(drawer.getByText('منطقة التسليم 8')).toBeVisible()
    await expect(drawer.getByRole('heading', { name: 'المواعيد' })).toBeVisible()
    await expect(drawer.getByRole('heading', { name: 'متطلبات النقل' })).toBeVisible()
    await expect(drawer.getByText('تعليمات النقل 8.pdf')).toBeVisible()
    const cargoImage = drawer.getByRole('img', { name: 'صورة الحمولة 8.webp' })
    await expect(cargoImage).toBeVisible()
    await expect(cargoImage).toHaveJSProperty('naturalWidth', 320)
    await expect(drawer.getByRole('link', { name: 'فتح المرفق' })).toHaveAttribute('href', /^data:application\/pdf/)

    const drawerText = await drawer.innerText()
    expect(drawerText).not.toContain('request-test-8')
    expect(drawerText).not.toContain('publication-test-8')
    expect(drawerText).not.toContain('response-test-8')
    expect(drawerText).not.toContain('cargo-domain-8')
    expect(drawerText).not.toContain('99,999')
    expect(drawerText).toContain('40,008 ر.ي')

    await expect.poll(async () => {
      const box = await drawer.boundingBox()
      return box ? Math.abs(box.x + box.width - 1280) : Number.POSITIVE_INFINITY
    }).toBeLessThanOrEqual(1)
    const panelBox = await drawer.boundingBox()
    expect(panelBox).not.toBeNull()
    expect(Math.abs((panelBox?.x || 0) + (panelBox?.width || 0) - 1280)).toBeLessThanOrEqual(1)
    expect(panelBox?.width).toBeLessThanOrEqual(560)
    const scrollMetrics = await drawer.locator('[data-testid="private-load-details-body"]').evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }))
    expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight)

    const scrollBeforeClose = await page.evaluate(() => window.scrollY)
    const queryBeforeClose = await query.inputValue()
    const statusBeforeClose = await status.inputValue()
    const closeButton = drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' })
    await closeButton.click()

    await expect(drawer).toHaveCount(0)
    await expect(selectedAction).toBeFocused()
    await expect(query).toHaveValue(queryBeforeClose)
    await expect(status).toHaveValue(statusBeforeClose)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeClose)
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
  })

  test('hides missing optional cargo fields and renders detail loading, error, and unavailable states', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')

    const workspace = page.getByTestId('private-loads-page')
    const query = workspace.getByTestId('private-loads-search')
    await query.fill('صنعاء')
    const selectedAction = workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-7' })
    await selectedAction.click()
    const drawer = page.getByRole('dialog')

    await expect(drawer.getByRole('heading', { name: 'حمولة مواد إنشائية 7' })).toBeVisible()
    await expect(drawer.getByText('الأبعاد')).toHaveCount(0)
    await expect(drawer.getByRole('heading', { name: 'الصور والمرفقات' })).toHaveCount(0)
    await expect(drawer.getByText(/\+\d{3}/)).toHaveCount(0)

    await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await page.getByTestId('detail-state-loading').click()
    await selectedAction.click()
    const loadingDrawer = page.getByRole('dialog')
    await expect(loadingDrawer.getByRole('status')).toBeVisible()
    await expect(loadingDrawer.getByText('جاري تحميل البيانات...')).toHaveCount(0)
    await expect(loadingDrawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(loadingDrawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)

    await loadingDrawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await page.getByTestId('detail-state-error').click()
    await selectedAction.click()
    const errorDrawer = page.getByRole('dialog')
    await expect(errorDrawer.getByRole('alert')).toContainText('تعذر تحميل التفاصيل')
    await expect(errorDrawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(errorDrawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)

    await errorDrawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await page.getByTestId('detail-state-not-found').click()
    await selectedAction.click()
    const unavailableDrawer = page.getByRole('dialog')
    await expect(unavailableDrawer.getByText('تفاصيل الحمولة غير متاحة')).toBeVisible()
    await expect(unavailableDrawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(unavailableDrawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)

    await unavailableDrawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await page.getByTestId('detail-state-ready').click()
    await selectedAction.click()
    const readyDrawer = page.getByRole('dialog')
    await expect(readyDrawer.getByRole('heading', { name: 'حمولة مواد إنشائية 7' })).toBeVisible()
    await readyDrawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await expect(query).toHaveValue('صنعاء')
  })

  test('uses a full-screen drawer on mobile without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/e2e/fixtures/private-loads-details.html')

    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect.poll(async () => (await drawer.boundingBox())?.x ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(1)
    const panelBox = await drawer.boundingBox()
    expect(panelBox).not.toBeNull()
    expect(Math.abs(panelBox?.x || 0)).toBeLessThanOrEqual(1)
    expect(Math.abs((panelBox?.width || 0) - 390)).toBeLessThanOrEqual(1)
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).resolves.toBeTruthy()
    await expect(drawer.getByRole('heading', { name: 'السعر والشروط' })).toBeVisible()

    await drawer.getByRole('button', { name: 'إغلاق التفاصيل' }).click()
    await expect(drawer).toHaveCount(0)
  })

  test('confirms an eligible incoming acceptance and shows the pending owner confirmation state', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()

    const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toBeVisible()
    await drawer.getByRole('button', { name: 'قبول التوجيه' }).click()

    const confirmation = page.getByRole('alertdialog', { name: 'تأكيد قبول التوجيه' })
    await expect(confirmation.getByText('حمولة مواد إنشائية 8')).toBeVisible()
    await expect(confirmation.getByText('40,008 ر.ي')).toBeVisible()
    await expect(confirmation.getByText('تسليم وفق الشروط المسجلة.')).toBeVisible()
    await expect(confirmation.getByText('قبول المكتب لا ينشئ اتفاقًا نهائيًا.')).toBeVisible()
    await confirmation.getByRole('button', { name: 'تأكيد القبول' }).click()

    await expect(drawer.getByRole('status')).toContainText('بانتظار تأكيد مالك الحمولة')
    await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
    await expect(page.getByTestId('fixture-response-call-count')).toHaveText('1')
    await expect(page.getByText('تم بنجاح')).toHaveCount(0)
    await expect(page.evaluate(() => window.localStorage.length)).resolves.toBe(0)

    await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const reopenedDrawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await expect(reopenedDrawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(reopenedDrawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
  })

  test('confirms an incoming decline without requiring a reason and shows the declined state', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await drawer.getByRole('button', { name: 'اعتذار عن التوجيه' }).click()

    const confirmation = page.getByRole('alertdialog', { name: 'تأكيد الاعتذار عن التوجيه' })
    await expect(confirmation.getByText(/لا يلزم إدخال سبب/)).toBeVisible()
    await expect(confirmation.locator('textarea, select, input')).toHaveCount(0)
    await confirmation.getByRole('button', { name: 'تأكيد الاعتذار' }).click()

    await expect(drawer.getByRole('status')).toHaveText('اعتذر المكتب عن التوجيه.')
    await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
    await expect(page.getByTestId('fixture-response-call-count')).toHaveText('1')
    await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
  })

  test('hides response actions for expired, responded, incomplete, and unavailable details', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    const workspace = page.getByTestId('private-loads-page')
    const scenarios = [
      ['response-record-expired', 'انتهت المهلة', 'منتهي الصلاحية'],
      ['response-record-accepted', 'بانتظار التأكيد النهائي', 'بانتظار التأكيد النهائي'],
      ['response-record-declined', 'تم الاعتذار', 'تم الاعتذار'],
      ['response-record-without-dispatch', 'بانتظار الرد', 'بانتظار الرد'],
    ] as const
    const selectedRow = workspace.getByRole('row').filter({ hasText: 'request-test-8' })

    for (const [control, expectedStatus, expectedRowStatus] of scenarios) {
      await page.getByTestId(control).click()
      await expect(selectedRow).toContainText(expectedRowStatus)
      await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
      const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
      await expect(drawer.getByText(expectedStatus).first()).toBeVisible()
      await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
      await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
      await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    }

    await page.getByTestId('response-record-pending').click()
    await page.getByTestId('detail-state-loading').click()
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const loadingDrawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await expect(loadingDrawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(loadingDrawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
  })

  test('shows expiry, stale-response, permission, unavailable, and connection outcomes without claiming success', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    const workspace = page.getByTestId('private-loads-page')
    const cases = [
      ['fixture-response-expired', 'انتهت مهلة الاستجابة', false],
      ['fixture-response-already-responded', 'تغيرت حالة التوجيه', false],
      ['fixture-response-forbidden', 'لا تملك صلاحية الاستجابة', false],
      ['fixture-response-unavailable', 'لا يمكن تنفيذ الاستجابة الآن', true],
      ['fixture-response-connection-error', 'تعذر الاتصال. حاول مرة أخرى', true],
    ] as const

    for (const [scenario, message, canRetry] of cases) {
      await page.getByTestId('response-record-pending').click()
      const selectedRow = workspace.getByRole('row').filter({ hasText: 'request-test-8' })
      await expect(selectedRow).toContainText('بانتظار الرد')
      await page.getByTestId(scenario).click()
      await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
      const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
      await drawer.getByRole('button', { name: 'قبول التوجيه' }).click()
      const confirmation = page.getByRole('alertdialog', { name: 'تأكيد قبول التوجيه' })
      await confirmation.getByRole('button', { name: 'تأكيد القبول' }).click()
      await expect(drawer.getByRole('alert')).toContainText(message)
      await expect(drawer.getByText('تم بنجاح')).toHaveCount(0)
      if (canRetry) {
        await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toBeVisible()
        await confirmation.getByRole('button', { name: 'رجوع' }).click()
      } else {
        await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
        await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
      }
      await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    }
  })

  test('prevents duplicate confirmation while a response is pending', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    await page.getByTestId('fixture-response-slow').click()
    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await drawer.getByRole('button', { name: 'قبول التوجيه' }).click()
    const confirmation = page.getByRole('alertdialog', { name: 'تأكيد قبول التوجيه' })
    const submit = confirmation.getByRole('button', { name: 'تأكيد القبول' })
    await submit.click()
    await expect(submit).toBeDisabled()
    await expect(confirmation.getByText('جارٍ إرسال الاستجابة')).toBeVisible()
    await expect(page.getByTestId('fixture-response-call-count')).toHaveText('1')
    await expect(drawer.getByRole('status')).toContainText('بانتظار تأكيد مالك الحمولة')
    await expect(page.getByTestId('fixture-response-call-count')).toHaveText('1')
  })

  test('does not offer response actions when no response adapter is available', async ({ page }) => {
    await page.goto('/e2e/fixtures/private-loads-details.html')
    await page.getByTestId('fixture-response-adapter-offline').click()
    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()

    const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await expect(drawer.getByText('لا يمكن تنفيذ الاستجابة الآن.')).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toHaveCount(0)
    await expect(drawer.getByRole('button', { name: 'اعتذار عن التوجيه' })).toHaveCount(0)
    await expect(page.getByTestId('fixture-response-call-count')).toHaveText('0')
  })

  test('keeps the confirmation usable on mobile and closes it with Escape without closing the details drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/e2e/fixtures/private-loads-details.html')
    const workspace = page.getByTestId('private-loads-page')
    await workspace.getByRole('button', { name: 'عرض تفاصيل الطلب request-test-8' }).click()
    const drawer = page.getByRole('dialog', { name: 'حمولة مواد إنشائية 8' })
    await expect(drawer).toBeVisible()
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).resolves.toBeTruthy()

    await drawer.getByRole('button', { name: 'قبول التوجيه' }).click()
    const confirmation = page.getByRole('alertdialog', { name: 'تأكيد قبول التوجيه' })
    const confirmationBox = await confirmation.boundingBox()
    expect(confirmationBox).not.toBeNull()
    expect(confirmationBox?.width).toBeLessThanOrEqual(390)
    expect(confirmationBox?.height).toBeLessThanOrEqual(844)
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).resolves.toBeTruthy()

    await page.keyboard.press('Escape')
    await expect(confirmation).toHaveCount(0)
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'قبول التوجيه' })).toBeFocused()
    await drawer.getByRole('button', { name: 'إغلاق تفاصيل الحمولة' }).click()
    await expect(drawer).toHaveCount(0)
  })
})
