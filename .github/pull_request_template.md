## الملخص والغرض (Summary)
<!-- اشرح بإيجاز ما الذي يضيفه أو يصلحه هذا الـ Pull Request -->

## النطاق والنظام المتأثر (Scope)
- [ ] `MainWeb/` (`frontend/main-web`)
- [ ] `ShipperWeb/` (`frontend/shipper-web`)
- [ ] `PartnerWeb/` (`frontend/partner-web`)
- [ ] `AdminWeb/` (`frontend/admin-web`)
- [ ] `Mobile/` (`frontend/mobile`)
- [ ] `WebShared/` (المكونات والعقود المشتركة)
- [ ] `docs/` / `.antigravity/` / `CI` / `Docker` (على فرع `docs/*` أو `chore/*` إلى `main`)

## الـ Issue المرتبطة (Linked Issue)
- Fixes #
- Relates to #

## قائمة التحقق قبل الدمج (Pre-Merge Checklist)
- [ ] تم الالتزام بنطاق الفرع/الـ Worktree دون تعديل أنظمة أخرى أو إنشاء مجلدات `docs/` فرعية.
- [ ] تم التأكد من عدم رفع أي أسرار (`.env`، مفاتيح API، `google-maps-key.js`، ملفات `.zip`).
- [ ] تم التحقق من البناء والاختبارات بنجاح:
  - `WebShared`: `node --test WebShared/core/tests/*.test.mjs`
  - Web (`MainWeb` / `ShipperWeb` / `PartnerWeb` / `AdminWeb`): `npm run build`
  - Mobile (`Mobile`): `flutter analyze` + `flutter test`
- [ ] يعمل الويب بنظافة في وضع `Frontend-Only (Mock)` دون اشتراط خادم Backend حي.
