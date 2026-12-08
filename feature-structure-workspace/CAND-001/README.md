# خريطة ميزة تسجيل الحساب والتحقق عبر OTP (`SHARED / CAND-001`)

تُصنَّف ميزة **`CAND-001`** ضمن مجال **`SHARED`** وفق معيار [FEATURE-DOCUMENTATION-STANDARD.md](../../features/FEATURE-DOCUMENTATION-STANDARD.md) (`v3.0.0`) وباعتماد **الهيكلية الهجينة** داخل الميزة.

---

## 1. الملفات المركزية في جذر الميزة

| الملف | المسؤولية | الحالة الفعلية |
|---|---|---|
| [الميزة.md](الميزة.md) | **المرجع الوظيفي الوحيد (`Q1.1`–`Q8.3`):** القواعد، الحالات العشر، الأدوار، ومعايير القبول | `Q1–Q8` معتمدة *(مسودة عمل خارج `features/`)* |
| [DATABASE-DESIGN.md](DATABASE-DESIGN.md) | تصميم قاعدة بيانات `PostgreSQL` المشتركة والترحيلان المستقلان | `v0.5.5` — `Draft — Ready for Final Owner Review` |
| [TECHNICAL-DESIGN.md](TECHNICAL-DESIGN.md) | تصميم `Backend` (`UserManagement` و`Identity`)، العقود، `OTP`، والأقفال | `v0.5.1` — `Draft — Ready for Final Owner Review` |
| [IMPLEMENTATION-AND-TESTS.md](IMPLEMENTATION-AND-TESTS.md) | الاعتماديات وخطة التنفيذ والاختبارات الموحدة (`Backend`, `Web`, `Mobile`, `Cross-Platform`) | `Draft — Blocked Pending Design Approvals` |
| [UI-UX-DESIGN.md](UI-UX-DESIGN.md) | مواصفات شاشات `CAND-001` وفصل مراجع الشاشات عن الشعارات | `Draft` |
| [DESIGN-SYSTEMS/README.md](../DESIGN-SYSTEMS/README.md) | الفهرس المركزي لأنظمة التصميم الخمسة (`MOBILE` و`WEB`) | `Draft` |
| [PACKAGE-MANIFEST.json](PACKAGE-MANIFEST.json) | القائمة الديناميكية لجميع ملفات الميزة المعتمدة لحزمة `ZIP` | محدَّث تلقائياً |

---

## 2. ملاحق المنصات والتطبيقات (`platforms/`)

تُشير هذه الملفات إلى [الميزة.md](الميزة.md) دون تكرار قراراتها، وتُوثق الفروق التنفيذية فقط:
- [platforms/web.md](platforms/web.md): `WebShared`، `MainWeb` *(توجيه فقط)*، `ShipperWeb`، `PartnerWeb` *(واستبعاد `AdminWeb`)*.
- [platforms/mobile-shared.md](platforms/mobile-shared.md): المشترك في `Flutter` (`ApiClient`, `AppTheme`, `Hamula*`, والبيانات المؤقتة في الذاكرة).
- [platforms/shipper-app.md](platforms/shipper-app.md): مسار التسجيل والترحيب في `Hamoola Shipper App`.
- [platforms/driver-app.md](platforms/driver-app.md): مسار التسجيل الموحد في `Hamoola Driver App` (`Independent Driver` و`Company Driver` معاً).
- [platforms/cross-platform.md](platforms/cross-platform.md): الرحلات العابرة بين الويب والموبايل واتساق الحساب والقنوات.
