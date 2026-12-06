# `hamoola_core`

الحزمة الأساسية المشتركة لتطبيقات حمولة (`Mobile/apps/shipper_app` و`Mobile/apps/driver_app`):
- عميل الشبكة والاستثناءات (`ApiClient`, `ApiConstants`, `ApiExceptions`, `SessionEvictionNotifier`).
- التخزين الآمن والتفضيلات (`SecureTokenStorage`, `AppPreferences`).
- تجريد قاعدة البيانات المحلية والمسودات المشفرة (`LocalDatabaseProvider`, `ProfileDraftStore`, `ScopedLocalDraftCache`, `DatabaseTables`).
- أدوات التحقق من المدخلات وكلمات المرور ومعالجة الأخطاء.
