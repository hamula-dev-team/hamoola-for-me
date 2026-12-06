# معيار توثيق الميزات الموحد — منصة حمولة (`FEATURE-DOCUMENTATION-STANDARD.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `3.0.0` *(اعتماد هيكلية المجالات الوظيفية الخمسة + الهيكلية الهجينة داخل كل ميزة — المهمة 51866)* |
| **الحالة** | `Approved Architecture Standard` |
| **تاريخ التحديث** | `2026-12-06` |
| **النطاق** | جميع الميزات الحالية والقادمة حتى اكتمال النظام (`CAND-001` كنموذج أول) |
| **الوثائق المرتبطة** | [قواعد-توثيق-الميزات.md](./قواعد-توثيق-الميزات.md) · [FEATURE-PLATFORM-MATRIX.md](./FEATURE-PLATFORM-MATRIX.md) · [فهرس-الميزات.md](./فهرس-الميزات.md) · [APPLICATION-ECOSYSTEM-STRATEGY.md](../docs/architecture/APPLICATION-ECOSYSTEM-STRATEGY.md) · [MOBILE-APP-SEPARATION-ARCHITECTURE.md](../docs/architecture/MOBILE-APP-SEPARATION-ARCHITECTURE.md) |

---

## 1. التصنيف الوظيفي الأساسي (المجالات الوظيفية الخمسة)

تُصنَّف جميع ميزات المنصة تصنيفاً أساسياً بحسب **المجال الوظيفي ونوع المستخدم المستفيد** إلى خمسة مجالات حصرية:

1. **`SHARED`:** المميزات والقدرات الأساسية التي تخدم المنصة وأنواع المستخدمين المختلفة وجوهرها مشترك فعلاً (مثل الهوية، التسجيل، الدخول، الجلسات، الإشعارات المشتركة). *لا تُصنَّف الميزة `SHARED` لمجرد مشاركة مكونات UI أو APIs.*
2. **`SHIPPER`:** ميزات الشاحن الموحد (`Shipper`) وأعماله وقدراته التجارية الاختيارية (دون إنشاء هوية `Merchant` مستقلة).
3. **`DRIVER`:** ميزات السائق (`Driver`) وإدارة ملفه ورخصته ومركبته وعمله، وتشمل **`Independent Driver`** و**`Company Driver`** داخل `Driver App` نفسه دون قسمين رئيسيين أو تطبيقين.
4. **`TRANSPORT-PARTNER`:** ميزات شريك النقل (`TransportPartner` على `PartnerWeb` فقط): ملف المنشأة، الأسطول، وإدارة عمليات الشركة.
5. **`ADMINISTRATION`:** ميزات موظفي حمولة الداخليين (`Hamoola Staff / Internal Users` عبر `AdminWeb`): إدارة الموظفين والأدوار الإدارية، قوائم المراجعة، قرارات التوثيق، الحوكمة، والتدقيق.

### وسم `Cross-User` الثانوي (في `MVP`)
- يُعتمد **`Cross-User` كوسم تصنيفي ثانوي** في [FEATURE-PLATFORM-MATRIX.md](./FEATURE-PLATFORM-MATRIX.md) وليس مجلداً رئيسياً مستقلاً.
- يُستخدم عند وجود دورة عمل أو تفاعل وظيفي حقيقي بين طرفين أو أكثر (مثل عروض النقل، إسناد الحمولة، أو ربط سائق بشركة نقل)، **ولا يُستخدم لمجرد ظهور الميزة في أكثر من تطبيق**.

---

## 2. الفصل المفاهيمي الصارم (6 مفاهيم مستقلة)

1. **فئات المستخدمين (`User Categories`):** `Shipper`، `Driver` (`Independent` و`Company-affiliated`)، `TransportPartner`، و`Hamoola Staff / Internal Users`. *(لا تُعد `SHARED` أو `CROSS-USER` فئات مستخدمين).*
2. **الأدوار والصلاحيات (`Roles & Permissions`):** تحدد ما يُسمح به لكل مستخدم داخل السياق (مثل `SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, `FinanceAdmin` في الإدارة، أو `OrganizationRepresentative` في المنشآت) وهي مستقلة عن اسم المجال الوظيفي.
3. **المجال الوظيفي (`Feature Domain`):** أحد المجالات الخمسة أعلاه.
4. **التطبيقات والمنصات (`Applications / Platforms`):** وسائل وصول تنفيذية ثانوية وليست مالكة للميزات (`Mobile`: `Shipper App`, `Driver App`؛ `Web`: `MainWeb`, `ShipperWeb`, `PartnerWeb`, `AdminWeb`).
5. **الموديولات الخلفية (`Backend Modules`):** مالكو الكود والبيانات في `Hamoola-Backend` (`Identity`, `UserManagement`, `Administration`, `DriverManagement`, `MerchantManagement`, `TransportPartnerManagement`, `TransportResources`, `Communication`، وما يُفعَّل مستقبلاً).
6. **المالك الوظيفي الأساسي (`Primary Functional Owner`):** لكل ميزة مالك وظيفي أساسي واحد، ومرجع وظيفي أساسي واحد (`الميزة.md`).

---

## 3. قواعد التعامل مع الحالات الخاصة

1. **الميزات متعددة الأطراف:** تُوضع في مجال المالك الوظيفي الأساسي لها، وتُوسم بـ `Cross-User` مع توثيق الأطراف المشاركة (`Participating Actors`) وسيناريو كل طرف داخل `الميزة.md` **دون تكرار الميزة في عدة مجلدات**.
2. **الميزات الإدارية على بيانات مجال آخر:** ميزة المراجعة الإدارية وإصدار القرارات تتبع `ADMINISTRATION` (`AdminWeb`, `Administration`), بينما تبقى ميزة إنشاء وتقديم المسودة في مجال صاحب البيانات (`SHARED`/`SHIPPER`/`DRIVER`/`TRANSPORT-PARTNER`) مع التكامل عبر `BuildingBlocks` (`AD-014`, `AD-030`).
3. **التطبيقات والمنصات:** تُوثق بوصفها أبعاداً تنفيذية ثانوية تشير إلى `الميزة.md` دون نسخ القواعد الوظيفية أو تكرار تصميم `PostgreSQL`.

---

## 4. الهيكلية الهجينة المعتمدة داخل كل ميزة

```text
<DOMAIN>/<FEATURE-ID>/
├── README.md                        # خريطة سريعة للميزة ومحتوياتها
├── الميزة.md                         # المرجع الوظيفي الأساسي والوحيد (المتطلبات، القواعد، القرارات، القبول)
├── PACKAGE-MANIFEST.json            # قائمة ديناميكية لملفات التسليم وحزم ZIP
├── DATABASE-DESIGN.md               # (عند وجود أثر فعلي على PostgreSQL فقط)
├── TECHNICAL-DESIGN.md              # (عند وجود تصميم Backend/APIs/Contracts)
├── IMPLEMENTATION-AND-TESTS.md      # خطة التنفيذ والاختبارات (مفصولة منطقياً حسب Backend والمنصات)
└── platforms/                       # (فقط عند وجود اختلافات تنفيذية حقيقية تستحق توثيقاً مستقلاً)
    ├── web.md                       # MainWeb, ShipperWeb, PartnerWeb, AdminWeb
    ├── shipper-app.md               # Shipper App (UI/UX والبيانات المحلية الخاصة به)
    ├── driver-app.md                # Driver App (Independent & Company Drivers)
    ├── mobile-shared.md             # (عند الحاجة) المشترك بين تطبيقي Flutter والبيانات المؤقتة
    └── cross-platform.md            # (عند الحاجة) الرحلات العابرة للمنصات وتوافق القنوات
```

**ضوابط الهيكلية الهجينة:**
- لا تُنشأ مجلدات تحتوي ملفاً واحداً دون ضرورة.
- لا تُنشأ ملفات مكررة للمتطلبات أو لتصميم `PostgreSQL`.
- لا تُفرض ملفات `web.md` أو `mobile` على ميزة لا تنطبق عليها.
- تُحدَّث [FEATURE-PLATFORM-MATRIX.md](./FEATURE-PLATFORM-MATRIX.md) (المرجع المركزي الوحيد للمصفوفة) عند كل انتقال في دورة الميزة.
