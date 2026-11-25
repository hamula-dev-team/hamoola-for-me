# المرحلة A: تقرير فحص الوضع الحالي وتحليل الفجوات (Current State & Gap Analysis)

**الموضوع:** خطة أنواع الحسابات والتسجيل والتوثيق (`Account Types, Registration & Verification Plan`)  
**الحالة:** مسودة مراجعة — **يتطلب اعتماد التصميم والقرارات المعمارية قبل الانتقال إلى Phase B**  
**الفرع المرجعي:** `feature/identity-driver-e2e-verification` (بدون تعديل أي كود إنتاجي أو قاعدة بيانات)

---

## 1. ملخص تنفيذي

بمقارنة الوضع الحالي في المستودع مع **خطة أنواع الحسابات والتسجيل والتوثيق** الجديدة، يتبيّن أن البنية الأساسية في Backend (تسجيل بالهاتف + OTP + `UserProfile.AccountType` غير قابل للتغيير بعد التسجيل + فصل `Identity` عن نوع الحساب + مسار `Driver` المكتمل) متوافقة مع فلسفة الخطة، **لكن توجد فجوات جوهرية في تسمية وتقسيم أنواع الحسابات، والمنصات الأمامية، والبيانات التجارية المطلوبة**.

أبرز فجوة هي أن النظام الحالي (`AD-027`) يعتمد **5 أنواع حسابات** تجمع النشاط التجاري في نوع واحد هو `Commercial`، بينما الخطة الجديدة تعتمد **6 أنواع حسابات عامة** تفصل بين **`IndividualMerchant` (التاجر الفرد — تطبيق Flutter)** و**`CompanyMerchant` (الشركة التجارية — منصة Company Web فقط)** وتستبدل/تسمي `Individual` بـ **`Customer` (العميل العادي)**.

---

## 2. فحص الواجهات الأمامية الحالية

### 2.1 تطبيق الجوال (`Mobile/hamoola-mobile`)
- **حالة الربط:** لا يزال يعتمد على مخزن محاكاة محلي (`lib/features/auth/domain/models/auth_simulation_store.dart`) ولم يُربط بعد بـ Backend APIs.
- **شاشة التسجيل (`lib/features/auth/presentation/screens/register_screen.dart`):**
  - تعرض 3 بطاقات لاختيار نوع الحساب عبر `enum HamulaUserRole { client, driver, merchant }` (الأسطر 13–48، 102–106):
    1. `client` (`عميل`)
    2. `merchant` (`تاجر`)
    3. `driver` (`سائق`)
- **نموذج المستخدم (`lib/features/auth/domain/models/auth_user.dart`):**
  - يُعرّف `enum AuthUserRole { client, driver, merchant }` (الأسطر 5–44)، ويجمع تحت `merchant` وصف: *"مؤسسات وأصحاب أنشطة تجارية"*.
- **الفجوة:**
  - الخطة الجديدة تقصر تطبيق Flutter على: `Customer` (العميل العادي)، `IndividualMerchant` (التاجر الفرد)، و`Driver` (السائق) فقط، بينما تنتقل `CompanyMerchant` إلى **Company Web**.
  - لا توجد شاشة مخصصة بعد لبيانات `IndividualMerchant` الـ 10 أو شروط النشاط التجاري المرتبط بالنقل/اللوجستيات.

### 2.2 منصة مكاتب النقل (`OfficeWeb/hamoola-office-web`)
- هيكل React + Vite + TypeScript أولي؛ `src/app/App.tsx` يعرض `<></>` فارغاً، ومجلدات `src/features/*` تحتوي `.gitkeep` فقط. لا توجد شاشات تسجيل أو اختيار نوع حساب بعد.

### 2.3 لوحة الإدارة (`AdminWeb/`)
- تحتوي على مستندات التدقيق (`Hamoola_Mobile_Prototype_Audit/`) ونموذج أولي ثابت HTML/CSS/JS (`Hamoola_Admin_Prototype/`). لا يوجد تطبيق إنتاجي بعد.

### 2.4 المنصات المفقودة في المستودع
- **`CompanyWeb` (منصة الشركات التجارية):** غير موجودة حالياً في جذر المستودع (`Mobile`, `AdminWeb`, `OfficeWeb` فقط موجودة).
- **منصة شركات النقل (`TransportCompany` Web):** غير موجودة كمشروع مستقل حالياً في جذر المستودع.

---

## 3. فحص Backend الحالي (`UserManagement` و`Identity`)

### 3.1 القرار المعماري القائم (`AD-027`)
- وثيقة `docs/architecture/architecture-decision-records.md` (الأسطر 254–295) توحّد **5 أنواع حسابات**:
  - `Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`
- وتقرّ:
  - بقاء `Identity` محايدة تقنياً للمصادقة والأدوار، مع إبقاء `UserProfile.AccountType` غير قابل للتغيير بعد الإنشاء (`1:1` مع الملف المتخصص).

### 3.2 العقود والكيانات الحالية في `UserManagement`
- **`UserAccountType`** (`Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/RegistrationProcess.cs:3-10`):
  `Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`.
- **`UserProfileType`** (`Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfile.cs:3-10`):
  نفس القيم الخمس.
- **نقطة نهاية أنواع الحسابات (`RegistrationApiEndpoints.cs:18-37`):**
  - `GET /api/user-management/account-types` تُرجع القائمة الخمسية الحالية.
  - مسارات التسجيل تحت `/api/user-management/registrations` تدعم بدء التسجيل، التحقق من الهاتف، OTP، والاستكمال.
- **البيانات التجارية في `UserProfileDraftService.cs`:**
  - يعامل `Commercial` و`TransportOffice` و`TransportCompany` بشكل عام عبر `SpecializedData` (`commercialRegistrationNumber`, `CommercialRegistryPdf`, `TransportAuthorityLicensePdf`)، ويرفض البيانات التجارية لـ `Individual`.
  - رغم وجود `CommercialProfile` و`CommercialRequesterProfile` (`UserProfile.cs:33, 44-48`)، لا يوجد فصل فعلي بين **التاجر الفرد (`IndividualMerchant`)** و**الشركة التجارية (`CompanyMerchant`)**، ولا تغطية للحقول الـ 10 للتاجر الفرد أو الـ 16 للشركة التجارية، ولا فحص أهلية النشاط التجاري للنقل/اللوجستيات، ولا وثيقة إثبات صفة المفوض (`LegalRepresentative` authorization proof).

### 3.3 أدوار `Identity` و`PlatformManager`
- `Identity` تعتمد أدوار `VerificationReviewer`, `SuperAdmin`, `Admin` عبر `IdentityAuthorization:RoleAssignments` / `ConfiguredIdentityRoleAssignments`، **ولا يوجد أي مسار تسجيل عام لـ `PlatformManager`** — وهذا متطابق تماماً مع الخطة الجديدة.

---

## 4. جدول المقارنة: الوضع الحالي مقابل الخطة الجديدة

| نوع الحساب في الخطة الجديدة | المنصة المسموحة في الخطة | الوضع في `Mobile` (Flutter) | الوضع في `Backend` (`AD-027`) | حالة الفجوة |
| :--- | :--- | :--- | :--- | :--- |
| **`Customer`** (العميل العادي) | Flutter | موجود كـ `client` (`عميل`) — محاكاة محلية | موجود كـ `Individual` | **فجوة تسمية وربط:** مواءمة التسمية (`Customer` مقابل `Individual`) وربط Flutter بالـ API |
| **`IndividualMerchant`** (التاجر الفرد) | Flutter | مدمج تحت `merchant` (`تاجر`) — غير مفصول عن الشركات | مدمج تحت `Commercial` | **فجوة جوهرية:** فصل التاجر الفرد عن الشركة + إضافة الحقول الـ 10 + التحقق من النشاط التجاري |
| **`CompanyMerchant`** (الشركة التجارية) | **Company Web فقط** | غير مناسب لـ Flutter (مدمج حالياً في وصف `merchant`) | مدمج تحت `Commercial` | **فجوة كبرى:** نوع جديد مستقل + منصة `CompanyWeb` غير موجودة + 16 حقلاً + بيانات المفوض + منع اعتباره مزود نقل |
| **`Driver`** (السائق) | Flutter | موجود كـ `driver` (`سائق`) — محاكاة محلية | **مكتمل بالكامل** (الهوية + الرخصة + المركبات `1:N` + الدمج في `Administration`) | **فجوة ربط أمامي فقط:** ربط Flutter بالمسارات المكتملة |
| **`TransportOffice`** (مكتب النقل) | Office Web | مستبعد (صحيح) | موجود في `UserAccountType` + مسودة أولية | **فجوة تفصيلية:** مراجعة شاملة لمسار Office Web والبيانات التشغيلية والتجارية لاحقاً |
| **`TransportCompany`** (شركة النقل) | Transport Company Web | مستبعد (صحيح) | موجود في `UserAccountType` + مسودة أولية | **فجوة تفصيلية:** لا توجد منصة أمامية بعد + استكمال قواعد شركة النقل لاحقاً |
| **`PlatformManager`** (مدير المنصة) | Admin Web (داخلي) | غير موجود في التسجيل العام (صحيح) | أدوار `Identity` (`Admin`/`SuperAdmin`/`VerificationReviewer`) فقط | **متوافق** (يُستبعد من التسجيل العام مع توثيق السياسة) |

---

## 5. الفجوات الرئيسية والقرارات المطلوبة قبل Phase B

قبل الانتقال إلى **Phase B (التصميم المعماري والعقود)**، نحتاج حسم النقاط التالية:

1. **استراتيجية ترحيل `UserAccountType` (`Individual` / `Commercial` → `Customer` / `IndividualMerchant` / `CompanyMerchant`):**
   - توجد بيانات حالية في `hamoola_dev` (ومعطيات `AD-027` واختبارات 430/430) تستخدم `Individual` و`Commercial`.
   - الخيارات:
     - **(أ)** استبدال/تحديث `UserAccountType` في Backend إلى الـ 6 قيم الجديدة (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) مع Migration ترحّل أي صفوف قديمة (`Individual` → `Customer`، و`Commercial` → `IndividualMerchant` أو `CompanyMerchant`) وتحديث `AD-027`.
     - **(ب)** دعم أسماء العقود الجديدة في API مع إبقاء توافق داخلي/انتقالي مؤقت.
2. **تحديد المنصة/المجلد الخاص بـ `CompanyWeb` (ومدى شمولها في نطاق التنفيذ الحالي):**
   - هل نبدأ بتصميم عقود الـ Backend أولاً مع إنشاء هيكل `CompanyWeb/`، أم نركز في البداية على عقود Backend و`Mobile` ثم الواجهات؟
3. **قواعد `GET /api/user-management/account-types` والتسجيل حسب المنصة (Channel/Platform Enforcement):**
   - هل تفرض نقطة التسجيل `platform/channel` (`mobile`, `company_web`, `office_web`, `transport_company_web`) لمنع تسجيل `CompanyMerchant` من Flutter أو `Customer` من `CompanyWeb`؟
4. **قائمة الأنشطة التجارية المؤهلة (النقل واللوجستيات والتجارة المرتبطة):**
   - هل تُحفظ كقائمة مرجعية قابلة للتهيئة (Whitelist / Lookup) أم كحقل نصي يخضع لمراجعة الإدارة (`VerificationReviewer`) أم كليهما؟

---

## 6. الخطوة التالية المقترحة

بانتظار مراجعتك واعتمادك لهذا التقرير والقرارات الأربع أعلاه للبدء في **Phase B: التصميم التفصيلي والعقود المعمارية (تحديث `AD-027` + تصميم أنواع الحسابات والبيانات والواجهات)** دون أي تعديل كودي قبل الموافقة.

