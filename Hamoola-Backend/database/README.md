# Hamoola Database Bootstrap (`SQL-First` + `EF Core` Coexistence)

هذا المجلد يجعل مستودع `hamoola-for-me` مكتفياً ذاتياً لتجهيز مخططات قاعدة البيانات PostgreSQL 18 + PostGIS دون الحاجة لاستنساخ مستودع التوثيق الخارجي أثناء التطوير أو CI.

* **المصدر التوثيقي المتزامن:** السكربتات المرقّمة (`01` إلى `09`) داخل `Hamoola-Backend/database/sql/` مطابقة لسكربتات `Hamoula-Load-Lifecycle/database-design/sql/`.
* **الموديولات المغطاة بالـ SQL-First:** `administration`، `transport_requests`، `marketplace`، و`finance` (ميزات PostGIS `GIST`، `Triggers`، القيود المركبة، وجداول السجلات غير القابلة للتعديل `Append-Only`).
* **توافق EF Core Migrations:** موديولات الهوية والصلاحيات (`identity`، `staff`، `profiles`، `verification`) تستخدم EF Core `Migrations/` مع جدول سجل موحّد باسم `"__EFMigrationsHistory"` داخل كل Schema، وتم توحيد الاسم نفسه في جميع الـ `DbContext` الخاصة بموديولاتنا.

## طريقة التشغيل محلياً

* اضبط متغير البيئة الخاص بالاتصال دون حفظ أي كلمات مرور في المستودع:
  * `$env:HAMOOLA_DB_URL = "postgresql://<user>:<password>@localhost:5432/<db_name>"`
* شغّل سكربت التهيئة (مع إيقاف فوري عند أي خطأ عبر `ON_ERROR_STOP=1`):
  * `.\Hamoola-Backend\database\bootstrap-db.ps1`
* لتطبيق هجرات EF Core لأي موديول يحتوي على مجلد `Migrations/` بعد الدمج:
  * `.\Hamoola-Backend\database\bootstrap-db.ps1 -ApplyEfMigrations`
* **تطبيق ومزامنة الهجرات التراكمية (`Rule 18` — بعد كل `git pull` / `git merge`):**
  * لفحص الهجرات المعلّقة دون تعديل:
    `.\Hamoola-Backend\database\migrate-db.ps1 -CheckOnly`
  * لتطبيق كل الهجرات الجديدة في `sql/migrations/` مع تسجيلها في `public.hamoola_sql_migrations`:
    `.\Hamoola-Backend\database\migrate-db.ps1`

## ملاحظات الصيانة

* لا تُضف كلمات مرور أو سلاسل اتصال حقيقية داخل هذا المجلد.
* عند إضافة أي سكربت SQL جديد مرقّم (`10-...sql`) في `Hamoula-Load-Lifecycle/database-design/sql/`، أبقِ نسخته متطابقة داخل `Hamoola-Backend/database/sql/`.
* لا تشغّل بذور اختبار اصطناعية على قاعدة البيانات التشغيلية المحلية؛ استخدم قاعدة اختبار معزولة أو معاملات يتم عمل Rollback لها.
