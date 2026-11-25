# Hamoola Platform — Architectural Decision Impact Analysis
## تحليل أثر القرار المعماري AD-027: توحيد أنواع الحسابات الخمسة الرسمية

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** إدارة المستخدمين (`Hamoola.UserManagement`) بالتكامل مع الهوية (`Hamoola.Identity`)  
**المرحلة:** المرحلة الثالثة — إدارة المسودات (Phase 3: Draft Management)  
**معرف القرار:** `AD-027`  
**تاريخ التحليل:** 24 نوفمبر 2026  
**طبيعة المهمة:** تحليل وتوثيق معماري شامل فقط (Zero Code / DB Execution)  
**المراجع الحاكمة:** `AD-013`, `AD-014`, `AD-015`, `AD-022`, `AD-023`, `AD-024`, `AD-027`, `SC-01`

---

## 1. ملخص القرار المعماري AD-027 (AD-027 Summary)

يقضي القرار المعماري المعتمد **`AD-027`** بإنهاء حالة الازدواجية والتشتت في تمثيل أنواع الحسابات داخل منصة حمولة، وحسم الانتقال من النموذج التقني الموروث من المرحلة الأولى إلى نموذج نظيف ومباشر:

1. **الأنواع الخمسة الرسمية المباشرة:**
   يحتوي التعداد `AccountType` على **الأنواع الخمسة المعتمدة مباشرة دون أي تصنيفات وسيطة**:
   - `Individual` (طالب خدمة أفراد).
   - `Commercial` (طالب خدمة منشآت وشركات تجارية).
   - `Driver` (سائق مهني مستقل).
   - `TransportOffice` (مكتب وسيط شحن بضائع).
   - `TransportCompany` (شركة نقل مشغلة لأسطول شاحنات).
2. **الملكية المعمارية الحصرية:**
   - موديول `UserManagement` هو **المالك الوحيد** لـ `AccountType`.
   - كيان `UserProfile` يخزن `AccountType` كحقل رسمي وحيد لنوع الحساب.
   - موديول `Identity` محايد أمنياً ولا يملك أي نوع حساب.
3. **الاقتران المباشر والقطعي بالملف التخصصي (Strict 1:1 Mapping):**
   كل `AccountType` يحدد وينشئ سجلاً تخصصياً واحداً مطابقاً له حصراً:
   - `Individual` -> `IndividualProfile`
   - `Commercial` -> `CommercialProfile`
   - `Driver` -> `DriverProfile`
   - `TransportOffice` -> `TransportOfficeProfile`
   - `TransportCompany` -> `TransportCompanyProfile`
4. **تطهير النموذج وإلغاء الازدواجية:**
   - إلغاء الحاجة نهائياً إلى `RequesterProfileType`.
   - إلغاء حقل `ProfileType` المستقل المكرر في الكيانات وقاعدة البيانات.
   - إلغاء خدمة الوساطة `ProfileTypeResolver` بصيغتها الحالية.
   - الحظر القاطع لوجود أي حالة برمجية أو فيزيائية يمكن فيها أن يشير `AccountType` إلى نوع ويكون الملف التخصصي لنوع آخر.
5. **الحدود المعمارية وقواعد الأمان:**
   - `AccountType` تصنيف دوميني للمستخدم ولا يمثل Security Role أو إذن صلاحيات أمني.
   - `AccountType` لا يعني أن الحساب موثق أو معتمد.
   - نوع الحساب نهائي وثابت (`Immutable`) ولا يتغير بعد اكتمال التسجيل.
   - استمرار عزل ملكية الأصول في `TransportResources` (المركبات مستقلة عن السائق وعلاقات السائقين بالشركات مستقلة).
   - الحفاظ التام والكامل على قواعد التعافي وإعادة المحاولة في `AD-022`.

---

## 2. مرجع ADR المحدث في سجل القرارات (ADR Record Reference)

تم توثيق القرار رسمياً في الوثيقة المرجعية للمشروع:  
[docs/architecture/architecture-decision-records.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md#L26)

- **رقم القرار:** `AD-027`
- **الحالة:** معتمد (Approved)
- **الموديول المستهدف:** `Hamoola.UserManagement`
- **نص التوثيق:** أُدرج القرار في فهرس القرارات بالسطر 28، وفي تفاصيل السجل بالأسطر 244-282 شاملاً السياق، والقرار، والبدائل التي تم استبعادها (مثل استمرار الوسيط التقني)، والنتائج المعمارية والتشغيلية المترتبة عليه.

---

## 3. مواءمة السيناريو SC-01 مع AD-027 (SC-01 Alignment)

تم تحديث وثيقة السيناريو المعماري:  
[docs/architecture/user-management/scenarios/phase-03/SC-01-draft-initialization.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-01-draft-initialization.md)

### أبرز المواءمات المنفذة في الوثيقة:
1. **القسم 1.1:** إعادة صياغة القسم ليعكس الأنواع الخمسة المباشرة واقترانها القطعي بالملفات التخصصية وفق `AD-027`، وإلغاء شرح الوسيط `ServiceRequester`.
2. **الشروط المسبقة (القسم 2):** تحديث الشرط الثاني ليصبح: *«اختيار المستخدم نوعاً واحداً صحيحاً من أنواع الحسابات الخمسة المعتمدة: (Individual, Commercial, Driver, TransportOffice, TransportCompany)»*.
3. **القرارات المعمارية (`SC-01-D4` و `SC-01-D5`):**
   - تحديث `SC-01-D4` ليربط إنشاء السجل التخصصي مباشرة بـ `AccountType` دون وسيط ودون حقل `ProfileType` مستقل.
   - تحديث `SC-01-D5` ليرسخ ثبات ونهائية نوع الحساب في حقل `UserProfile.AccountType` حصراً.
4. **مصفوفة الكيانات (القسم 5):** إزالة حقل `ProfileType` من كيان `UserProfile`، وتأكيد احتواء الجدول على `AccountType` فقط.
5. **مصفوفة معايير القبول (القسم 7):**
   - **`AC-SC01-01`:** إنشاء حساب فردي (`Individual`) مع اقتران مباشر بسجل `individual_profiles`.
   - **`AC-SC01-02`:** إنشاء حساب تجاري (`Commercial`) مع اقتران مباشر بسجل `commercial_profiles`.
   - **`AC-SC01-03`:** إنشاء حساب سائق (`Driver`) مع اقتران مباشر بسجل `driver_profiles` وخلوه من المركبات.
   - **`AC-SC01-04`:** إنشاء حساب مكتب نقل (`TransportOffice`) مع اقتران مباشر بسجل `transport_office_profiles`.
   - **`AC-SC01-05`:** إنشاء حساب شركة نقل (`TransportCompany`) مع اقتران مباشر بسجل `transport_company_profiles`.
   - **`AC-SC01-10`:** ضبط ثبات `AccountType` ومنع تغييره عبر واجهات وبرمجيات النظام ونماذج الدومين (`Domain Invariance`).

---

## 4. قائمة الملفات والمواضع البرمجية المتأثرة في الكود الحالي (Code Impact Analysis)

أظهر الفحص الدقيق والعميق للكود المصدري في `Hamoola-Backend/Backend/` تأثر المواضع التالية عند الشروع في التنفيذ البرمجي:

| م | الملف المستهدف | الأسطر الحالية | الوضع الحالي (Current State) | التغيير المطلوب وفق AD-027 | سبب التغيير والمكونات المتأثرة |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `RegistrationProcess.cs`<br>`UserManagement/Domain/Entities/` | الأسطر 3-15 | `UserAccountType` يحتوي 4 قيم (`ServiceRequester`, `Driver`, `TransportOffice`, `TransportCompany`)، ووجود `RequesterProfileType`. | إعادة تسمية التعداد إلى `AccountType` وضمه للأنواع الخمسة مباشرة، وحذف `enum RequesterProfileType`. | أساس دومين الحسابات؛ يؤثر على `RegistrationProcess` وخدمات التسجيل. |
| **2** | `UserProfile.cs`<br>`UserManagement/Domain/Entities/` | الأسطر 3-20 | وجود `enum UserProfileType`، وكيان `UserProfile` يحمل الحقول الثلاثة: `AccountType`, `RequesterProfileType`, `ProfileType`. | حذف `enum UserProfileType`، وحذف حقلي `RequesterProfileType` و `ProfileType` من `UserProfile`، والاحتفاظ بـ `AccountType` فقط. | إزالة الازدواجية وتحقيق التماسك؛ يؤثر على كل استعلام يقرأ نوع الملف. |
| **3** | `ProfileTypeResolver.cs`<br>`UserManagement/Application/Features/Profiles/` | الأسطر 6-17 | صنف يطابق بين `(AccountType, RequesterProfileType)` ليعيد `UserProfileType` (مع إسقاط شركة النقل). | حذف الصنف والواجهة `IProfileTypeResolver` بالكامل؛ واستبدالها باقتران مباشر أو Factory بسيط عند الحاجة. | انتفاء الحاجة للوساطة وفق البند 4 من AD-027. |
| **4** | `UserProfileCreationService.cs`<br>`UserManagement/Application/Features/Profiles/` | الأسطر 8، 24، 57-60، 75-86 | استدعاء `profileTypeResolver.Resolve`، فحص تطابق 3 حقول، وعمل `switch` على `UserProfileType` يسقط `TransportCompany`. | إزالة محلل الأنواع، حقن `ITransportCompanyProfileStore`، وعمل `switch` مباشر على `request.AccountType` بالأنواع الخمسة. | إغلاق ثغرة شركة النقل وتفعيل الاقتران المباشر 1:1. |
| **5** | `RegistrationApiEndpoints.cs`<br>`UserManagement/APIs/Endpoints/` | الأسطر 18-40، 329 | إرجاع `ServiceRequester` متفرعاً إلى فردي وتجاري، وإسقاط شركة النقل. | تحديث `GET /account-types` لتعيد الأنواع الخمسة مباشرة كخيارات متساوية، وتحديث DTOs التسجيل. | توحيد واجهات العميل؛ يؤثر على Flutter والويب. |
| **6** | `RegistrationContracts.cs`<br>`UserManagement/Application/Features/Registration/` | الأسطر 25، 116، 170-174 | `CreateUserProfileRequest` و `StartRegistrationRequest` تطلب `RequesterProfileType`. | إزالة `RequesterProfileType` من كافة طلبات واستجابات التسجيل. | تبسيط عقود التطبيق. |
| **7** | `RegistrationEligibilityService.cs`<br>`UserManagement/Application/Features/Registration/` | الأسطر 14-25 | فحص خاص بـ `accountType == UserAccountType.ServiceRequester` واشتراط تحديد النوع الفرعي. | التحقق من صحة `AccountType` مباشرة من بين القيم الخمس دون منطق تفريع خاص بطالب الخدمة. | إزالة التعقيد الشرطي في التحقق. |
| **8** | `ProfileManagementContracts.cs`<br>`UserManagement/Application/Features/Profiles/` | الأسطر 25-27، 42 | كائن `UserProfileView` يحمل `AccountType`, `RequesterProfileType`, `ProfileType`. | حذف `RequesterProfileType` و `ProfileType` من كائن العرض، وإبقاء `AccountType`. | تنظيف عقود واجهات استعراض الملف الشخصي. |
| **9** | `UserProfileConfiguration.cs`<br>`UserManagement/Infrastructure/Configurations/` | الأسطر 19-21 | تكوين أعمدة `account_type`, `requester_profile_type`, `profile_type`. | إلغاء تكوين `requester_profile_type` و `profile_type`، وضبط `account_type` ليخزن التعداد الجديد. | مطابقة قاعدة البيانات مع الدومين. |
| **10** | `RegistrationProcessConfiguration.cs`<br>`UserManagement/Infrastructure/Configurations/` | الأسطر 17-18 | تكوين أعمدة `account_type` و `requester_profile_type`. | إلغاء تكوين `requester_profile_type`. | تنظيف جدول عمليات التسجيل. |
| **11** | `UserManagementModuleExtensions.cs`<br>`UserManagement/Infrastructure/` | السطر 80 | تسجيل `services.AddSingleton<IProfileTypeResolver, ProfileTypeResolver>()`. | حذف تسجيل المحلل من حاوية الـ DI. | تنظيف تسجيل الخدمات. |
| **12** | `HamoolaWebApplicationFactory.cs`<br>`tests/Hamoola.Api.IntegrationTests/Infrastructure/` | الأسطر 70-120 | دالة مساعدة `CreateUserAsync` تأخذ `accountType` و `requesterProfileType`. | تحديث الدالة لتأخذ `AccountType` المباشر فقط من الأنواع الخمسة. | يؤثر على كافة اختبارات التكامل في المنظومة. |
| **13** | `UserProfileCreationTests.cs`<br>`tests/Hamoola.UserManagement.Tests/Unit/Features/Profiles/` | الأسطر 12-18، 61-66، 136 | اختبارات فحص حالات الوساطة والمحلل وحالات الخطأ الثلاثية. | إعادة كتابة حالات الاختبار لتفحص الأنواع الخمسة المباشرة واقترانها بالسجلات التخصصية. | تحديث اختبارات الوحدة. |
| **14** | `UserManagementApiIntegrationTests.cs`<br>`tests/Hamoola.Api.IntegrationTests/UserManagement/` | الأسطر 43-46، 321، 390، 486 | التحقق من وجود `ServiceRequester` وتمرير `CommercialRequester` في إنشاء المستخدمين. | استبدال `ServiceRequester` بـ `Individual` و `Commercial` مباشرة والتأكد من إرجاع الأنواع الخمسة. | تحديث اختبارات الـ HTTP Integration. |
| **15** | `IdentityApiIntegrationTests.cs`<br>`tests/Hamoola.Api.IntegrationTests/Identity/` | الأسطر 27، 49، 92، 109، 151 | إنشاء مستخدمين تجريبيين باستخدام `UserAccountType.ServiceRequester`. | استبدال القيمة بـ `AccountType.Individual`. | ضمان استمرار نجاح اختبارات موديول الهوية. |

---

## 5. تحليل قاعدة البيانات والبيانات الحالية (Database & Data Analysis)

تم إجراء استعلامات تشخيصية حية وآمنة تماماً للقراءة فقط (`Read-Only Inspection`) على قاعدة بيانات التطوير النشطة `hamoola-dev-pg`، وجاءت النتائج كالتالي:

### 5.1 فحص الجداول والأعمدة المتأثرة
1. **جدول `user_management.user_profiles`:**
   - يحتوي حالياً على 3 أعمدة مرتبطة بنوع الحساب:
     - `account_type`: نوعه `varchar(50)`، غير قابل للقيمة الفارغة (`NOT NULL`).
     - `requester_profile_type`: نوعه `varchar(50)`، يقبل القيمة الفارغة (`NULLABLE`).
     - `profile_type`: نوعه `varchar(50)`، غير قابل للقيمة الفارغة (`NOT NULL`).
   - الفهارس المرتبطة: لا توجد فهارس خاصة على هذه الأعمدة الثلاثة (الفهرس الوحيد على `user_id`).
2. **جدول `user_management.registration_processes`:**
   - يحتوي على عمودين: `account_type` (`NOT NULL`) و `requester_profile_type` (`NULLABLE`).
3. **الجداول التخصصية الخمسة:**
   - `individual_profiles`, `commercial_profiles`, `driver_profiles`, `transport_office_profiles`, `transport_company_profiles`.
   - كل جدول منها مرتبط بمفتاح أجنبي `user_profile_id` يشير إلى `user_profiles(id)` مع خاصية `ON DELETE CASCADE`.

### 5.2 فحص البيانات الحالية (Live Data Verification)
- **جدول `user_management.registration_processes`:** فارغ تماماً (**0 سجلات**).
- **الجداول التخصصية الخمسة:** فارغة تماماً (**0 سجلات** في جميعها).
- **جدول `user_management.user_profile_drafts`:** فارغ تماماً (**0 سجلات**).
- **جدول `user_management.user_profiles`:** يحتوي على **25 سجلاً** مسجلة في 23 نوفمبر 2026.
- **توزيع البيانات الحالية في `user_profiles`:**
  - جميع السجلات الـ 25 تحمل القيم التالية حصراً:
    - `account_type` = `'ServiceRequester'`
    - `requester_profile_type` = `NULL`
    - `profile_type` = `'IndividualRequester'`
  - **الاستنتاج الحاسم:** لا توجد أي بيانات تجارية أو سائقين أو مكاتب أو شركات نقل في قاعدة البيانات الحالية، وجميع الحسابات القائمة هي حسابات أفراد تجريبية نتجت عن اختبارات التكامل السابقة.

---

## 6. خطة الترحيل المقترحة لقاعدة البيانات (Migration Plan — Non-Executed)

بناءً على نتائج فحص البيانات، تم إعداد خطة ترحيل دقيقة تضمن عدم فقدان أي بيانات والحفاظ التام على النزاهة العلائقية، **على ألا يتم تنفيذها إلا في تذكرة التطوير المخصصة لاحقاً**:

### المرحلة 1: النسخ الاحتياطي ونقطة الاستعادة (Pre-Migration Backup)
- أخذ نسخة احتياطية كاملة من مخطط `user_management`:
  ```bash
  docker exec hamoola-dev-pg pg_dump -U postgres -d hamoola_dev -n user_management -f /backup/user_management_pre_ad027.sql
  ```

### المرحلة 2: ترحيل البيانات الحالية (Data Migration Script)
نظراً لأن السجلات الـ 25 الحالية تحمل `account_type = 'ServiceRequester'` وقيمة `profile_type = 'IndividualRequester'`، يتم تنفيذ استعلام تحويل قيمي آمن قبل تعديل بنية الأعمدة:
```sql
-- 1. تحديث حسابات الأفراد
UPDATE user_management.user_profiles
SET account_type = 'Individual'
WHERE profile_type = 'IndividualRequester' OR requester_profile_type = 'IndividualRequester';

-- 2. تحديث الحسابات التجارية (احترازياً إن وجدت لاحقاً)
UPDATE user_management.user_profiles
SET account_type = 'Commercial'
WHERE profile_type = 'CommercialRequester' OR requester_profile_type = 'CommercialRequester';

-- 3. في حال وجود عمليات تسجيل في registration_processes
UPDATE user_management.registration_processes
SET account_type = 'Individual'
WHERE requester_profile_type = 'IndividualRequester' OR account_type = 'ServiceRequester';

UPDATE user_management.registration_processes
SET account_type = 'Commercial'
WHERE requester_profile_type = 'CommercialRequester';
```

### المرحلة 3: ترحيل بنية المخطط (Schema Migration via EF Core)
توليد Migration جديد باسم `ApplyAD027AccountTypeUnification` ينفذ التالي:
1. إسقاط العمود `requester_profile_type` من جدول `user_profiles`.
2. إسقاط العمود `profile_type` من جدول `user_profiles`.
3. إسقاط العمود `requester_profile_type` من جدول `registration_processes`.
4. ضبط عمود `account_type` ليقبل القيم الخمس المعتمدة حصراً:
   `Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`.
5. (اختياري احترازي): إضافة قيد فحص في قاعدة البيانات (`CHECK Constraint`):
   ```sql
   ALTER TABLE user_management.user_profiles
   ADD CONSTRAINT chk_user_profiles_account_type 
   CHECK (account_type IN ('Individual', 'Commercial', 'Driver', 'TransportOffice', 'TransportCompany'));
   ```

---

## 7. أثر القرار على الـ APIs والتكاملات والاختبارات (APIs & Integrations Impact)

### 7.1 واجهات برمجة التطبيقات (APIs)
1. **واجهة استعراض الأنواع `GET /api/user-management/account-types`:**
   - **السابق:** تعيد قائمة هرمية تحتوي `ServiceRequester` وبداخله خيارات فرعية.
   - **الجديد:** تعيد قائمة مسطحة ومباشرة من 5 عناصر واضحة ومترجمة (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`).
2. **واجهات التسجيل (`/phone/validate`, `/phone/start`, `/complete`):**
   - العميل يرسل `accountType` بقيمته المباشرة (مثلاً `"Commercial"` أو `"Driver"`).
   - إلغاء حقل `requesterProfileType` من جسم الطلب (`RequestBody`).
3. **واجهات استعراض وتحديث الملف الشخصي (`/profiles/me`):**
   - حقل `accountType` في الـ JSON سيعيد القيمة الواضحة مباشرة للمستخدم والمشرف، دون تشويش بوجود حقلين لنوع الحساب ونوع الملف.

### 7.2 التكامل بين الموديولات (Cross-Module Integration)
- **مع `Identity`:** لا يوجد أي أثر سلبي؛ لأن الهوية لا تعرف نوع الحساب أصلاً، وتتعامل مع المستخدمين برقم الهاتف و `IdentityUserId`.
- **مع `TransportResources`:** توافق تام؛ حيث يرتبط السائق بملف `DriverProfile` مباشرة، وترتبط شركة النقل بملف `TransportCompanyProfile`، مما يسهل التحقق من صلاحيات إدارة الأساطيل دون الحاجة لفك شفرة `ProfileType`.
- **مع `Administration`:** واجهات التدقيق الإداري ستتعامل مع نوع حساب موحد وثابت يطابق واقع السجلات الرسمية والتراخيص.

### 7.3 تطبيقات العميل المؤجلة (Flutter & Web)
- تبسيط شاشة اختيار نوع الحساب في تطبيق الموبايل؛ حيث تعرض للمستخدم 5 بطاقات اختيار مباشرة وواضحة، دون شاشات متداخلة تسأله هل أنت طالب خدمة ثم تسأله فردي أم تجاري.
- تقليل منطق التفرع (`Branching Logic`) في كود Dart وحزم إدارة الحالة (Bloc/Riverpod).

### 7.4 منظومة الاختبارات الآلية
- يتطلب تعديل دوال إعداد الاختبارات `HamoolaWebApplicationFactory.CreateUserAsync` لتمرير `AccountType` المباشر.
- تظل اختبارات الـ Unit واختبارات الـ Integration (البالغ عددها 158 اختباراً) قادرة على النجاح بنسبة 100% بعد تحديث بيانات المدخلات للأنواع الخمسة.

---

## 8. مصفوفة المخاطر والاعتماديات (Risks & Mitigations)

| المخاطر المحتملة (Risk) | مستوى الخطر | الإجراء المعماري الوقائي (Mitigation) |
| :--- | :---: | :--- |
| **كسر اختبارات التكامل القائمة التي تفترض `ServiceRequester`** | متوسط | تحديث دوال الاختبارات المساعدة في `HamoolaWebApplicationFactory` دفعة واحدة في تذكرة التنفيذ. |
| **محاولة تسجيل قديمة مخزنة في الذاكرة أثناء الترقية** | منخفض | ترحيل البيانات الحالية لـ `Individual` قبل تطبيق كود الـ Migration. |
| **تسرب استخدام غير موثق لـ `RequesterProfileType` في الواجهات** | منخفض | الاعتماد على تدقيق المترجم (Compiler Type Safety) في C# 13 و .NET 10؛ فحذف الحقل من DTOs سيكشف فوراً أي استدعاء متبقٍ أثناء البناء. |
| **إنشاء سجل تخصصي خاطئ لنوع الحساب** | منعدم | إلزام المعاملة الذرية في `UserProfileCreationService` بعمل اقتران قطعي 1:1 عبر `switch` صريح لا يقبل حالات افتراضية أو وسيطة. |

---

## 9. الترتيب الزمني المقترح للتنفيذ المستقبلي (Implementation Roadmap)

عند صدور الإذن بالتنفيذ البرمجي لـ Phase 3، يُقترح تنفيذ القرار وفق الخطوات المتسلسلة التالية:

```mermaid
flowchart TD
    Step1["1. تحديث Enums والكيانات في UserManagement.Domain"] --> Step2["2. تحديث العقود وDTOs في UserManagement.Application"]
    Step2 --> Step3["3. تحديث خدمة الإنشاء UserProfileCreationService ودمج شركة النقل"]
    Step3 --> Step4["4. حذف ProfileTypeResolver وتحديث تكوينات EF Core"]
    Step4 --> Step5["5. تنفيذ سكريبت ترحيل البيانات وتوليد Migration في PostgreSQL"]
    Step5 --> Step6["6. تحديث Endpoints وواجهات العرض في UserManagement.APIs"]
    Step6 --> Step7["7. تحديث دوال الاختبارات وتشغيل Architecture & Integration Tests"]
```

---

## 10. الأسئلة المفتوحة التي تتطلب موافقة صاحب المشروع (Open Questions)

بناءً على اعتماد AD-027 وحسم مسألة أنواع الحسابات، لم يتبقَ سوى الأسئلة المفتوحة المرتبطة بتفاصيل عقود واجهات الـ API لسيناريو SC-01:

1. **كود حالة HTTP للبوابة الأمنية المركزية (`SC-01-D13`):**
   - هل يُعتمد كود `409 Conflict` أم `422 Unprocessable Entity` أم `403 Forbidden` مخصص؟
2. **عقد ومسار نقطة نهاية استعلام حالة تهيئة الحساب (`AC-SC01-39`):**
   - هل يكون المسار `/api/user-management/registrations/status` أم `/api/user-management/profiles/me/initialization-status`؟
3. **سياسة تجربة المستخدم عند التسجيل بهاتف مسجل مسبقاً بمفتاح مختلف (`AC-SC01-12`):**
   - هل يُرد برفض تعارض مباشر أم توجيه في التطبيق لشاشة تسجيل الدخول واستعادة كلمة المرور؟
4. **التسمية الرسمية للحالة الأولية غير المعتمدة في `UserProfile`:**
   - هل تُثبت على `Unverified` (القيمة الحالية في قاعدة البيانات) أم `Initial`؟

---

## 11. التوصية المهنية الصريحة (Professional Recommendation)

1. **جاهزية القرار والتصميم:**
   - القرار المعماري **`AD-027`** محكم تماماً، ويحل جذرياً التعقيد والازدواجية الموروثة من المرحلة الأولى، ويعيد تطابق الكود وقاعدة البيانات مع الرؤية الوظيفية لمنصة حمولة.
   - وثيقة السيناريو المعماري **`SC-01-draft-initialization.md`** أصبحت الآن منسجمة بنسبة 100% مع AD-027 ومحررة من أي مسميات أو افتراضات ملغاة.
2. **الخطوة التالية المباشرة:**
   - نوصي بـ **اعتماد وثيقة SC-01 بصيغتها المنقحة الحالية رسمياً**.
   - تأجيل تنفيذ التعديلات البرمجية وترحيل قاعدة البيانات إلى مرحلة التنفيذ الفعلي المجدولة لـ Phase 3.
   - انتظار توجيه صاحب المشروع للانتقال إلى السيناريو التالي: `SC-02: استرجاع وعرض مسودة الملف الشخصي (Draft Retrieval & Display)`.

---
*تم إعداد هذا التقرير بدقة متناهية والتزام تام بالضوابط المعمارية لمنصة حمولة.*

