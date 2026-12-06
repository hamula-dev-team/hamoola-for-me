# استراتيجية دورة حياة وإدارة قاعدة بيانات حمولة (`DATABASE-LIFECYCLE-STRATEGY.md`)

> **النطاق:** وثيقة حوكمة وهندسة بيانات على مستوى مشروع **حمولة (`HamoolaProject`)** بالكامل، تُطبَّق بصورة متكررة وإلزامية على كل `Feature` من أول ميزة حتى اكتمال المشروع.  
> **بيئة التطوير المعتمدة:** Docker + PostgreSQL 18 (`compose.yaml`) عبر الـ Volume الدائم `hamoola-backend_hamoola_pgdata`.

---

## 1. الهدف ونطاق الاستراتيجية

تهدف هذه الاستراتيجية إلى تأسيس دورة عمل موحدة ومنضبطة وقابلة للتكرار لإدارة قاعدة بيانات PostgreSQL عبر جميع ميزات حمولة، بحيث:
- تنطلق كل ميزة من صورة حقيقية وموثقة ومحدثة لقاعدة البيانات (`Central Database Reference`).
- تُنفَّذ التغييرات عبر `EF Core Migrations` معزولة لكل موديول مالك للبيانات دون كسر حدود الملكية أو فقدان البيانات.
- يُحدَّث المرجع المركزي بعد اكتمال التحقق من كل ميزة، ليكون نقطة البداية الموثوقة للميزة التالية.

---

## 2. موقع المرجع المركزي لقاعدة البيانات

المرجع المركزي المعتمد للحالة الكاملة لقاعدة البيانات يتكون من ركيزتين متكاملتين:
- **الجرد الوصفي الحي:** [database-schema-inventory-as-is.md](./database-schema-inventory-as-is.md)
- **نسخة البنية الفعلية (`Schema-Only DDL`):** [hamoola_dev_schema.sql](./schema/hamoola_dev_schema.sql) *(مستخرجة عبر `pg_dump --schema-only --no-owner --no-privileges` دون أي بيانات تشغيلية أو حساسة)*.

**مبادئ المرجع المركزي:**
- يعكس **الحالة الكاملة** لقاعدة البيانات (جميع المخططات، الجداول، الأعمدة، القيود، الفهارس، الدوال، المشغلات، وسجل الترحيلات)، وليس فقط تغييرات آخر ميزة.
- يُكمَّل بسجلات القرارات والتبعيات في المجلد نفسه:
  - [database-evolution-decision-log.md](./database-evolution-decision-log.md)
  - [database-evolution-dependency-register.md](./database-evolution-dependency-register.md)
  - [database-evolution-roadmap.md](./database-evolution-roadmap.md)

---

## 3. طريقة استخراج الحالة الحالية (`Import / Snapshot Extraction`)

قبل تصميم قاعدة البيانات لأي ميزة جديدة، يُستخرج جرد حي من قاعدة بيانات التطوير داخل حاوية PostgreSQL في جلسة **`READ ONLY`** (`default_transaction_read_only = on`) عبر استعلامات كتالوج النظام (`information_schema` و`pg_catalog` و`__EFMigrationsHistory`)، ومطابقته مع:
- ملفات `DbContext` في الموديولات.
- ملفات `EntityTypeConfiguration` و`ModelSnapshot.cs` و`Migrations`.

*(ملاحظة: يتم الاستخراج عبر استعلامات بنية النظام دون تصدير بيانات المستخدمين التشغيلية).*

---

## 4. محتويات الـ Snapshot الشامل لقاعدة البيانات

يجب أن يغطي الجرد المستخرج قبل كل ميزة أربعة محاور:

### أ. البنية (`Schema`)
1. جميع المخططات (`Schemas`: `identity`, `user_management`, `administration`, `transport_resources`, `communication`, `public`).
2. جميع الجداول (`Tables`) والأعمدة وأنواع بياناتها الدقيقة والأطوال والدقة.
3. القيم الافتراضية (`Defaults`) وقيود `NULL / NOT NULL`.
4. المفاتيح الأساسية (`Primary Keys`) والمفاتيح الخارجية (`Foreign Keys`).
5. القيود الفريدة (`Unique Constraints`) وقيود التحقق (`Check Constraints`) و`Exclusion Constraints`.
6. الفهارس (`Indexes`)، الـ `Sequences`، الـ `Enums/Types`، الـ `Views/Materialized Views`.
7. الدوال والإجراءات (`Functions / Procedures`)، والمشغلات (`Triggers`)، والملحقات (`Extensions`)، وسياسات الوصول ذات العلاقة.

### ب. بيانات النظام المرجعية (`System Reference Data`)
- بيانات الـ `Seed` المرجعية (مثل `DevelopmentIdentityDataSeeder` و`CommercialActivityCatalogSeeder`).
- الأدوار والصلاحيات المرجعية (`VerificationReviewer`, `SuperAdmin`, ...).
- القواميس والكتالوجات والقيم الثابتة (الأنشطة التجارية، الأشكال القانونية، جهات التراخيص، إلخ).

### ج. حالة الترحيلات (`Migrations State`)
- سجل جميع الـ `Migrations` المنفذة في جداول `__EFMigrationsHistory` داخل كل مخطط.
- الترحيلات المعلقة (`Pending Migrations`) ومطابقة آخر `Migration` مطبقة في قاعدة البيانات مع `ModelSnapshot.cs` لكل وحدة.

### د. توثيق الحالة وتحليل التوافق
- ما هو موجود فعلياً، والوحدة المالكة لكل جدول، والعلاقات والاعتماديات، وما يمكن إعادة استخدامه، وما قد يتعارض مع متطلبات الميزة الجديدة.

---

## 5. سياسة حماية البيانات والأمان

- **حماية البيانات من الحذف العرضي:** يُمنع منعاً باتاً استخدام `docker compose down -v`، أو `docker volume prune`، أو `docker system prune`، أو حذف Volume قاعدة البيانات، أو تنفيذ `Clean-Slate` دون موافقة صريحة ومسبقة من مالك المشروع ووجود نسخة احتياطية صالحة.
- **حظر تسريب البيانات الحساسة إلى Git:** لا يجوز تصدير كلمات المرور أو رموز `OTP` أو `Access Tokens` أو مفاتيح التشفير أو البيانات الشخصية للمستخدمين ضمن ملفات الـ Snapshot أو التقارير؛ يقتصر التوثيق على البنية والبيانات المرجعية غير الحساسة.

---

## 6. تحليل أثر كل ميزة (`Database Impact Analysis`)

تبدأ دراسة الميزة بـ:
1. استيراد أحدث حالة من [database-schema-inventory-as-is.md](./database-schema-inventory-as-is.md) والتحقق من تطابقها مع قاعدة بيانات Docker الحية.
2. تحديد الجداول والحقول الحالية القابلة لإعادة الاستخدام، والجداول/الحقول الجديدة المطلوبة أو المعدلة، والقيود والفهارس، وأثر التغيير على الموديولات والميزات الأخرى.
3. إعداد وثيقة تصميم البيانات للميزة (`DATABASE-DESIGN.md`) وعرضها على مالك المنتج للاعتماد قبل كتابة أي `Migration`.

---

## 7. قواعد إنشاء `Migration` مستقلة لكل ميزة

بعد اعتماد `DATABASE-DESIGN.md` للميزة:
- تُنشأ `Migration` خاصة بالميزة باستخدام **EF Core Migrations** القائم في المشروع (دون اختراع نظام ترحيل جديد).
- **التسمية:** اسم واضح يربط الترحيل بمعرف الميزة والغرض منها (مثل `Feat_<FeatureId>_<Purpose>`).
- **النطاق:** تحتوي على تغييرات الميزة المعتمدة فقط.
- **عدم تعديل الترحيلات المطبقة:** أي `Migration` سبق تطبيقها على بيئة مشتركة لا تُعدَّل؛ بل تُسجل التعديلات اللاحقة في `Migration` جديدة.
- **عدم تغيير أو حذف بيانات قائمة:** أي ترحيل أو تعديل بيانات قائمة يتطلب مبرراً تقنياً وموافقة صريحة من مالك المنتج مع توفير مسار تراجع (`Down`) متى أمكن.

---

## 8. ملكية `Migrations` حسب الوحدات (`DbContexts`)

تحتفظ كل وحدة بسلسلة ترحيلات ومخطط مستقل وفق الملكية المعمارية في [docs/architecture/README.md](../README.md):

| الوحدة (`Module`) | `DbContext` | المخطط (`Schema`) | مسار سلسلة الترحيلات | الحالة الفعلية (`hamoola_dev`) |
|---|---|---|---|---|
| **Identity & Access Management** | `ApplicationIdentityDbContext` | `identity` | `Modules/Identity/Infrastructure/Migrations` | `4` ترحيلات مطبقة |
| **User Management** *(ويستضيف انتقالياً كيانات Driver/Merchant/TransportPartner)* | `UserManagementDbContext` | `user_management` | `Modules/UserManagement/Infrastructure/Migrations` | `13` ترحيلاً مطبقاً |
| **Administration & Verification** | `AdministrationDbContext` | `administration` | `Modules/Administration/Migrations` | `8` ترحيلات مطبقة |
| **Transport Resources** | `TransportResourcesDbContext` | `transport_resources` | `Modules/TransportResources/Infrastructure/Migrations` | `1` ترحيل مطبق |
| **Communication** | `CommunicationDbContext` | `communication` *(معرّف في `ModuleRegistration.cs`)* | **لا يوجد مجلد `Migrations` بعد** | المخطط غير منشأ في `hamoola_dev` بعد (تُنشأ سلسلة ترحيلاته عند تفعيل الترحيل الأول للوحدة) |

**ضوابط صارمة:**
- تُوضع `Migration` في الوحدة المالكة للبيانات فقط، ويُمنع تعديل جداول وحدة من `Migration` وحدة أخرى.
- إذا احتاجت الميزة تغييرات في أكثر من وحدة، تُنشأ `Migration` مستقلة لكل وحدة متأثرة مع توثيق ترتيب تطبيقها.
- يُحظر إنشاء `Foreign Keys` عابرة للمخططات.

---

## 9. آلية التطبيق على بيئة Docker

1. التأكد من تشغيل حاوية PostgreSQL الصحية عبر `compose.yaml` (`docker compose up -d postgres`).
2. التحقق من جاهزية قاعدة البيانات (`pg_isready`) وأخذ نسخة احتياطية قبل أي ترحيل حساس.
3. تطبيق الـ `Migrations` الخاصة بالوحدة المالكة على قاعدة بيانات Docker التطويرية (`hamoola_dev` على المنفذ `5434`).
4. التحقق من عدم قيام التطبيق بتشغيل `Database.Migrate()` تلقائياً عند الإقلاع *(الوضع الحالي في `Program.cs`: لا ينفذ `Migrate()` تلقائياً، بل يقتصر في `Development` على `DevelopmentIdentityDataSeeder` و`CommercialActivityCatalogSeeder`)*.

---

## 10. التحقق والاختبارات (`Apply & Verify`)

بعد تطبيق الـ `Migration` وقبل الانتقال لتحديث المرجع:
- نجاح تطبيق الترحيل دون أخطاء، وظهور سجل الترحيل في جدول `__EFMigrationsHistory` للمخطط المعني.
- التحقق من سلامة الأعمدة والقيود (`PK`, `FK`, `CHECK`, `UNIQUE`) والفهارس والمشغلات.
- التحقق من عدم كسر البيانات المرجعية أو الوظائف القائمة.
- مطابقة حالة قاعدة البيانات الفعلية مع `DATABASE-DESIGN.md` المعتمدة.
- تشغيل اختبارات الوحدة والتكامل المرتبطة بالتغيير ونجاحها بنسبة 100%.

---

## 11. تحديث المرجع المركزي بعد كل ميزة (`Export Updated Database State`)

فور نجاح التنفيذ والاختبار:
1. استخراج أحدث `Schema` وسجل `__EFMigrationsHistory` من قاعدة بيانات Docker الحية (`READ ONLY`).
2. تحديث [database-schema-inventory-as-is.md](./database-schema-inventory-as-is.md) بالحالة الكاملة الجديدة.
3. تحديث تاريخ الجرد ومعرف الميزة المنجزة وملخص التغييرات المعتمدة.
4. تبدأ الميزة التالية من هذه النسخة المحدثة حصراً؛ ولا يُسمح لأي ميزة جديدة بالانطلاق من Snapshot قديم.

**المبدأ الحاكم:**  
`Migrations` هي **سجل التغيير التنفيذي**، والمرجع المركزي هو **الصورة المجمعة للحالة الحالية**؛ لا نستبدل `Migrations` بملف SQL شامل ولا نحذف تاريخ الترحيلات، ويجب أن تظل قاعدة بيانات التطوير قابلة لإعادة البناء بالكامل من سلسلة `Migrations` + البيانات المرجعية المعتمدة.

---

## 12. التعامل مع التزامن وتعارض الفروع

عند عمل أكثر من فرع تطوير بالتوازي:
1. تنطلق كل ميزة من أحدث `Baseline` معتمد في الفرع الرئيسي للتكامل.
2. عند دمج ميزة تسبق ميزة أخرى، يجب على الفرع الآخر إعادة التحديث (`Rebase`/`Merge`) ومراجعة `ModelSnapshot.cs` وسلسلة `Migrations` في الوحدة المتأثرة لاكتشاف أي تعارض في الترتيب أو الأسماء أو الجداول.
3. يُمنع تطبيق `Migration` مشتقة من `Baseline` قديم على قاعدة بيانات أحدث قبل حل التعارض ومراجعة أثرها.
4. تُراجع سلسلة `Migrations` وتُتحقق منها (`dotnet ef migrations has-pending-model-changes` / اختبارات التكامل) قبل الدمج.

---

## 13. النسخ الاحتياطية والاستعادة (`Backup & Restore`)

- **قبل أي `Migration` كبرى أو `Clean-Slate` أو إعادة إنشاء حاوية:** يجب أخذ نسخة احتياطية منطقية عبر `pg_dump` من حاوية `postgres` وحفظها محلياً خارج مسارات Git.
- **الاستعادة:** تُنفذ عبر `pg_restore` أو `psql` في قاعدة بيانات التطوير بعد التحقق من ربط الحاوية بالـ `Volume` الصحيح (`hamoola-backend_hamoola_pgdata`).
- تراجع إجراءات التشغيل التفصيلية في [DOCKER-ENVIRONMENT.md](../../docker/DOCKER-ENVIRONMENT.md).

---

## 14. المسؤوليات وبوابات الاعتماد

| المرحلة | المسؤول | بوابة الاعتماد |
|---|---|---|
| `1. Import Current State` | مهندس/وكيل الميزة | مطابقة المرجع المركزي مع Docker DB |
| `2. Impact Analysis` | مهندس/وكيل الميزة | اكتمال جرد الأثر والتعارضات |
| `3. Database Design` | مهندس الميزة + مراجعة معمارية | **اعتماد مالك المنتج لـ `DATABASE-DESIGN.md`** |
| `4. Feature Migration` | مالك الوحدة (`Backend`) | مراجعة الكود وحدود الملكية |
| `5. Apply & Verify` | `Backend` + اختبارات التكامل على Docker | نجاح التطبيق والاختبارات 100% |
| `6. Export Updated State` | مهندس/وكيل الميزة | تحديث المرجع المركزي وإغلاق الميزة |

---

## 15. دورة العمل الكاملة

```mermaid
flowchart LR
    A["Docker Environment<br/>(PostgreSQL 18 + Persistent Volume)"] --> B["1. Import Current DB State<br/>(Central Inventory + Live Check)"]
    B --> C["2. Database Impact Analysis"]
    C --> D["3. Database Design<br/>(DATABASE-DESIGN.md)"]
    D --> E{"Owner Approval"}
    E -- "Approved" --> F["4. Feature-Specific EF Migration<br/>(Module-Owned)"]
    F --> G["5. Apply & Verify on Docker<br/>(Schema + Constraints + Tests)"]
    G --> H["6. Export Updated DB State<br/>(Update Central Inventory)"]
    H --> I["7. Start Next Feature"]
    I --> B
```
