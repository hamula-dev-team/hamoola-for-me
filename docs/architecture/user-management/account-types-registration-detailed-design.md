# المرحلة B: التصميم التفصيلي لأنواع الحسابات والتسجيل والتوثيق ومنصة CompanyWeb
# Account Types, Registration, Verification & CompanyWeb — Detailed Design

**الحالة:** معتمد ومُنفّذ جزئياً في **Phase C1 (Backend Only)** على `hamoola_test`  
**الفرع المرجعي:** `feature/identity-driver-e2e-verification`  
**الوثائق المرجعية:**
- [account-types-registration-current-state-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/account-types-registration-current-state-report.md)
- [account-types-phase-c1-backend-execution-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/account-types-phase-c1-backend-execution-plan.md)
- [architecture-decision-records.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) (`AD-027`)

> **تنبيه نطاق المرحلة:** هذه الوثيقة تصميمية بالكامل؛ لم يتم تعديل أي كود أو قاعدة بيانات أو Migrations أو عقود APIs أو إنشاء مشاريع واجهات. كما أن **واجهات Flutter ومنصات الويب (`CompanyWeb` / `OfficeWeb` / `TransportCompanyWeb`) مؤجلة خارج نطاق التنفيذ الحالي**، وتقتصر المرحلة التنفيذية الأولى (**Phase C1**) على **Backend فقط**.

---

## 1. أنواع الحسابات وتدفق التسجيل العام (Account Types & Registration Flow)

### 1.1 الأنواع الستة المعتمدة
يعتمد النظام ستة أنواع حسابات مستقلة للتسجيل العام، مع استبعاد `PlatformManager` و`Admin` و`SuperAdmin` و`VerificationReviewer` تماماً من التسجيل العام (تُدار داخلياً عبر `Identity` / `AdminWeb` فقط):

| النوع (`UserAccountType`) | الدور الوظيفي في المنصة | المنصة المسموحة (`Channel`) | الطبيعة التشغيلية |
| :--- | :--- | :--- | :--- |
| **`Customer`** | عميل عادي (أفراد) | `Mobile` | طالب خدمة نقل |
| **`IndividualMerchant`** | تاجر فرد (مؤسسة فردية) | `Mobile` | طالب خدمة نقل |
| **`CompanyMerchant`** | شركة تجارية (كيان اعتباري) | `CompanyWeb` | **طالب خدمة نقل فقط** (ليس مزود نقل) |
| **`Driver`** | سائق شاحنة | `Mobile` | مزود خدمة نقل |
| **`TransportOffice`** | مكتب نقل / وسيط شحن | `OfficeWeb` | وسيط / منسق نقل |
| **`TransportCompany`** | شركة نقل (أسطول) | `TransportCompanyWeb` | **مزود خدمة نقل** (أسطول ومركبات وسائقون) |

### 1.2 التدفق الموحد للتسجيل (إعادة استخدام + تطوير)
يُعاد استخدام مسار التسجيل الآمن الحالي في `RegistrationApiEndpoints` (`StartRegistrationService`, `CompleteRegistrationService`, `RegistrationRecoveryService`) بالكامل:
1. **اختيار نوع الحساب قبل بدء التسجيل** في الواجهة المناسبة للمنصة.
2. **التحقق من الهاتف (`POST /api/user-management/registrations/phone/validate`)**.
3. **بدء التسجيل (`POST /api/user-management/registrations`)** مع إرسال `AccountType` + `ClientChannel` (أو استخلاصها من سياق المنصة/الهيدر الموثق) + قبول الشروط (`TermsAccepted`, `TermsVersion`) + `IdempotencyKey`.
4. **التحقق من OTP (`POST /api/user-management/registrations/{id}/otp/verify`)**.
5. **إكمال التسجيل وإنشاء الهوية والملف (`POST /api/user-management/registrations/{id}/complete`)**:
   - ينشئ المستخدم في `Identity` بدوره القياسي، وينشئ `UserProfile` في `UserManagement` بنوع حساب غير قابل للتغيير (`AccountType` immutable)، ويمرر معرّف `UserProfileDraft` فارغاً بحالة `Draft` وفق النوع.
6. **تسجيل الدخول (`Identity`) ثم استكمال مسودة التوثيق** حسب نوع الحساب.

---

## 2. شاشة اختيار نوع الحساب وتدفق التسجيل لكل نوع

### 2.1 في تطبيق الجوال (`Mobile` — Flutter)
تستبدل شاشة `RegisterScreen` الحالية البطاقات الثلاث (`client`, `merchant`, `driver`) بـ **3 بطاقات محدثة**:
1. **عميل (`Customer`):** نقل أثاث، بضائع شخصية، منتجات زراعية أو مواد بناء.
2. **تاجر فرد (`IndividualMerchant`):** صاحب نشاط تجاري فردي بسجل تجاري يطلب خدمات نقل لبضائعه. *(مع تنبيه واضح: "للشركات والمؤسسات التجارية الكبرى يرجى التسجيل عبر بوابة الشركات CompanyWeb")*.
3. **سائق (`Driver`):** كابتن شاحنة أو مركبة نقل لتقديم خدمات النقل وقبول الحمولات.

### 2.2 في منصة الشركات التجارية (`CompanyWeb`)
- شاشة تسجيل مخصصة لنوع واحد فقط هو **`CompanyMerchant`** (لا توجد قائمة منسدلة لاختيار `Driver` أو `Customer` أو `TransportCompany`).
- خطوات التسجيل الأولي: الاسم الكامل للمفوض القانوني (أو اسم مقدم الطلب المبدئي) + رقم الجوال + قبول شروط الشركات التجارية + OTP + كلمة المرور.
- بعد الدخول الأول: توجيه مباشر إلى معالج **توثيق الشركة التجارية والممثل القانوني**.

### 2.3 في `OfficeWeb` و`TransportCompanyWeb`
- **`OfficeWeb`:** تسجيل مخصص لـ `TransportOffice` فقط.
- **`TransportCompanyWeb`:** تسجيل مخصص لـ `TransportCompany` فقط.
- *(ملاحظة: يمكن تصميم عقود التسجيل الخلفية لكلا النوعين الآن مع بقاء واجهتي الويب في مراحلهما المخصصة لاحقاً).*

---

## 3. تصميم `UserAccountType` و`Role` و`Channel`

### 3.1 الفصل بين المفاهيم الثلاثة
1. **`UserAccountType` (في `UserManagement`):** يحدد هوية الحساب التجارية/الوظيفية بالقيم الست النهائية فقط (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) — **دون أي قيم انتقالية (`LegacyCommercial` ملغاة نهائياً)**، مع ثبات مطلق (`Immutable`) بعد الإنشاء **دون أي استثناءات إدارية أو غيرها**.
2. **`Role` (في `Identity`):**
   - للمستخدمين العامين: تبقى `Identity` محايدة وتُصدر Claim `account_type` (أو `hamoola_account_type`) عند تسجيل الدخول بالتنسيق مع `UserManagement`، مع أدوار قياسية (`User` أو أدوار مطابقة لنوع الحساب عند الحاجة للـ Authorization Policies).
   - للمشرفين: `VerificationReviewer`, `Admin`, `SuperAdmin` (تُقرأ من `IdentityAuthorization:RoleAssignments` ولا تُمنح أبداً عبر التسجيل العام).
3. **`ClientChannel` (القناة المسموحة):**

| `UserAccountType` | `AllowedChannel` | ملاحظة التطبيق |
| :--- | :--- | :--- |
| `Customer` | `Mobile` | مسموح عبر `Mobile` فقط |
| `IndividualMerchant` | `Mobile` | مسموح عبر `Mobile` فقط |
| `CompanyMerchant` | `CompanyWeb` | مسموح عبر `CompanyWeb` فقط |
| `Driver` | `Mobile` | مسموح عبر `Mobile` فقط |
| `TransportOffice` | `OfficeWeb` | مسموح عبر `OfficeWeb` فقط |
| `TransportCompany` | `TransportCompanyWeb` | مسموح عبر `TransportCompanyWeb` فقط |

### 3.2 آلية فرض القنوات في Backend (`Channel Enforcement`)
- **لا يُعتمد على إخفاء الخيارات في الواجهة فقط.**
- يتم تعريف `enum ClientChannel { Mobile, CompanyWeb, OfficeWeb, TransportCompanyWeb, AdminWeb }`.
- تمرّر المنصة معرّف القناة عبر Header موحد (مثل `X-Hamoola-Client-Channel`) أو حقل صريح في `StartRegistrationRequest`، ويتم التحقق منه في `RegistrationEligibilityService` و`Login/Session`:
  - إذا طُلب `GET /api/user-management/account-types?channel=Mobile` ← يرجع `Customer`, `IndividualMerchant`, `Driver` فقط.
  - إذا أُرسل `StartRegistrationRequest(AccountType = "CompanyMerchant")` من قناة `Mobile` ← يرفض الطلب برمز خطأ **`403 Forbidden / AccountTypeNotAllowedForChannel`** (أو `422` حسب سياسة أخطاء التسجيل).
  - **حالة المنصات غير الجاهزة (`TransportCompanyWeb`, `CompanyWeb`, `OfficeWeb`):** تُعرّف القيم في الـ Backend وتُختبر عبر Integration Tests باستخدام Header القناة الصريح، دون اشتراط وجود واجهة الويب الفعلية وقت نشر Backend.
  - **حماية البيئة التطويرية:** يمكن ضبط خيار إعدادات `ChannelEnforcement:RequireChannelHeader` (مفعل افتراضياً في Production/Staging، وبسلوك صريح وموثق في الاختبارات) لمنع أي تجاوز غير مقصود.

---

## 4. تحليل توافق التصميم مع `AD-027` والتعديلات المطلوبة

تنص [architecture-decision-records.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md#L254-L295) (`AD-027`) على:
- **المتوافق بالكامل (يُحفظ كما هو):**
  1. مبدأ `AccountType` كمرجع وحيد الحقيقة (`Single Source of Truth`) وغير قابل للتغيير بعد الإنشاء.
  2. مبدأ `1:1` بين `UserProfile` والملف المتخصص.
  3. بقاء `Identity` محايدة تقنياً للمصادقة والأدوار الإدارية.
- **ما يتطلب تعديلاً وتحديثاً في `AD-027` (أو إصدار `AD-028` المكمل):**
  1. **توسيع الأنواع من 5 إلى 6:** استبدال `Individual` بـ `Customer`، وفصل `Commercial` إلى `IndividualMerchant` و`CompanyMerchant`.
  2. **إضافة مبدأ ربط القناة (`Channel Binding`):** إلزام Backend بفرض القناة المسموحة لكل `AccountType`.
  3. **إضافة مبدأ الفصل التجاري:** `CompanyMerchant` طالب خدمة نقل (`CompanyWeb`)، و`TransportCompany` مزود خدمة نقل (`TransportCompanyWeb`).
  4. **توثيق استبعاد `PlatformManager`:** تأكيد أنه دور إداري داخلي وليس نوع تسجيل عام.

---

## 5. معالجة بيانات بيئة التطوير الحالية (`hamoola_dev`) وخطة إعادة التهيئة النظيفة

### 5.1 واقع البيانات الحالية في `hamoola_dev` (فحص فعلي)
بناءً على الفحص المباشر لقاعدة البيانات `hamoola_dev`:
- إجمالي المستخدمين: **1,750** حساباً بين `2026-07-01` و`2026-11-25` (منها 1,048 `Individual`، 214 `Commercial`، 291 `Driver`، 49 `TransportOffice`، 148 `TransportCompany`).
- بفحص عينة الـ 214 حساب `Commercial`: جميعها أسماء اختبارية وتجريبية آلية (مثل `Oversized User`, `Phase8 Commercial Co`, `Recovery Commercial Entity`, `Restart User B`, `Doc User`, `Req User`, `Test User`, `Phase7 Retry Commercial`)، كما أن جميع الأعمدة في `commercial_profiles` (77 صفاً) فارغة (`NULL`)، ولا توجد أي بيانات إنتاجية حقيقية يجب الاحتفاظ بها.

### 5.2 القرار المعتمد: إعادة تهيئة نظيفة لبيئة التطوير دون حلول انتقالية
- **لا يوجد تحويل موثوق دون تخمين** لحسابات `Commercial` الاختبارية الـ 214 إلى `IndividualMerchant` أو `CompanyMerchant`.
- **لا نُدخل أي نوع انتقالي (`LegacyCommercial`) ولا أي استثناء لتغيير `AccountType`**؛ يبقى `AccountType` غير قابل للتغيير نهائياً بعد الإنشاء.
- **الإجراء المعتمد في Phase C1:**
  1. التحقق النهائي من خلو `hamoola_dev` و`hamoola_test` من أي بيانات إنتاجية أو مطلوبة.
  2. تنظيف/إعادة تهيئة جداول البيانات الاختبارية القديمة في `hamoola_dev` وتطبيق Migration النظيفة للأنواع الستة النهائية فقط (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`).
  3. إعادة بذر (`Re-Seed`) حسابات اختبارية نظيفة وموثقة لكل نوع من الأنواع الستة + المشرفين + الكتالوج المرجعي لأنشطة النقل والشحن واللوجستيات.

---

## 6. تصميم توثيق كل نوع حساب (ما يُعاد استخدامه وما هو جديد)

| النوع | الهوية الشخصية (`PersonalIdentity`) | مسار التوثيق المتخصص | ما يُعاد استخدامه من البنية الحالية | ما يُصمم جديداً |
| :--- | :--- | :--- | :--- | :--- |
| **`Customer`** | إلزامية (12 حقلاً + 4 صور) | لا يوجد ملف تجاري | **مكتمل 100%** (`PersonalIdentityDraft` + `VerificationCase`) | مواءمة اسم النوع إلى `Customer` فقط |
| **`Driver`** | إلزامية | رخصة القيادة + مركبة صالحة واحدة على الأقل (`1:N`) | **مكتمل 100%** (Phases B–E) | ربط Flutter بالمسارات المكتملة فقط |
| **`IndividualMerchant`** | إلزامية (هوية صاحب النشاط) | السجل التجاري الفردي (10 حقول) + صور السجل + فحص النشاط المؤهل | `UserProfileDraft`, `ProfileDocument`, `VerificationCaseIngestionService`, `VerificationDecisionService`, `VerificationRetryWorker` | `DraftSubjectType.IndividualMerchantCommercial`, التحقق من الـ 10 حقول، جدول/قائمة الأنشطة المؤهلة |
| **`CompanyMerchant`** | هوية **الممثل القانوني** (12 حقلاً + 4 صور) + إثبات الصفة | بيانات الشركة التجارية (16 حقلاً) + وثائق الشركة + فحص النشاط المؤهل | نفس محرك المسودات و`VerificationCase` و`Administration` | `DraftSubjectType.CompanyMerchantCommercial` + `CompanyMerchantProfile` + `AuthorizedRepresentative` + بوابة `CompanyWeb` |
| **`TransportOffice`** | هوية مدير المكتب | السجل التجاري + رخصة مكتب النقل | البنية الأولية في `UserProfileDraftService` و`TransportOfficeProfile` | استكمال قواعد التحقق الخاصة بمكاتب النقل في مرحلة لاحقة |
| **`TransportCompany`** | هوية المدير المفوض | السجل التجاري + رخصة مشغل الأسطول + الأسطول والمركبات | البنية الأولية في `TransportCompanyProfile` | استكمال قواعد شركة النقل ومنصة `TransportCompanyWeb` لاحقاً |

---

## 7. تصميم توثيق التاجر الفرد والشركة التجارية (`IndividualMerchant` & `CompanyMerchant Verification`)

### 7.1 الحقول والوثائق المطلوبة

#### أ) التاجر الفرد (`IndividualMerchant` — 10 حقول تجارية + هوية شخصية)
1. الاسم التجاري (`BusinessName`)
2. رقم السجل التجاري (`CommercialRegistrationNumber`)
3. النشاط التجاري الرئيسي (`PrimaryActivityCode` + `BusinessActivityName`)
4. جهة/مكتب الإصدار (`IssuingOffice`)
5. تاريخ الإصدار (`RegistrationDate`)
6. تاريخ الانتهاء/التجديد (`RenewalOrExpiryDate`)
7. العنوان التجاري (`RegisteredAddress`)
8. المدينة/المحافظة (`City` / `Governorate`)
9. وصف النشاط (`BusinessDescription`)
10. الرقم الضريبي (`TaxNumber` — اختياري أو وفق قواعد المرحلة، مع البطاقة الضريبية إن وُجدت)
- **الوثائق:** `CommercialRegistryFront`, `CommercialRegistryBack` (أو `CommercialRegistryPdf`) + وثائق الهوية الشخصية الـ 4 لصاحب النشاط.

#### ب) الشركة التجارية (`CompanyMerchant` — 16 حقلاً + هوية الممثل القانوني وإثبات الصفة)
1. الاسم القانوني للشركة (`CompanyLegalName`)
2. الاسم التجاري المختصر (`TradeName`)
3. الشكل القانوني (`LegalForm`: ذ.م.م، مساهمة، تضامن، إلخ — مستبعد منه المؤسسة الفردية)
4. رقم السجل التجاري (`CommercialRegistrationNumber`)
5. الرقم الضريبي (`TaxNumber`)
6. رمز النشاط التجاري المؤهل (`PrimaryActivityCode`) + الأنشطة المسجلة (`SecondaryActivityCodes` / نص الأنشطة)
7. جهة/مكتب الإصدار (`IssuingOffice`)
8. تاريخ التأسيس/الإصدار (`RegistrationDate`)
9. تاريخ الانتهاء/التجديد (`RenewalOrExpiryDate`)
10. المحافظة/المدينة (`Governorate` / `City`)
11. العنوان الرسمي المسجل (`RegisteredAddress`)
12. البريد الإلكتروني الرسمي للشركة (`OfficialEmail`)
13. هاتف الشركة الرسمي (`OfficialPhone`)
14. وصف النشاط اللوجستي/التجاري (`BusinessDescription`)
15. صفة الممثل القانوني (`RepresentativeCapacity`: مدير عام / شريك مفوض / وكيل مفوض)
16. بيانات الممثل القانوني: الاسم الكامل + نوع ورقم الهوية + تاريخ انتهاء التفويض (`AuthorizationExpiryDate`)
- **الوثائق الإلزامية لـ `CompanyMerchant`:**
  - `CommercialRegistryPdf` (أو `Front` + `Back`)
  - `TaxCard` (البطاقة الضريبية)
  - `RepresentativeAuthorization` (عقد تأسيس / تفويض رسمي / توكيل مصدق يثبت صفة الممثل القانوني)
  - وثائق الهوية الشخصية الـ 4 للممثل القانوني (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`)

### 7.2 الأنشطة التجارية المؤهلة (Configurable Reference Catalog — مقيد بالنقل واللوجستيات)
- يُنشأ جدول مرجعي مركزي `commercial_activity_catalog` في `UserManagement` (قابل للإدارة والتعديل من الإدارة بدون إعادة نشر الكود):
  - `Id`, `Code` (مهيأ لدعم الأكواد الرسمية اليمنية عند اعتمادها لاحقاً), `NameAr`, `NameEn`, `Category` (نقل، شحن، خدمات لوجستية، تخليص جمركي/مناولة، توزيع ونقل بضائع مرتبط بالشحن), `IsEligibleForMerchant`, `IsActive`.
- **القاعدة الصارمة المعتمدة:**
  - **تقتصر الأنشطة المؤهلة على الأنشطة المرتبطة بالنقل والشحن والخدمات اللوجستية فقط.**
  - **لا تُعتمد تجارة الجملة أو التجزئة أو المصانع أو الاستيراد والتصدير كأنشطة مؤهلة تلقائياً** لمجرد ارتباطها بالتجارة العامة.
  - يكفي وجود **نشاط مؤهل واحد على الأقل** ضمن الأنشطة المسجلة في السجل التجاري، مع **مراجعة إدارية إلزامية** من `VerificationReviewer` لمطابقة السجل التجاري المرفق مع النشاط المختار.
  - لا تُقفل القائمة نهائياً في الكود؛ تدعم إضافة/تعديل التصنيفات والأكواد اليمنية الرسمية لاحقاً ديناميكياً.

### 7.3 فصل مسار `CompanyMerchant` عن `TransportCompany`
- في `CompanyMerchant`: **يُمنع** قبول أو طلب رخصة نقل برّي (`TransportAuthorityLicensePdf`) أو ربط مركبات أو سائقين أو أسطول.
- أي حساب `CompanyMerchant` يحاول استدعاء Endpoints الأساطيل أو تقديم عروض نقل يُرفض صراحةً (`403 Forbidden`).

---

## 8. تصميم APIs وعقودها (API Contracts)

### 8.1 عقود التسجيل وأنواع الحسابات
1. **`GET /api/user-management/account-types?channel={Mobile|CompanyWeb|OfficeWeb|TransportCompanyWeb}`**
   - يرجع فقط الأنواع المسموحة للقناة المطلوبة (وإذا غابت القناة في الاستعلام، يرجع قائمة غير شاملة لـ `PlatformManager` أو يفرض القناة حسب الإعداد).
2. **`POST /api/user-management/registrations`**
   - Header إلزامي: `X-Hamoola-Client-Channel: Mobile | CompanyWeb | OfficeWeb | TransportCompanyWeb`.
   - يرفض أي تعارض بين `AccountType` والقناة برمز `AccountTypeNotAllowedForChannel`.
3. **`GET /api/user-management/commercial-activities`**
   - يرجع قائمة الأنشطة التجارية المؤهلة النشطة من `commercial_activity_catalog` لعرضها في `Mobile` (`IndividualMerchant`) و`CompanyWeb` (`CompanyMerchant`).

### 8.2 عقود مسودة التوثيق التجاري والممثل القانوني (إعادة استخدام `/api/user-management/profiles/me/draft`)
بدلاً من اختراع بنية جديدة، نُبقي نمط المسودات الموحد (`expectedEditVersion` + Optimistic Concurrency + `readiness` + `submit`):
- **`PUT /api/user-management/profiles/me/draft/identity`**: للهوية الشخصية (صاحب النشاط في `IndividualMerchant` أو الممثل القانوني في `CompanyMerchant`).
- **`PUT /api/user-management/profiles/me/draft/commercial-merchant`** *(بديل منظم ومحدد لـ `/specialized`)*:
  - يقبل `IndividualMerchantPayload` (10 حقول) أو `CompanyMerchantPayload` (16 حقلاً + بيانات الممثل القانوني)، مع تحقق صارم حسب `UserProfile.AccountType`.
- **`POST /api/user-management/profiles/me/draft/documents`**:
  - يدعم رفع `CommercialRegistryPdf`, `CommercialRegistryFront`, `CommercialRegistryBack`, `TaxCard`, `RepresentativeAuthorization` (إلزامي لـ `CompanyMerchant`).
- **`GET /api/user-management/profiles/me/draft/readiness`** و**`POST /api/user-management/profiles/me/draft/submit`**:
  - ينشئ لقطة `VerificationSnapshot` ويرسل قضية إلى `Administration` بـ `DraftSubjectType`:
    - `IndividualMerchantCommercial = 6`
    - `CompanyMerchantCommercial = 7`
    *(مع بقاء `PersonalIdentity = 1` لطلب الهوية، بحيث لا تكتمل أهلية التاجر/الشركة إلا باعتماد الهوية + الاعتماد التجاري).*

### 8.3 عقود الإدارة (`Administration`)
- توسيع `VerificationDecisionService` و`VerificationRetryWorker` لدعم `DraftSubjectType = 6` و`7` عبر منسق `ICommercialVerificationCoordinator` لتحديث `IndividualMerchantProfile` / `CompanyMerchantProfile` وتحديث `UserProfile.VerificationStatus = Verified` عند تحقق شروط التوثيق الكاملة.
- إضافة Endpoint إداري لإدارة قائمة `commercial_activity_catalog` فقط (دون أي Endpoint لتغيير `AccountType` أو إعادة تصنيف حساب بعد إنشائه).

### 8.4 المسار التوافقي القديم (`GET /api/user-management/profiles/me`) والمسارات الرسمية البديلة
- يُعدّ `GET /api/user-management/profiles/me` مساراً توافقياً قديماً (**Deprecated**) يعتمد على `UserProfileApplicationService` الموروث، ولا يُعتمد مصدراً لحالة التوثيق أو المستندات أو الهوية الحالية.
- **المسارات الرسمية المعتمدة للواجهات والتكامل:**
  - الهوية الشخصية وحالة المسودة: `/api/user-management/profiles/me/draft`
  - التوثيق التجاري (`IndividualMerchant` / `CompanyMerchant`): `/api/user-management/merchants/me/draft/commercial`
  - رخصة القيادة وأهلية السائق: `/api/user-management/drivers/me/draft/license` و`/api/user-management/drivers/me/operational-eligibility`
  - المركبات (`TransportResources`): `/api/transport-resources/drivers/me/vehicle-drafts`

---

## 9. مخطط الكيانات والعلاقات المقترح (ERD)

```mermaid
erDiagram
    UserProfile ||--o| IndividualProfile : "1:1 (Customer)"
    UserProfile ||--o| IndividualMerchantProfile : "1:1 (IndividualMerchant)"
    UserProfile ||--o| CompanyMerchantProfile : "1:1 (CompanyMerchant)"
    UserProfile ||--o| DriverProfile : "1:1 (Driver)"
    UserProfile ||--o| TransportOfficeProfile : "1:1 (TransportOffice)"
    UserProfile ||--o| TransportCompanyProfile : "1:1 (TransportCompany)"
    UserProfile ||--o| UserProfileDraft : "1:1"
    UserProfile ||--o{ ProfileDocument : "1:N"
    UserProfile ||--o{ VerificationRequest : "1:N"
    CompanyMerchantProfile ||--o| AuthorizedRepresentative : "1:1"
    CommercialActivityCatalog ||--o{ MerchantSelectedActivity : "1:N"
    IndividualMerchantProfile ||--o{ MerchantSelectedActivity : "1:N"
    CompanyMerchantProfile ||--o{ MerchantSelectedActivity : "1:N"
```

### أبرز الجداول الجديدة/المحدثة في `user_management`:
1. `individual_merchant_profiles`: الحقول الـ 10 للتاجر الفرد + حالة الاعتماد التجاري (`IsCommercialApproved`, `ApprovedCommercialSnapshotId`).
2. `company_merchant_profiles`: الحقول الـ 16 للشركة التجارية + حالة الاعتماد التجاري (`IsCommercialApproved`, `ApprovedCommercialSnapshotId`).
3. `authorized_representatives`: ربط `1:1` مع `company_merchant_profiles` (الاسم، نوع ورقم الهوية، الصفة، `AuthorizationDocumentId`, تاريخ انتهاء التفويض، حالة التحقق).
4. `commercial_activity_catalog`: المرجع القابل للتهيئة لأنشطة النقل والشحن والخدمات اللوجستية المؤهلة فقط.
5. `merchant_selected_activities`: ربط M:N بين التاجر الفرد/الشركة التجارية والأنشطة المسجلة.
6. إزالة/استبدال جدول `commercial_profiles` العام الموروث بالجدولين المتخصصين (`individual_merchant_profiles` و`company_merchant_profiles`) بعد تنظيف بيانات التطوير.

---

## 10. صلاحيات الوصول والعزل بين الحسابات (Security & Isolation)

1. **عزل القنوات (`Channel Isolation`):**
   - `CompanyMerchant` مرفوض من تسجيل الدخول أو التسجيل عبر `Mobile`؛ و`Customer`/`IndividualMerchant`/`Driver` مرفوضون عبر `CompanyWeb`.
2. **عزل الموارد (`Role & AccountType Authorization`):**
   - `CompanyMerchant` يملك صلاحيات **طالب خدمة نقل** فقط (إنشاء طلبات شحن، إدارة حمولاته، استقبال ومقارنة العروض، التعاقد مع `Driver` أو `TransportOffice` أو `TransportCompany`).
   - يُمنع `CompanyMerchant` من الوصول إلى أي مسار يخص: إدارة الأسطول، المركبات، السائقين التابعين، أو تقديم عروض نقل على شحنات الغير.
3. **منع IDOR:** جميع مسارات `/profiles/me/*` والطلبات والعروض تستخدم `UserId` من JWT Token حصراً، وتتحقق من ملكية الكيان (`OwnerUserId == currentUserId`).
4. **عزل الإدارة:** `PlatformManager` / `Admin` / `VerificationReviewer` محصورون بـ `AdminWeb` ولا يظهرون في أي واجهة تسجيل عامة.

---

## 11. تصميم تجربة منصة الشركات التجارية (`CompanyWeb`) — *(مؤجل للمراحل المستقبلية — مرجع تصميمي فقط)*

> **ملاحظة نطاق:** هذا القسم موثّق كمرجع تصميمي مستقبلي فقط؛ **لا يشمل إنشاء مشروع `CompanyWeb` أو تطوير واجهاته ضمن Phase C1**.  
> **مبدأ حاسم:** `CompanyWeb` بوابة طالب خدمة نقل مؤسسي فقط — **بدون** إدارة أسطول أو مركبات أو سائقين أو موظفي تشغيل نقل.

### 11.1 خريطة الشاشات والرحلة الكاملة
1. **بوابة الدخول والتسجيل (`Auth`):**
   - شاشة الترحيب والدخول برقم الجوال وكلمة المرور.
   - شاشة إنشاء حساب شركة تجارية (`CompanyMerchant` فقط) ← OTP ← تأكيد كلمة المرور.
2. **معالج التوثيق المتدرج (`Verification Wizard`):**
   - **الخطوة 1:** بيانات الشركة التجارية (الـ 16 حقلاً + اختيار الأنشطة التجارية المؤهلة من الكتالوج).
   - **الخطوة 2:** بيانات الممثل القانوني (الهوية الشخصية 12 حقلاً + 4 صور + الصفة القانونية).
   - **الخطوة 3:** رفع المستندات الرسمية (`CommercialRegistryPdf`, `TaxCard`, `RepresentativeAuthorization`).
   - **الخطوة 4:** مراجعة الجاهزية (`Readiness`) والإرسال للمراجعة الإدارية.
3. **شاشة متابعة حالة التوثيق (`Verification Status Tracker`):**
   - عرض تفصيلي لحالة: (1) هوية الممثل القانوني، (2) السجل التجاري والتفويض.
   - في حالة الرفض أو طلب إجراء: عرض سبب الرفض بدقة لكل بند/مستند مع زر تعديل المسودة وإعادة الإرسال.
4. **لوحة التاجر (`Company Merchant Dashboard`):**
   - ملخص الشحنات النشطة، العروض الواردة بانتظار القرار، الشحنات قيد التنفيذ، وحالة التوثيق (حظر إنشاء الطلبات الحية قبل `Verified`).
5. **إنشاء طلبات النقل (`Create Shipment Request`):**
   - تفاصيل الحمولة (النوع، الوزن، الأبعاد، نوع الشاحنة المطلوبة)، نقاط الاستلام والتسليم، الجدول الزمني، الميزانية التقديرية/شروط الدفع.
6. **إدارة الحمولات (`Shipments Management`):**
   - حالات الحمولة (مسودة، منشورة، قيد تلقي العروض، تم القبول، قيد النقل، مكتملة، ملغاة) مع تتبع الحالة.
7. **استقبال ومقارنة العروض (`Offers & Quotes Inbox`):**
   - استعراض عروض الأسعار الواردة من السائقين المستقلين ومكاتب النقل وشركات النقل، مع مقارنة السعر والتقييم والتوقيت، وقبول أو رفض العرض.
8. **التعامل مع السائقين ومكاتب النقل (`Carrier Interaction`):**
   - عرض بيانات السائق/المكتب/شركة النقل المعتمدة للرحلة المقبولة، والتواصل/متابعة التسليم وتأكيد الاستلام والتقييم.

---

## 12. خطة الاختبارات ومعايير القبول (Test Plan & Acceptance Criteria)

1. **Unit Tests:**
   - التحقق من قواعد `RegistrationEligibilityService` لـ 6 أنواع + رفض `PlatformManager` + فرض `Channel Enforcement`.
   - التحقق من قواعد الحقول الـ 10 (`IndividualMerchant`) والـ 16 (`CompanyMerchant`) ووثيقة التفويض، ووجود نشاط مؤهل واحد على الأقل.
2. **Architecture Tests:**
   - التأكد من بقاء `CompanyMerchant` داخل حدود `UserManagement` و`Shipping/Orders` كطالب خدمة دون أي اعتماد على كيانات الأسطول في `TransportResources`.
3. **Integration & HTTP Tests:**
   - اختبار `GET /account-types?channel=...` لكل قناة.
   - اختبار `403/422` عند محاولة تسجيل `CompanyMerchant` من `Mobile` أو `Customer` من `CompanyWeb`.
   - دورة كاملة (E2E): تسجيل `CompanyMerchant` ← مسودة الممثل القانوني + الشركة + التفويض ← إرسال ← مراجعة واعتماد في `Administration` ← تحول `UserProfile` إلى `Verified`.
   - نفس الدورة لـ `IndividualMerchant` عبر قناة `Mobile`.
4. **Migration QA Tests (في Phase C1):**
   - اختبار إعادة تهيئة بيانات التطوير النظيفة وتطبيق Schema الأنواع الستة النهائية وإعادة البذر بنجاح، مع التحقق من رفض أي `AccountType` غير الأنواع الستة ومنع تغييره بعد الإنشاء.

---

## 13. الحالة التنفيذية وخارطة الطريق المعتمدة (Phase C1: Backend Only)

1. **القاعدة المعمارية الحاسمة:**
   - اعتماد الأنواع الستة النهائية فقط (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) مع ثبات `AccountType` المطلق بعد الإنشاء، وإلغاء `LegacyCommercial` بالكامل.
2. **نطاق Phase C1 (Backend فقط — قيد الاعتماد):**
   - تحديث `UserAccountType` + `Channel Enforcement` + إعادة تهيئة بيانات التطوير النظيفة (`hamoola_dev`) + ملفات `IndividualMerchant` و`CompanyMerchant` + توثيق الممثل القانوني + كتالوج الأنشطة التجارية (نقل/شحن/لوجستيات فقط) + تكامل `Administration` + تحديث `AD-027` (`AD-031`) + الاختبارات.
3. **المؤجل للمراحل المستقبلية:**
   - واجهات `Mobile` (Flutter) و`CompanyWeb` و`OfficeWeb` و`TransportCompanyWeb` مؤجلة بالكامل خارج Phase C1.

*التفاصيل التنفيذية الكاملة لـ Phase C1 موثّقة في: [account-types-phase-c1-backend-execution-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/account-types-phase-c1-backend-execution-plan.md).*
3. **قائمة الأنشطة التجارية الأولية (Seed Data):**
   - هل نبدأ بقائمة أولية مبدئية قابلة للتعديل (مثلاً: تجارة الجملة، التوريدات الغذائية، مواد البناء، الاستيراد والتصدير، المصانع، التخليص واللوجستيات) لحين تزويدنا بالتصنيف الرسمي اليمني المعتمد؟

