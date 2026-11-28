# خطة التنفيذ المرحلية الشاملة لموديول دورة حياة تسجيل وتوثيق شركات النقل
# (TransportCompany Verification & Registration Lifecycle Implementation Plan)

> **حالة التنفيذ المعتمدة:** **Phase 8 — Completed** (تم اعتماد الإغلاق الرسمي بتاريخ **28 نوفمبر 2026**، وذلك لنطاق تنفيذ والتحقق من **دورة تسجيل وتوثيق شركة النقل** فقط؛ ولا يعني هذا الإغلاق جاهزية النظام الكامل للإنتاج أو تنفيذ ميزات التشغيل والأسطول والسائقين).

---

## 1. الملخص التنفيذي (Executive Summary)

تمثل هذه الخثيقة **خطة التنفيذ الهندسية الشاملة والمرحلية** لتحويل وثيقة التصميم المعماري المعتمدة:
`docs/architecture/user-management/transport-company-verification-design.md`
إلى برمجيات تنفيذية متكاملة ومختبرة بنسبة 100% داخل منصة حمولة (`HamoolaProject`).

تستند الخطة إلى كافة القرارات الـ 28 المعتمدة رسمياً من صاحب المشروع (`TC-D1` إلى `TC-D28`)، والقرارات الفنية الختامية، مع الالتزام التام بتغطية **جميع السيناريوهات التصميمية الـ 39** الواردة في قسم الاختبارات.

تعتمد خطة التنفيذ استراتيجية **التقسيم المرحلي الموجه بالاعتماديات (Dependency-Driven Phased Implementation)**؛ حيث يتم تطوير المكونات وبناء الحل وكتابة الاختبارات ضمن مراحلها (`0` إلى `6`) مع ضمان عدم كسر البنية الحالية للأنظمة المشتركة في موديولات `Identity` و `UserManagement` و `Administration`، **ويُؤجَّل تشغيل كافة اختبارات Unit و Integration و E2E و Regression والتحقق الشامل حصراً إلى المرحلتين `7` و `8`** تنفيذاً للتوجيه المعتمد.

---

## 2. نطاق العمل وحدوده (Scope & Out of Scope)

### 2.1 ما يقع داخل نطاق العمل (In-Scope):
1. **تسجيل شركة النقل:** التسجيل برقم هاتف فريد غير مسجل، والتحقق عبر OTP، وإنشاء حساب مستخدم بنوع حساب `TransportCompany = 5` في `Identity`، وإنشاء ملف `UserProfile` في `UserManagement` (`TC-D18`).
2. **اعتماد الهوية الشخصية لممثل الشركة:** البوابة الإلزامية الأولى لتوثيق الحساب عبر موديول الإدارة (`TC-D19`).
3. **توثيق بيانات المنشأة الأساسية واعتمادها:** النموذج القانوني للشركة، رقم السجل التجاري، الرقم الضريبي، وثيقة السجل، والاعتماد الإداري كبوابة ثانية (`TC-D20`).
4. **حوكمة أنشطة النقل الستة:** اختيار الأنشطة المصرح بها للشركة من قائمة الأنشطة الستة المعتمدة، مع إمكانية إضافة أنشطة جديدة لاحقاً (`TC-D11`, `TC-D12`).
5. **إدارة دورات تراخيص الأنشطة الناقلة:** تقديم مسودات التراخيص ومراجعتها بشكل مستقل لكل نشاط ناقل، وحساب رقم الدورة التراكمي الكثيف ($MAX + 1$) دون فجوات عند التراجع (`TC-D2`, `TC-D5`, `TC-D8`, `TC-D9`).
6. **دورة حياة المسودة والحفظ التدريجي:** دعم الحفظ المرن والتدريجي في حالتي `Draft = 1` و `ActionRequired = 3`، وفرض الاكتمال الصارم عند الإرسال والاعتماد والرفض في `Submitted = 2`, `Approved = 4`, `FinalRejected = 5` (`TC-D21`).
7. **إدارة إصدارات التراخيص والتجديد المبكر:** إنشاء الإصدارات المعتمدة، والتحكم بمؤشرات الإصدارات (`active_effective_version_id`, `latest_approved_version_id`)، وتقييم الفعالية التشغيلية المباشرة (SSOT)، ومنع تداخل فترات السريان الشامل للشركة والنشاط بقيد الاستبعاد الزمني (`TC-D1`, `TC-D7`, `TC-D10`, `TC-D17`).
8. **حوكمة حالات الحساب والتراخيص:** مصفوفة الانتقال للحساب العام (`Active / Suspended / Disabled`)، والتعليق والإلغاء وإعادة التفعيل للتراخيص، وتأكيد نهائية حالة `Revoked`، والأرشفة عبر `is_current = false` باستهداف المعرّف المحدد عند التقديم الجديد (`TC-D22`, `TC-D23`, `TC-D24`, `TC-D25`, `TC-D26`, `TC-D27`, `TC-D28`).
9. **المعمارية الموحدة لحماية الوثائق وسلسلة الحيازة:** الكيان الوسيط `transport_company_license_draft_documents` و `transport_company_license_version_documents`، والتقييد الصارم `ON DELETE RESTRICT`، والتخزين غير التدميري WORM ببصمة SHA-256، وحفظ وثائق المرفوض نهائياً وتاريخ الاستبدال.
10. **التكامل الإداري والمعاملات الذرية وسجل التدقيق الرقابي:** مشاركة الاتصال والمعاملة المشتركة `sharedTx` بين `AdministrationDbContext` و `UserManagementDbContext`، وقفل الصفوف التشاؤمي، وتوثيق سجل التدقيق `AdminAuditLog`، والاسترداد الدائم عبر `VerificationDecisions` و`VerificationRetryWorker` (دون إنشاء جدول `outbox_messages`).
11. **المهام الخلفية والمجدولات اليومية:** المجدول اليومي للانتقال `Daily Transition Sweeper` مع حماية التزامن الذرية المشروطة بـ `xmin` ومراعاة توقيت الجمهورية اليمنية (`Asia/Aden` - UTC+3).
12. **خطة الاختبارات الشاملة للسيناريوهات الـ 39:** اختبارات الوحدة، الدومين، التكامل، التزامن، القيود، الأمان، وإلغاء المعاملات.

### 2.2 ما يقع خارج نطاق العمل تماماً (Out of Scope):
1. **العمليات التشغيلية للشحنات والنقل:** تسجيل الشاحنات والأسطول، توظيف السائقين، تسعير الشحنات، تتبع المركبات عبر GPS، أو إدارة الحمولات (تتبع موديولات `TransportResources` و `ShipmentOperations`).
2. **الاستثناءات التشريعية لتمديد التراخيص المنتهية:** استبعاد أي مهل تشغيلية تلقائية، وحظر تمديد الأهلية دون قرار حكومي رسمي صادر بموجب سياسة قانونية وتصميم مستقل.
3. **تطوير واجهات المستخدم Frontend الواسعة:** يقتصر العمل على عقود الـ Backend والـ APIs، مع تحديد عقود الـ DTOs اللازمة لرحلة التسجيل والتوثيق والمراجعة.
4. **تعديل الأنظمة المشتركة خارج نطاق TransportCompany:** يُحظر إجراء تعديلات كاسحة على جداول الموديولات الأخرى إلا بالقدر اللازم لتسجيل Subject Types المشتركة أو حقول الحساب المعتمدة.

---

## 3. خط الأساس المعماري الحالي والمكونات القائمة (Current Architecture Baseline)

بناءً على فحص الشيفرة البرمجية الفعلية في `Hamoola-Backend`:

### 3.1 هيكل الموديولات وسياقات البيانات (DbContexts):
- **`Hamoola.Identity`:** يدير جداول `identity.AspNetUsers` والمصادقة والتوكنات وخدمات التحقق من الهاتف OTP.
- **`Hamoola.UserManagement`:** يدير جداول `user_management.*` للملفات والمسودات وممثلي الشركات والتراخيص عبر `UserManagementDbContext`.
- **`Hamoola.Administration`:** يدير قضايا المراجعة والحجز والقرارات الإدارية وسجل التدقيق عبر `AdministrationDbContext`.
- **قاعدة البيانات:** كلا الموديولين يعملان على نفس قاعدة بيانات PostgreSQL (`hamoola_dev` على المنفذ 5434).

### 3.2 الوضع الحالي لكيانات شركات النقل:
- يوجد كيان قديم (`TransportCompanyProfile.cs`) يحتوي على: `UserProfileId`, `CommercialRegistrationNumber`, `TaxNumber`, بالإضافة إلى الحقول التاريخية القديمة: `FleetOperatorLicenseNumber`, `FleetOperatorLicenseExpiryDate`, `AuthorizedManagerName`. يُوسَّع هذا الكيان ليطابق معمارية `transport_company_profiles` المعتمدة، مع **الإبقاء الصريح على الحقول القديمة الثلاثة للتوافق العكسي وحفظ البيانات التاريخية (`No DROP COLUMN`)** واستبعادها تماماً من منطق التوثيق والتفويض والأهلية التشغيلية الجديد.
- لا توجد جداول أو كيانات حالياً لـ:
  * تراخيص شركات النقل `transport_company_licenses`.
  * إصدارات التراخيص `transport_company_license_versions`.
  * مسودات التراخيص `transport_company_license_drafts`.
  * مستندات مسودات التراخيص `transport_company_license_draft_documents`.
  * مستندات الإصدارات المعتمدة `transport_company_license_version_documents`.
  * مسودات توثيق المنشأة لشركة النقل.

### 3.3 المكونات المشتركة القابلة لإعادة الاستخدام الكامل:
- **دليل الكيانات القانونية للشركات (`CompanyLegalFormCatalog`):** تم إنشاؤه في Phase C2 / D1 ويعمل بكفاءة.
- **دليل جهات إصدار التراخيص (`TransportLicenseIssuingAuthority`):** تم إنشاؤه في Phase D1 ومسجل في قاعدة البيانات مع سجل تدقيقه.
- **كيان الممثل المفوض (`AuthorizedRepresentative` و `RepresentationBasis`):** جاهز وقابل للاستخدام لممثلي شركات النقل.
- **نظام قضايا المراجعة الإدارية (`VerificationCasesController`, `VerificationReviewService`, `VerificationClaimService`):** جاهز ويدعم حجز القضايا، مراجعتها، وإصدار القرارات.
- **سجل التدقيق الرقابي الإداري (`PostgreSqlAdminAuditStore` و `admin_audit_logs`):** جدول `administration.admin_audit_logs` موجود ومكوّن في PostgreSQL وتكتب فيه المتحكمات مباشرة، غير أن تسجيل `IAdminAuditStore` / `IAdminAuditService` لا يزال مربوطاً بـ `InMemoryAdminAuditStore` ولم يُنشأ `PostgreSqlAdminAuditStore` بعد؛ لذا فإن **توحيد التدقيق الدائم وتنفيذ `PostgreSqlAdminAuditStore` و`IAdminAuditWriter` هو عمل مطلوب استكماله ضمن النقطة الثانية وفق الخيار (أ)** وليس ميزة مكتملة حالياً.
- **خدمات التحقق من الهاتف وإدارة الحسابات في Identity:** جاهزة وتدعم تسجيل نوع الحساب `AccountType.TransportCompany`.

---

## 4. مصفوفة إعادة الاستخدام مقابل التطوير الجديد (Reuse vs New Development Matrix)

| المكون / النظام | حالته الراهنة | القرار المعماري | مبرر القرار وإجراءات التطوير |
|:---|:---:|:---:|:---|
| **`TransportCompanyProfile`** | موجود بهيكل قديم وبدائي | **توسيع وتحديث معماري مع الحفاظ التاريخي** | الإبقاء على الحقول القديمة (`FleetOperatorLicenseNumber`, `FleetOperatorLicenseExpiryDate`, `AuthorizedManagerName`) للتوافق العكسي وحفظ البيانات التاريخية دون حذف (`No DROP COLUMN`) مع استبعادها من منطق التوثيق والأهلية الجديد (المعتمد على `AuthorizedRepresentative` و`transport_company_licenses`)، وإضافة حقول المنشأة، حالة الحساب الإجمالية، مؤشرات الاعتماد، ورمز التزامن `xmin`. |
| **`TransportCompanyLicense`** | غير موجود | **إنشاء جديد كلياً** | إنشاء كيان ترخيص النشاط مع `is_current`, `authorization_status`, ومؤشرات الإصدارات. |
| **`TransportCompanyLicenseVersion`** | غير موجود | **إنشاء جديد كلياً** | إنشاء كيان الإصدار المعتمد مع تواريخ السريان والوثائق وقيد منع التداخل Gist. |
| **`TransportCompanyLicenseDraft`** | غير موجود | **إنشاء جديد كلياً** | إنشاء مسودة الترخيص مع رقم الدورة، `edit_version`, وقيد اتساق التواريخ والصلاحية. |
| **`DraftDocuments & VersionDocuments`** | غير موجودة | **إنشاء جديد كلياً** | إنشاء الكيانات الوسيطة لحفظ سلسلة حيازة الوثائق التاريخية وسندات الاعتماد. |
| **`VerificationDocument`** | غير موجود بصيغته المركزية | **إنشاء جديد** | إنشاء جدول الوثائق المركزي مع مسار WORM وبصمة SHA-256. |
| **`DraftSubjectType`** | ينتهي عند القيمة 10 | **توسيع (Extension)** | إضافة `TransportCompanyFoundation = 11` و `TransportCompanyLicense = 12`. |
| **`TransportLicenseIssuingAuthority`** | موجود ومبني | **إعادة استخدام 100%** | استخدام نفس الدليل ومراجعة شرط `AllowsIndefiniteLicenses`. |
| **`CompanyLegalFormCatalog`** | موجود ومبني | **إعادة استخدام 100%** | استخدامه للتحقق من الكيان القانوني للشركة. |
| **`AuthorizedRepresentative`** | موجود ومبني | **إعادة استخدام 100%** | ربط ممثل الشركة بالسجل التجاري والتفويض الرسمي. |
| **`VerificationDecisionService`** | موجود في Administration | **توسيع (Extension)** | إضافة توجيه ومعالجة قرارات توثيق وترخيص شركات النقل. |
| **`VerificationPromotionCoordinator`** | موجود للأنواع السابقة | **توسيع / إضافة Coordinator خاص** | إضافة `TransportCompanyVerificationCoordinator` لتنفيذ الترقية الذرية المشتركة. |
| **`AdminAuditStore`** | غير مكتمل الديمومة (`InMemoryAdminAuditStore` مقابل `AdminAuditLogs`) | **تطوير وتوحيد مطلوب (الخيار أ)** | إنشاء `PostgreSqlAdminAuditStore` (بنطاق `Scoped`) وتنفيذ `IAdminAuditStore` و`IAdminAuditWriter` واستبدال `InMemoryAdminAuditStore` في `AdministrationModuleExtensions` (مع تحويل `IAdminAuditService` و`IAdministrationStatusService` إلى `Scoped`) وتوحيد الكتابة من `Identity` و`Administration` ضمن معاملة ذرية واحدة. |
| **`DailyTransitionSweeper`** | غير موجود | **إنشاء جديد كلياً** | خدمة خلفية مجدولة لتحديث مؤشرات السريان اليومي وفق توقيت اليمن. |

---

## 5. المراحل التنفيذية التفصيلية (Detailed Implementation Phases)

تم تنظيم التنفيذ في **9 مراحل متتالية (المرحلة 0 إلى المرحلة 8)** مبنية على التبعيات الفيزيائية والمعمارية الصارمة:

```mermaid
flowchart TD
    P0["المرحلة 0: خط الأساس وفحص البنية الحالية"] --> P1["المرحلة 1: عقود BuildingBlocks وطبقة الدومين"]
    P1 --> P2["المرحلة 2: مخططات قاعدة البيانات وMigrations"]
    P2 --> P3["المرحلة 3: خدمات الدومين والمسودات والأهلية التشغيلية"]
    P3 --> P4["المرحلة 4: تكامل Administration والترقية الذرية المشتركة"]
    P4 --> P5["المرحلة 5: طبقة APIs وحوكمة الأمان وبوابات الدخول"]
    P5 --> P6["المرحلة 6: المهام الخلفية المجدولة والمراقبة اليومية"]
    P6 --> P7["المرحلة 7: حزمة الاختبارات الشاملة (السيناريوهات الـ 39)"]
    P7 --> P8["المرحلة 8: التحقق النهائي والانتقال للإنتاج"]
```

---

### المرحلة 0: فحص الوضع الحالي وتجهيز خط الأساس (Baseline & Pre-Flight Audit)

#### أ. الأهداف والنطاق:
- التحقق من جاهزية بيئة التطوير وقاعدة البيانات المحلية على المنفذ 5434 وسلسلة الاتصال `DefaultConnection`.
- بناء الحل عبر `dotnet build` فقط والتأكد من سلامة الترجمة (0 Errors)، **دون تشغيل `ArchitectureTests` أو أي اختبارات وحدة أو تكامل في Phase 0** (حيث يُؤجَّل تشغيل كافة الاختبارات حصراً إلى المرحلتين 7 و8).
- مراجعة وتدقيق تقارير الاختبارات السابقة الموثوقة، وتوثيق خط الأساس الفعلي المتاح لكافة حزم الاختبارات القائمة (`Identity`, `UserManagement`, `Administration`, `BuildingBlocks`, `Api.IntegrationTests`) مع حصر أي إخفاقات تاريخية سابقة معروفة وعزلها لمنع خلطها بمخرجات موديول `TransportCompany`.
- اعتماد معيار انعدام الانحدار (Zero-Regression Standard): الحفاظ الصارم على نسبة 100% لكافة الاختبارات الخضراء الموثقة في خط الأساس عند تشغيل الفحص الشامل في المرحلتين 7 و8.
- فحص قيود الموديولات الحالية والتأكد من عدم وجود تضارب في الـ Namespaces أو الـ Dependency Injection Configurations.

#### ب. الملفات والمشاريع المستهدفة للفحص:
- `Hamoola-Backend/Backend/Modules/UserManagement/`
- `Hamoola-Backend/Backend/Modules/Administration/`
- `Hamoola-Backend/Backend/Modules/Identity/`
- `Hamoola-Backend/Backend/BuildingBlocks/`
- كافة مشاريع الاختبارات: `Hamoola.ArchitectureTests`, `Hamoola.Identity.Tests`, `Hamoola.UserManagement.Tests`, `Hamoola.Administration.Tests`, `Hamoola.Api.IntegrationTests`.

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] التأكد من بناء حل الـ Backend بنجاح دون أي خطأ ترجمة (`0 Errors`) دون تشغيل أي اختبارات في هذه المرحلة.
- [ ] مراجعة وتوثيق تقرير خط الأساس المتاح لحزم الاختبارات من التقارير الموثوقة السابقة وتحديد الاختبارات الناجحة والمعزولة مسبقاً.
- [ ] تأكيد تأجيل تشغيل `ArchitectureTests` وجميع اختبارات الوحدة والتكامل والانحدار حصراً إلى المرحلتين 7 و8.
- [ ] تقرير تدقيق خط الأساس مكتمل ومسجل رسمياً.

---

### المرحلة 1: العقود المشتركة وطبقة الدومين (BuildingBlocks & Domain Layer)

#### أ. الأهداف والنطاق:
بناء كافة نماذج الدومين، السجلات، الـ Enums، الـ Value Objects، وحراس انتقال الحالات، وعقود التكامل في `BuildingBlocks`.

#### ب. المكونات المطلوب إنشاؤها وتعديلها:
1. **في مشروع `Hamoola.BuildingBlocks` (العقود والأنظمة المركزية المشتركة):**
   - **مركزية حوكمة حالة الحساب لكافة أنواع الحسابات الستة المعتمدة (TC-D23):**
     * اعتماد `Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus` (`Contracts/Governance/AccountStatus.cs`) كمصدر الحقيقة الوحيد (SSOT) لحالات الحساب (`Active = 1`, `Suspended = 2`, `Disabled = 3`) عبر كامل منصة حمولة للأنواع الستة:
       1. `Customer`
       2. `IndividualMerchant`
       3. `CompanyMerchant`
       4. `Driver`
       5. `TransportOffice`
       6. `TransportCompany`
       *(مع التأكيد الصارم على أن `Admin` و `SuperAdmin` وبقية الأدوار الإدارية ليست أنواع حسابات إطلاقاً، بل أدوار وصلاحيات إدارية منفصلة ومستقلة `Administrative Roles & Permissions`).*
     * إنشاء/اعتماد `Contracts/Governance/IUserAccountGovernanceCoordinator.cs`: واجهة التنسيق المركزية المشتركة لحوكمة الحسابات العامة (التعليق، التعطيل، إعادة التفعيل، إبطال الجلسات).
     * إنشاء عقد التدقيق المشترك `Contracts/Governance/IAdminAuditWriter.cs`: واجهة كتابة التدقيق الدائم عبر الموديولات (`WriteAsync(AdminAuditWriteRequest, CancellationToken)`)، تتضمن معامل `System.Data.Common.DbTransaction? SharedTransaction` لمشاركة المعاملة الذرية مع PostgreSQL دون أن يعتمد `Identity` على `AdministrationDbContext` أو ينشأ اعتماد دائري.
     * **ربط `ApplicationUser` في `Identity` ومنع تغيير الحالة عبر `IsEnabled` مباشرة:**
       - تغيير نوع خاصية `ApplicationUser.AccountStatus` من `int` مجرد إلى نوع الـ Enum المركزي `Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus` (مع `.HasConversion<int>()` و`HasDefaultValue(AccountStatus.Active)` في `ApplicationIdentityDbContext`).
       - الإبقاء على `IsEnabled` للتوافق البرمجي وقاعدة البيانات (`chk_aspnetusers_account_status_is_enabled_sync`) مع جعل مُعدّلها مقيداً (`private set`) بحيث **لا يتغير `IsEnabled` مستقلاً عن `ApplyAccountStatus(AccountStatus)` أبداً**.
       - **تطهير جميع التعديلات المباشرة المرصودة لـ `IsEnabled`:** (`AccountSecurityService.cs`، `UserAccountGovernanceCoordinator.cs`، `DevelopmentIdentityDataSeeder.cs`، ومُهيّئات الاختبارات في `Hamoola.Identity.Tests` و`Hamoola.Api.IntegrationTests`).
     * **توحيد `AccountSecurityService` مع `IUserAccountGovernanceCoordinator` ومنع تفعيل `Suspended` قبل النقطة الثالثة:**
       - منع المسارات المستقلة للتعطيل وإعادة التفعيل؛ وتوجيه `AccountSecurityService.DisableAccountAsync` و`ReactivateAccountAsync` للعمل عبر `IUserAccountGovernanceCoordinator` لضمان تطبيق `AccountStatus` وإبطال الجلسات وتسجيل التدقيق الدائم في PostgreSQL ضمن المعاملة نفسها.
       - **حماية الفجوة الأمنية المؤقتة (`Suspended = 2`):** يُسمح في النقطة الثانية بتنفيذ `Active` و`Disabled` فقط، ويُمنع Backend مركزياً أي مسار برمجي أو إداري (`UserAccountGovernanceCoordinator.SuspendAccountAsync` و`UserAccountGovernanceController.SuspendUser`) من تفعيل الانتقال إلى `Suspended = 2` قبل اكتمال ضوابط النقطة الثالثة (`409 Conflict: SUSPENDED_STATE_DEFERRED_TO_PHASE3`)، مع معالجة أي صفوف قائمة مسبقاً بـ `account_status = 2` دفاعياً (`hamoola_dev`: 0، `hamoola_test`: 2 صفوف اختبارية، `hamoola_unit_tests`: 2 صفوف اختبارية) برفض الدخول/الرموز مؤقتاً دون تعديل أو حذف البيانات؛ بينما يُثبت الالتزام المؤجل للنقطة الثالثة بإتاحة الدخول المقيد وحظر العمليات التشغيلية عند تفعيل `Suspended` لاحقاً.
   - **عقود التوثيق والترقية لشركات النقل:**
     * تعديل `Contracts/Verification/DraftSubjectType.cs`: إضافة `TransportCompanyFoundation = 11` و `TransportCompanyLicense = 12`.
     * إنشاء `Contracts/Verification/ITransportCompanyVerificationCoordinator.cs`: واجهة الترقية الإدارية المشتركة.
     * إنشاء `Contracts/Verification/ITransportCompanyGovernanceCoordinator.cs`: واجهة الحوكمة لتراخيص النقل (تعليق وإلغاء وإعادة تفعيل التراخيص).
     * إنشاء `Contracts/Verification/ITransportCompanyActionRequiredCoordinator.cs`: واجهة استكمال مسودات التراخيص.
2. **في مشروع `Hamoola.UserManagement` (طبقة Domain):**
   - **الـ Enums المعتمدة:**
     * `TransportCompanyActivityKind`: الأنشطة الستة المعتمدة رسمياً في TC-D10 حرفياً دون استبدال أو تصنيفات أخرى:
       1. `GeneralCargo = 1`: نقل البضائع العامة (General Cargo).
       2. `RefrigeratedFrozen = 2`: نقل المواد المبردة والمجمدة (Refrigerated / Frozen).
       3. `Containers = 3`: نقل الحاويات (Containers).
       4. `PetroleumDerivatives = 4`: نقل المشتقات النفطية (Petroleum Derivatives).
       5. `HazardousMaterials = 5`: نقل المواد الخطرة (Hazardous Materials).
       6. `HeavyExceptionalLoads = 6`: نقل الحمولات والمعدات الثقيلة والاستثنائية (Heavy / Exceptional Loads and Equipment).
     * `TransportCompanyAuthorizationStatus`: حالات الترخيص (`NotApproved = 1`, `Approved = 2`, `Suspended = 3`, `Revoked = 4`).
     * إعادة استخدام `AccountStatus` المركزي من `BuildingBlocks` (`Active = 1`, `Suspended = 2`, `Disabled = 3`) كمصدر حقيقة وحيد (SSOT) لحالة الحساب العام المشترك.
       - **دورة حالات الحساب وقاعدة التوافق مع `identity.AspNetUsers.IsEnabled`:**
         * `Active (1)`: حساب نشط تشغيلياً؛ يقابله في Identity: `IsEnabled = true` (صلاحيات تشغيلية ومصادقة كاملة) — **مفعّل في النقطة الثانية**.
         * `Suspended (2)` (**معتمد في النموذج — مؤجل التفعيل إلى النقطة الثالثة**):
           - **في النقطة الثانية:** يُحظر الانتقال إليه من Backend (`SUSPENDED_STATE_DEFERRED_TO_PHASE3`) مع التعامل الدفاعي برفض المصادقة لأي سجل قائم مسبقاً بحالة `2` دون حذف بيانات.
           - **عند التفعيل في النقطة الثالثة:** إبطال الجلسات والتوكنات القديمة فورياً، إبقاء `IsEnabled = true` لتمكين تسجيل دخول جديد مقيد يحمل Claim بحالة `Suspended`، اعتراض العمليات التشغيلية عبر Backend بـ `403 Forbidden (ACCOUNT_SUSPENDED)`، وقصر الوصول على سبب التعليق والتظلم والدعم.
         * `Disabled (3)`: إغلاق وتعطيل إداري للحساب — **مفعّل في النقطة الثانية**؛ يقابله في Identity: `IsEnabled = false` (حظر كامل للمصادقة عبر Identity)، مع إبطال فوري لكافة التوكنات والجلسات وتحديث `SecurityStamp`.
     * `TransportCompanyDraftStatus`: حالات المسودة (`Draft = 1`, `Submitted = 2`, `ActionRequired = 3`, `Approved = 4`, `FinalRejected = 5`).
     * `LicenseDocumentRole`: أدوار الوثائق (`PrimaryCertificate = 1`, `OperationalEndorsement = 2`, `SupplementaryDocument = 3`, `CorrectionProof = 4`).
     * `GeographicScopeType`: النطاق الجغرافي (`National = 1`, `Governorates = 2`).
   - **الكيانات والـ Aggregates:**
     * تحديث `TransportCompanyProfile.cs`: ليصبح Aggregate Root متكاملاً يضم حقول المنشأة، مصفوفة الأنشطة المختارة، مؤشرات الاعتماد، ورمز `xmin`.
     * إنشاء `TransportCompanyLicense.cs`: كيان ترخيص النشاط الناقل للأب (`is_current`, `authorization_status`, مؤشرات الإصدارات).
     * إنشاء `TransportCompanyLicenseVersion.cs`: كيان الإصدار المعتمد مع فترات السريان والتواريخ التوثيقية.
     * إنشاء `TransportCompanyLicenseDraft.cs`: كيان المسودة مع رقم الدورة، `edit_version`, وتواريخ السريان المقترحة.
     * إنشاء `TransportCompanyLicenseDraftDocument.cs`: الكيان الوسيط لحفظ سلسلة حيازة وثائق الدورة.
     * إنشاء `TransportCompanyLicenseVersionDocument.cs`: الكيان الوسيط لتوثيق حزمة المستندات المعتمدة للإصدار.
     * إنشاء `VerificationDocument.cs`: سجل الوثائق المركزي ببصمة SHA-256.
     * إنشاء `TransportCompanyFoundationDraft.cs`: مسودة تقديم المنشأة الأساسية ودوراتها مع الحفظ التدريجي وتتبع الحالات الخمس (`Draft = 1`, `Submitted = 2`, `ActionRequired = 3`, `Approved = 4`, `FinalRejected = 5`).
   - **حراس الدومين والـ Validators:**
     * `DraftReadinessValidator`: التحقق من اكتمال تواريخ المسودة ومستنداتها وشروط الكتالوج قبل الإرسال.
     * `LicenseStateTransitionGuard`: حارس الانتقال الشرعي بين حالات التراخيص ومنع الانتقال من `Revoked`.
     * `AccountVerificationStatusCalculator`: حاسبة حالة الحساب الإجمالية وفق المصفوفة المعتمدة.
     * `YemenCalendarTimeProvider`: مزود توقيت الجمهورية اليمنية المعتمد (`Asia/Aden` - UTC+3).

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] اكتمال بناء كافة الكيانات والـ Enums مطابقة لوثيقة التصميم بنسبة 100%.
- [ ] تأليف اختبارات الوحدة لحراس الدومين ومصفوفة الحالات (يُؤجَّل تشغيلها الفعلي إلى المرحلتين 7 و 8).
- [ ] 0 أخطاء بناء في `BuildingBlocks` و `UserManagement.Domain`.

---

### المرحلة 2: مخططات قاعدة البيانات والـ Migrations والتزامن (Database & Migrations)

#### أ. الأهداف والنطاق:
إنشاء ملفات Migration لتعديل schema `user_management` و `administration` و `identity`، وبناء القيود الصارمة، ومشغلات PostgreSQL، وفهارس Gist.

#### ب. تفاصيل التعديلات والـ Migrations:
0. **ضوابط الفحص المسبق للقيود والفهارس الموجودة وحماية قاعدة البيانات قبل أي Migration (إلزامي):**
   - فحص القيود والفهارس الموجودة فعلياً في PostgreSQL (عبر `pg_constraint` باستخدام `pg_get_constraintdef(oid)` و`pg_indexes` وEF Snapshot)، **ومقارنة التعريف الفعلي (`Definition`) للقيد أو الفهرس القائم بالتعريف المطلوب وليس بالاسم فقط**.
   - **منع التكرار:** يُمنع إنشاء أي قيد أو فهرس مكرر إذا كان القيد القائم يؤدي الغرض نفسه أو يطابق التعريف المطلوب.
   - **منع التعديل أو الحذف التلقائي:** يُمنع حذف أو استبدال أي قيد أو فهرس قائم تلقائياً داخل الـ `Migration` دون مراجعة صريحة.
   - **توثيق الفروقات قبل التوليد:** عند اكتشاف أي اختلاف بين التعريف القائم في القاعدة والتعريف المستهدف في التصميم (مثل مقارنة `chk_company_license_version_validity_consistency` أو `chk_company_license_draft_validity_consistency` الفعلي بالمطلوب)، **يُوثَّق الاختلاف ويُحدَّد الإجراء المطلوب ويُعتمد قبل إنشاء أي `Migration`**.
   - الحفاظ على سلامة قاعدة البيانات والبيانات القائمة: يُحظر حذف أو إعادة إنشاء أي قاعدة بيانات، ولا يُنفَّذ اختبار `Up/Down/Up` على أي قاعدة بيانات تحتوي بيانات مهمة دون عزل كامل ونسخة احتياطية مسبقة.
1. **امتداد PostgreSQL المسبق:**  
   التأكد من تفعيل `CREATE EXTENSION IF NOT EXISTS btree_gist;` في أول Migration لتمكين قيد الاستبعاد الزمني.
2. **تعديلات schema `identity` وتوافق EF Core Model و Snapshot:**
   - العمود `account_status` (`int`, default `1`, NOT NULL) في جدول `identity.AspNetUsers` مربوط مباشرة بـ `Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus` عبر `.HasConversion<int>()` و`HasDefaultValue(AccountStatus.Active)`.
   - قيد اتساق حالة الحساب مع مؤشر التمكين:
     `CONSTRAINT chk_aspnetusers_account_status_is_enabled_sync CHECK ((account_status = 3 AND "IsEnabled" = false) OR (account_status IN (1, 2) AND "IsEnabled" = true));`
   - فهرس حالة الحساب: `CREATE INDEX ix_aspnetusers_account_status ON identity.AspNetUsers (account_status);`.
   - **سياسة EF Core Snapshot والترحيلات (ملزمة):**
     1. لا نغيّر نوع عمود PostgreSQL `account_status` ويبقى `integer` مع `.HasConversion<int>()`.
     2. التحقق بعد تعديل `ApplicationUser` عبر `dotnet ef migrations has-pending-model-changes`: إذا لم توجد تغييرات معلقة فلا ننشئ Migration.
     3. إذا ظهرت تغييرات، ننشئ Migration بالطريقة المعتادة ونفحص الناتج؛ فإذا اقتصر التغيير على تحديث النموذج وSnapshot دون أي DDL، يُحتفظ بـ Migration فارغ لتسجيل توافق النموذج في تاريخ الترحيلات (`__EFMigrationsHistory`).
     4. لا يُعدَّل `ApplicationIdentityDbContextModelSnapshot.cs` يدوياً إلا إذا ثبتت ضرورة ذلك وبعد توثيق السبب.

3. **تعديلات وجداول schema `user_management`:**
   - **تحديث جدول `transport_company_profiles`:**
     * إضافة أعمدة: `legal_form_id` (FK يشير إلى `company_legal_forms`), `company_name_ar`, `company_name_en`, `foundation_document_id` (FK يشير إلى `verification_documents`), `is_foundation_approved` (`bool`, default `false`), `account_verification_status` (`int`, default `1`), `selected_activity_kinds` (`int[]`).
     * **سياسة الحقول التاريخية القديمة:** الإبقاء على الأعمدة القديمة `fleet_operator_license_number` و`fleet_operator_license_expiry_date` و`authorized_manager_name` في الجدول والكيان **للتوافق العكسي وحفظ البيانات التاريخية (`No DROP COLUMN`)** دون حذف أو فقدان بيانات، مع استبعادها تماماً من منطق التوثيق والتفويض والأهلية التشغيلية الجديد (المعتمد على `AuthorizedRepresentative` و`transport_company_licenses`)؛ ولا يجوز إسقاطها مستقبلاً إلا بخطة ترحيل وأرشفة موثقة ومعتمدة.
     * تفعيل `builder.UseXminAsConcurrencyToken();`.
   - **إنشاء جدول مسودات المنشأة الأساسية `transport_company_foundation_drafts` (بالتفصيل الشامل):**
     * **الأعمدة والمفاتيح:**
       - `id` (`uuid`, Primary Key).
       - `transport_company_profile_id` (`uuid`, FK يشير إلى `transport_company_profiles(id)` مع `ON DELETE RESTRICT`, NOT NULL).
       - `cycle_number` (`int`, NOT NULL, default `1`).
       - `edit_version` (`int`, NOT NULL, default `1` كرمز للتزامن المتفائل).
       - `draft_status` (`int`, NOT NULL, يمثل `TransportCompanyDraftStatus`: `Draft = 1`, `Submitted = 2`, `ActionRequired = 3`, `Approved = 4`, `FinalRejected = 5`).
       - `company_name_ar` (`varchar(200)`, اختياري في Draft=1 و ActionRequired=3، إلزامي عند الإرسال والاعتماد).
       - `company_name_en` (`varchar(200)`, اختياري).
       - `legal_form_id` (`uuid`, FK يشير إلى `company_legal_forms(id)` مع `ON DELETE RESTRICT`, اختياري في Draft، إلزامي عند الإرسال).
       - `commercial_registration_number` (`varchar(50)`, اختياري في Draft، إلزامي عند الإرسال).
       - `commercial_registration_expiry_date` (`date`, اختياري في Draft، إلزامي عند الإرسال).
       - `tax_number` (`varchar(50)`, اختياري في Draft، إلزامي عند الإرسال).
       - `commercial_registration_document_id` (`uuid`, FK يشير إلى `verification_documents(id)` مع `ON DELETE RESTRICT`, اختياري في Draft، إلزامي عند الإرسال).
       - `rejection_reason` (`text`, NULL).
       - `action_required_notes` (`text`, NULL).
       - `submitted_at_utc` (`timestamptz`, NULL).
       - `reviewed_at_utc` (`timestamptz`, NULL).
       - `reviewed_by_admin_id` (`uuid`, NULL).
       - `created_at_utc` (`timestamptz`, NOT NULL).
       - `updated_at_utc` (`timestamptz`, NOT NULL).
       - تفعيل `builder.UseXminAsConcurrencyToken();` لتمكين قفل `xmin`.
     * **الفهارس والقيود الفريدة:**
       - قيد فريد جزئي لمنع تعدد مسودات المنشأة المفتوحة:
         `CREATE UNIQUE INDEX uq_single_open_company_foundation_draft ON user_management.transport_company_foundation_drafts (transport_company_profile_id) WHERE draft_status IN (1, 2, 3);`
       - فهرس استعلامات المراجعة: `CREATE INDEX ix_company_foundation_drafts_status ON user_management.transport_company_foundation_drafts (draft_status);`
     * **قيد اتساق بيانات مسودة المنشأة (`chk_company_foundation_draft_validity_consistency`):**
       ```sql
       CONSTRAINT chk_company_foundation_draft_validity_consistency CHECK (
           (draft_status IN (1, 3)) OR -- الحفظ المرن يسمح بحقول غير مكتملة أثناء الإعداد والاستكمال
           (draft_status IN (2, 4, 5) AND -- الإرسال والاعتماد والرفض يتطلب اكتمال كافة البيانات الإلزامية
            company_name_ar IS NOT NULL AND BTRIM(company_name_ar) <> '' AND
            legal_form_id IS NOT NULL AND
            commercial_registration_number IS NOT NULL AND BTRIM(commercial_registration_number) <> '' AND
            commercial_registration_expiry_date IS NOT NULL AND
            tax_number IS NOT NULL AND BTRIM(tax_number) <> '' AND
            commercial_registration_document_id IS NOT NULL)
       );
       ```
     * **المشغّل الرقابي لثبات مسودة المنشأة الطرفية:**
       تطبيق المشغّل الموحد `trg_company_foundation_draft_immutability` الذي يستدعي الدالة المركزية `user_management.trg_prevent_terminal_draft_mutation()` عند `BEFORE UPDATE OR DELETE`.
   - **إنشاء جدول `transport_company_licenses`:**
     * أعمدة: `id`, `transport_company_profile_id`, `activity_kind`, `authorization_status`, `is_current`, `active_effective_version_id`, `latest_approved_version_id`, `suspended_reason`, `revoked_reason`, `created_at_utc`, `updated_at_utc`.
     * قيد الفهرس الفريد الجزئي للنشاط الحالي:
       `CREATE UNIQUE INDEX uq_single_current_activity_license ON user_management.transport_company_licenses (transport_company_profile_id, activity_kind) WHERE is_current = true;`
     * تفعيل Concurrency Token عبر `xmin`.
   - **إنشاء/تحديث جدول `transport_company_license_versions`:**
     * أعمدة: `id`, `transport_company_license_id`, `transport_company_profile_id`, `activity_kind`, `is_current`, `version_number`, `effective_from`, `effective_to`, `is_indefinite`, `official_document_expiry_date`, `transport_license_number`, `geographic_scope_type`, `authorized_governorates` (`text[]`), `approved_license_document_id`, و`is_legacy_record` (`bool`, `NOT NULL`, `DEFAULT false`).
     * **ضوابط السجلات التاريخية ومنع الاختلاق (`is_legacy_record` وسبب عدم الاكتفاء بـ `NOT VALID`):**
       - يُحظر استخدام `effective_to` لملء `official_document_expiry_date` للسجلات القديمة (`hamoola_test`: 43 صفاً، `hamoola_unit_tests`: 46 صفاً، `hamoola_dev`: 0 صفوف) وتُحفظ جميع السجلات التاريخية كما هي دون حذف أو اختلاق تواريخ.
       - لا يكفي `CHECK ... NOT VALID` وحده لأن PostgreSQL يعيد تقييم القيد عند أي `UPDATE` لاحق على الصف التاريخي (مثل أرشفة `is_current = false` للترخيص الملغى) فيفشل بـ `23514`.
       - تُميز السجلات التاريخية السابقة المخالفة حصراً بـ `is_legacy_record = true` أثناء الـ `Migration`، مع التزام قيد `chk_company_license_version_legacy_guard`: `(is_legacy_record = false OR (is_indefinite = false AND official_document_expiry_date IS NULL))`، وقراءة الحقل كقيمة `false` إلزامية لجميع السجلات الجديدة، وعدم منح `is_legacy_record = true` أي صلاحية تشغيلية أو اعتماد تلقائي، وتحديث نماذج الاختبارات لإمداد التراخيص الجديدة بـ `OfficialDocumentExpiryDate` صالحة.
     * قيد اتساق التواريخ والصلاحية: `chk_company_license_version_validity_consistency` (يفرض `effective_from IS NOT NULL` دائماً، ويفرض `official_document_expiry_date` واتساقه مع `effective_to` على جميع السجلات الجديدة محددة المدة):
       ```sql
       CONSTRAINT chk_company_license_version_validity_consistency CHECK (
           effective_from IS NOT NULL
           AND (
               (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from AND (is_legacy_record = true OR (official_document_expiry_date IS NOT NULL AND effective_to <= official_document_expiry_date)))
               OR
               (is_indefinite = true AND is_legacy_record = false AND effective_to IS NULL AND official_document_expiry_date IS NULL)
           )
       );
       ```
     * قيد منع التداخل الزمني الشامل:
       ```sql
       CONSTRAINT uq_no_overlapping_company_activity_effective_versions 
       EXCLUDE USING gist (
           transport_company_profile_id WITH =,
           activity_kind WITH =,
           daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]') WITH &&
       ) WHERE (is_current = true);
       ```
   - **إنشاء جدول `transport_company_license_drafts`:**
     * أعمدة: `id`, `transport_company_profile_id`, `activity_kind`, `cycle_number`, `edit_version`, `draft_status`, `effective_from`, `effective_to`, `is_indefinite`, `official_document_expiry_date`, `transport_license_document_id`.
     * **علاقة `transport_license_document_id` بجدول `transport_company_license_draft_documents` (Single Source of Truth):**
       - يُعد جدول `user_management.transport_company_license_draft_documents` **مصدر الحقيقة الوحيد (SSOT)** لوثائق مسودة الترخيص (لدعم تعدد المرفقات، واستبدال الوثائق في `ActionRequired`، وسلسلة الحيازة الكاملة).
       - يُعد عمود `transport_company_license_drafts.transport_license_document_id` **مؤشراً مشتقاً للقراءة السريعة والفهرسة فقط (`Derived Fast-Pointer`)** وليس مصدراً مستقلاً أو منافساً للحقيقة؛ ولا يُسمح بأي كتابة مستقلة عليه، بل يُزامَن ذرياً وتلقائياً من صف الشهادة الأساسية الفعالة في الجدول الوسيط (`document_role = 1 (PrimaryCertificate) AND is_current_certificate = true`).
     * قيد اتساق المسودة المعتمد:
       `chk_company_license_draft_validity_consistency` (الحفظ المرن في 1 و 3، والصرامة في 2 و 4 و 5).
     * قيد فريد جزئي لمنع تعدد المسودات المفتوحة:
       `CREATE UNIQUE INDEX uq_single_open_company_license_draft ON user_management.transport_company_license_drafts (transport_company_profile_id, activity_kind) WHERE draft_status IN (1, 2, 3);`
     * تطبيق المشغّل الموحد لثبات المسودة: `trg_company_license_draft_immutability` عبر `BEFORE UPDATE OR DELETE`.
   - **المشغّل الرقابي الموحد لمنع تعديل وحذف المسودات الطرفية:**
     * **الدالة المركزية (`Trigger Function`):**
       ```sql
       CREATE OR REPLACE FUNCTION user_management.trg_prevent_terminal_draft_mutation()
       RETURNS TRIGGER AS $$
       BEGIN
           IF TG_OP = 'DELETE' THEN
               IF OLD.draft_status IN (4, 5) THEN -- Approved = 4, FinalRejected = 5
                   RAISE EXCEPTION 'Terminal drafts in status % cannot be deleted.', OLD.draft_status;
               END IF;
               RETURN OLD;
           ELSIF TG_OP = 'UPDATE' THEN
               IF OLD.draft_status IN (4, 5) THEN
                   RAISE EXCEPTION 'Terminal drafts in status % cannot be mutated.', OLD.draft_status;
               END IF;
               RETURN NEW;
           END IF;
           RETURN NULL;
       END;
       $$ LANGUAGE plpgsql;
       ```
     * **تطبيق المشغّلات على جداول المسودات:**
       - على جدول مسودات التراخيص:
         ```sql
         CREATE TRIGGER trg_company_license_draft_immutability
         BEFORE UPDATE OR DELETE ON user_management.transport_company_license_drafts
         FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();
         ```
       - على جدول مسودات المنشأة:
         ```sql
         CREATE TRIGGER trg_company_foundation_draft_immutability
         BEFORE UPDATE OR DELETE ON user_management.transport_company_foundation_drafts
         FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();
         ```
   - **إنشاء جداول الوثائق والمستندات الوسيطة:**
     * إنشاء `verification_documents`: مع بصمة SHA-256 ومسار التخزين الفريد WORM.
     * إنشاء `transport_company_license_draft_documents`: مع المفاتيح الأجنبية المقيدة `ON DELETE RESTRICT` والفهرس الجزئي للشهادة الأساسية الفعالة.
     * إنشاء `transport_company_license_version_documents`: مع المفاتيح الأجنبية المقيدة `ON DELETE RESTRICT` وتتبع الأصل.
4. **تعديلات schema `administration`:**
   - دعم `DraftSubjectType.TransportCompanyFoundation` و `DraftSubjectType.TransportCompanyLicense` في جداول `verification_cases` و `verification_decisions`.

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] نجاح توليد الـ Migrations لكافة الـ DbContexts بدون أخطاء.
- [ ] أخذ نسخة احتياطية قبل التطبيق، ثم تطبيق الترحيل الأمامي (`dotnet ef database update`) على قاعدة `hamoola_dev` والبيئة الاختبارية المعزولة بدون حذف أو إعادة إنشاء أي قاعدة بيانات.
- [ ] التحقق من تعريف قيود `Check` و `Exclusion` و `Triggers` في المخطط (ويُؤجَّل تشغيل اختبارات التكامل عليها واختبار `Up/Down/Up` على القاعدة المعزولة إلى المرحلتين 7 و 8).

---

### المرحلة 3: خدمات التطبيق والدومين والأهلية التشغيلية (Backend Services & Logic)

#### أ. الأهداف والنطاق:
برمجة كافة الخدمات التطبيقية المسؤولة عن دورات المسودات، التوثيق، إدارة الوثائق، وتحديد الأهلية التشغيلية.

#### ب. الخدمات المطلوب بناؤها:
1. **خدمات تسجيل وتوثيق المنشأة:**
   - `TransportCompanyRegistrationService`: إنشاء الحساب وإرسال واستقبال OTP.
   - `TransportCompanyFoundationDraftService`: إدارة مسودة المنشأة ورفع السجل التجاري وإرساله للمراجعة.
2. **خدمات مسودات التراخيص والدورات وبوابة المنشأة:**
   - `TransportCompanyLicenseDraftService`:
     * حفظ المسودة تدريجياً (`Save Draft` و `Save ActionRequired Changes`): يُتاح لممثل المنشأة فور اعتماد الهوية الشخصية (البوابة 1) البدء في إنشاء مسودات تراخيص الأنشطة، وتجهيز بياناتها، ورفع مستنداتها، وتعديلها بحرية تامة حتى قبل اعتماد المنشأة.
     * فتح دورة جديدة بالترقيم التراكمي الكثيف ($MAX + 1$) مع قفل صف المنشأة تشاؤمياً (`SELECT ... FOR UPDATE`).
     * **التحقق عند إرسال المسودة للمراجعة الإدارية (`DraftReadinessValidator`):**
       - التحقق من اكتمال تواريخ المسودة ومستنداتها وشروط الكتالوج.
       - **فرض بوابة اعتماد المنشأة (Gate 2 Check):** يتحقق الحارس من كون المنشأة معتمدة (`is_foundation_approved == true`). فإذا لم تكن المنشأة معتمدة بعد، يُحظر الإرسال فوراً ويُرمى استثناء دومين صريح يترجمه الـ API إلى رمز `409 Conflict` مع كود الخطأ `FOUNDATION_APPROVAL_REQUIRED`.
       - بمجرد اعتماد المنشأة، يُسمح بإرسال مسودات التراخيص، وتخضع كل مسودة نشاط لمسار مراجعة وقرار إداري مستقل.
3. **خدمات إدارة الوثائق والمرفقات وسلسلة الحيازة:**
   - `TransportCompanyDocumentService`:
     * رفع الملفات وتوليد مسارات WORM وحساب بصمة SHA-256.
     * إدارة جدول `transport_company_license_draft_documents` بوصفه **مصدر الحقيقة الوحيد (SSOT)** لوثائق المسودة، والربط بالوثائق البديلة، وتوثيق سبب الاستبدال عند `ActionRequired` مع الحفاظ التام على سلسلة الحيازة، مع مزامنة مؤشر القراءة السريعة المشتق `transport_company_license_drafts.transport_license_document_id` ذرياً في نفس المعاملة من السجل الفعّال للشهادة الأساسية (`document_role = 1 AND is_current_certificate = true`) دون وجود مصدرين متنافسين للحقيقة.
     * إنشاء روابط التحميل الآمنة والموقعة مؤقتاً (`Presigned URLs`).
4. **خدمة الأهلية التشغيلية المباشرة (Single Source of Truth):**
   - `TransportCompanyOperationalEligibilityService`:
     * فحص سريان الترخيص لنشاط معين بالرجوع الحي للإصدار المعتمد الساري (`!IsLegacyRecord && EffectiveFrom <= Today <= EffectiveTo`)؛ مع حظر منح أي سجل تاريخي يحمل `is_legacy_record = true` صلاحية تشغيلية أو اعتماداً تلقائياً (في `TransportCompanyOperationalEligibilityService` و`AccountVerificationStatusCalculator`).
     * مقارنة التاريخ بالرجوع الحصري لتوقيت الجمهورية اليمنية (`Asia/Aden` - UTC+3).
     * تنفيذ تقنية الإصلاح الذاتي للقراءة (`Read-Repair`) وتحديث مؤشر الكاش `active_effective_version_id` إذا كان متأخراً.
5. **خدمات الحوكمة المركزية وتراخيص النقل (TC-D23):**
   - **خدمة حوكمة الحسابات المركزية العامة (`UserAccountGovernanceService` في موديول الإدارة / الهوية):**
     * إدارة حوكمة الحساب العام لكافة مستخدمي المنصة عبر `IUserAccountGovernanceCoordinator`.
     * **حظر تفعيل التعليق مؤقتاً في النقطة الثانية (`Suspend Account Guard`):**
       - يمنع `UserAccountGovernanceCoordinator.SuspendAccountAsync` و`UserAccountGovernanceController.SuspendUser` أي انتقال جديد إلى `AccountStatus.Suspended` في النقطة الثانية برمز `409 Conflict (SUSPENDED_STATE_DEFERRED_TO_PHASE3)` حتى اكتمال مسار التوكن المقيد وفلاتر الحظر في النقطة الثالثة.
       - أي حساب قائم مسبقاً بحالة `account_status = 2` يُحجب دفاعياً في المصادقة/التحقق دون تعديل بياناته إلى أن تُنفذ النقطة الثالثة.
     * **تعطيل الحساب العام (`Disable Account`):**
       - تحديث `account_status = AccountStatus.Disabled` ومزامنة `IsEnabled = false` حصراً عبر `ApplyAccountStatus(AccountStatus.Disabled)`؛ ويُحظر تعديل `IsEnabled` مباشرة من أي كود خارجي.
       - تدوير `SecurityStamp` وإبطال كافة الجلسات والتوكنات وحظر المصادقة كلياً ضمن المعاملة الذرية الموحدة.
     * **إعادة تفعيل الحساب العام (`Reactivate Account`):**
       - تحديث `account_status = AccountStatus.Active` ومزامنة `IsEnabled = true` حصراً عبر `ApplyAccountStatus(AccountStatus.Active)` واستعادة كامل الصلاحيات التشغيلية ضمن المعاملة الذرية الموحدة.
     * **توحيد `AccountSecurityService` ومنع المسارات الالتفافية:**
       - تحويل `AccountSecurityService.DisableAccountAsync` و`ReactivateAccountAsync` للعمل عبر `IUserAccountGovernanceCoordinator` بدلاً من تعيين `user.IsEnabled` منفرداً أو استدعاء `PostgreSqlIdentitySessionStore.RevokeAllSessionsAsync` الذي يفتح Scope منفصلاً (مع تحديث `AccountSecurityFixture` الاختبارية الذاكرية لدعم منسق حوكمة اختباري متوافق).
     * **حوكمة التدقيق الدائم والمعاملة الذرية المشتركة ومراجعة أعمار DI (الخيار أ — عمل مطلوب تنفيذه ضمن النقطة الثانية):**
       - **ملاحظة الواقع الحالي المثبت:** جداول `identity.user_sessions` و`identity.refresh_tokens` و`identity."AspNetUsers"` تُدار عبر `ApplicationIdentityDbContext` على قاعدة PostgreSQL نفسها مع `administration.admin_audit_logs` (`DefaultConnection` دون `EnableRetryOnFailure`). غير أن `PostgreSqlIdentitySessionStore` يفتح Scope ومعاملة منفصلين، كما أن `UserAccountGovernanceCoordinator` الحالي لا يفتح `BeginTransactionAsync`، و`AdministrationModuleExtensions.cs` ما زال يسجل `IAdminAuditStore` كـ `InMemoryAdminAuditStore` (Singleton).
       - **التنفيذ التنسيقي للمعاملة الذرية الواحدة (بدون اعتماد دائري):**
         1. إنشاء `IAdminAuditWriter` في `BuildingBlocks.Contracts.Governance` وتنفيذه في `Administration` عبر `PostgreSqlAdminAuditStore` باستخدام `DbContextOptions<AdministrationDbContext>`.
         2. يتولى **`UserAccountGovernanceCoordinator` (في `Identity`)** فتح `BeginTransactionAsync` على `ApplicationIdentityDbContext` أولاً، ثم `user.ApplyAccountStatus(...)` و`userManager.UpdateSecurityStampAsync(user)` (يُحفظ داخل نفس `sharedTx` مع حذف الاستدعاء المكرر لـ `UpdateAsync`)، ثم تعطيل `UserSessions` وإبطال `RefreshTokens` مباشرة عبر `ApplicationIdentityDbContext` (وليس `PostgreSqlIdentitySessionStore`) وحفظ `SaveChangesAsync`.
         3. يمرر المنسق `sharedTx.GetDbTransaction()` عبر `IAdminAuditWriter.WriteAsync` إلى `PostgreSqlAdminAuditStore` الذي ينشئ `new AdministrationDbContext(adminDbOptions)` معزولاً ويربطه عبر `SetDbConnection(sharedTx.Connection)` (`contextOwnsConnection: false`) و`UseTransactionAsync(sharedTx)` ويحفظ `AdminAuditLog` في `administration.admin_audit_logs`.
         4. يُستدعى `sharedTx.CommitAsync` فقط بعد نجاح الطرفين، وأي فشل ينفذ `RollbackAsync` متزامناً للكل؛ مع إزالة كتابة التدقيق المكررة من `UserAccountGovernanceController` وتمرير سياق الفاعل عبر الطلب.
       - **مراجعة شاملة لأعمار الخدمات والاعتماديات في DI (منع `Captive Dependency`):**
         * يجب مراجعة شجرة الاعتماديات في `AdministrationModuleExtensions.cs` قبل تغيير التسجيلات:
           1. `IAdminAuditStore` يتحول من `Singleton` إلى `Scoped` (`PostgreSqlAdminAuditStore`) + تسجيل `IAdminAuditWriter` كـ `Scoped`.
           2. `IAdminAuditService` (`AdminAuditService`) يتحول من `Singleton` إلى `Scoped` (يعتمد على `IAdminAuditStore` و`TimeProvider`، ويُحقن فقط في `AdminAuditController`).
           3. `IAdministrationStatusService` (`AdministrationStatusService`) يتحول من `Singleton` إلى `Scoped` (`ProcessStartTime` `static` أصلاً، ويعتمد على `IAdminAuditStore` و`ISystemSettingsStore` الباقي `Singleton` و`IHostEnvironment` و`TimeProvider`، ويُحقن فقط في `AdministrationStatusController`).
           4. التحقق المثبت: **لا توجد أي خدمات `Singleton` أو `BackgroundService` / `IHostedService`** (`VerificationRetryWorker` أو خدمات `Identity`/`UserManagement` الخلفية) تحقن `IAdminAuditStore` أو `IAdminAuditService` أو `IAdministrationStatusService` مباشرة؛ لذا لا ينشأ أي `Captive Dependency` ولا يلزم إنشاء Scope إضافي داخل `HostedServices`.
           5. `UserAccountGovernanceCoordinator` و`AccountSecurityService` كلاهما `Scoped` في `IdentityModuleExtensions.cs`، وحقن `IAdminAuditWriter` (`Scoped`) و`IUserAccountGovernanceCoordinator` (`Scoped`) بينهما متوافق 100%.
       - *(فصل النطاق المؤكد: تنفيذ التوكن المقيد للحساب المعلق وفلاتر حظر العمليات التشغيلية مؤجل للنقطة الثالثة ولا يُنفذ في النقطة الثانية).*
   - **خدمة حوكمة تراخيص شركة النقل (`TransportCompanyGovernanceService` في UserManagement):**
     * تختص حصراً بحوكمة **تراخيص أنشطة النقل** الخاصة بالمنشأة: التعليق الإداري للترخيص (`Suspend License`)، رفع التعليق (`Unsuspend License`)، والإلغاء النهائي (`Revoke License`).
     * عند استدعاء حوكمة الحساب العام لشركة النقل، يتم تفويض العملية لمنسق الحوكمة المركزي `IUserAccountGovernanceCoordinator`.
     * تنفيذ استعلام أرشفة الترخيص الملغى القديم باستهداف `@oldRevokedLicenseId` وفحص تأثر صف واحد حصراً وإجراء الـ Rollback الفوري عند عدم التطابق.

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] اكتمال تنفيذ كافة الخدمات والحوكمة وبناء المشاريع المتأثرة بدون أخطاء (`0 Errors`).
- [ ] تأليف اختبارات الوحدة لخدمات الدورات وسلسلة حيازة الوثائق والأهلية التشغيلية وحوكمة الحسابات (يُؤجَّل تشغيل الاختبارات وقياس التغطية المستهدفة ≥ 90% إلى المرحلتين 7 و 8).

---

### المرحلة 4: التكامل الإداري والترقية الذرية المشتركة (`VerificationDecision Checkpoint + SharedTransaction + Idempotent Leasing Retry`)

#### أ. الأهداف والنطاق:
بناء منسقات الترقية وإعادة الفتح والتنفيذ الموحد للقرارات ضمن `SharedTransaction` مملوكة لـ `AdministrationDbContext`، مع تأمين الـ Checkpoint والـ Lease والـ `Idempotency` وMigration التكميلية للجدولين (`administration.verification_decisions` و`user_management.transport_company_license_versions`) دون إنشاء جدول `outbox_messages`.

#### ب. المكونات والـ Migrations المطلوب بناؤها:
0. **ترحيلات قاعدة البيانات التكميلية لـ Phase 4 (بعد النسخ الاحتياطي `pg_dump -Fc` وفحص المخططات في القواعد الثلاث `hamoola_dev` و`hamoola_test` و`hamoola_unit_tests`):**
   - **Migration على `AdministrationDbContext` (`administration.verification_decisions`):**
     * إضافة أعمدة: `lease_owner` (`varchar(100)`, nullable)، `lease_token` (`uuid`, nullable)، `lease_expires_at_utc` (`timestamptz`, nullable)، `last_attempt_at_utc` (`timestamptz`, nullable)، `target_draft_id` (`uuid`, nullable للبيانات التاريخية)، `target_activity_kind` (`varchar(50)`, nullable).
     * تفعيل عمود نظام PostgreSQL `xmin` (`IsRowVersion()`) وحده دون إنشاء `ConcurrencyVersion` مزدوج على `VerificationDecisions`.
     * إنشاء الفهرس الفريد الجزئي `uq_verification_decisions_active_case` على `(case_id)` حيث `processing_status IN ('PendingPromotion', 'PromotionFailed', 'PendingDraftReopen', 'DraftReopenFailed', 'RetryingUnderAdminOverride')` (بأسماء `varchar(50)` المطابقة لقيم `VerificationProcessingStatus`: `0, 2, 3, 4, 5` في C#، وذلك بناءً على تحليل أن القضية الواحدة تقبل إعادة الفتح عبر `AdminOverrideService.ReopenCaseAsync` وحمل عدة قرارات `Completed` تاريخية).
     * إنشاء فهرس الاسترداد المركب `ix_verification_decisions_retry_queue` على `(processing_status, is_exhausted, next_retry_at_utc, lease_expires_at_utc)`.
   - **Migration على `UserManagementDbContext` (`user_management.transport_company_license_versions`):**
     * إضافة عمودي الربط `source_verification_request_id` (`uuid`, nullable) و`source_draft_id` (`uuid`, nullable) دون مساس بالسجلات التاريخية السابقة (`NULL` لها).
     * إنشاء الفهرسين الفريدين الجزئيين `uq_company_license_version_source_request` (`WHERE source_verification_request_id IS NOT NULL`) و`uq_company_license_version_source_draft` (`WHERE source_draft_id IS NOT NULL`) لمنع إنشاء أكثر من إصدار لنفس طلب التوثيق أو دورة المسودة.
1. **دورة القرار وتصميم `Lease` والـ `Fencing` وموزع التنفيذ الموحد (`IVerificationDecisionExecutionDispatcher`):**
   - توحيد آلية التنفيذ المشتركة بين `VerificationDecisionService` و`VerificationRetryWorker` و`AdminOverrideService.RecoverStuckDecisionAsync` في موزع واحد (`VerificationDecisionExecutionDispatcher`).
   - **تسلسل القرار المعتمد (7 خطوات):**
     1. قفل `VerificationCase` (`FOR UPDATE`) والتحقق من صلاحية `Claim` (`Active`، غير منتهية، وللمراجع نفسه).
     2. استخراج وتثبيت `TargetDraftId` و`TargetActivityKind` حتمياً من `VerificationRequest -> VerificationSnapshot.SnapshotDataPayload` (وليس من أحدث مسودة `Submitted`).
     3. حفظ `VerificationDecision` بحالة `PendingPromotion` (أو `PendingDraftReopen` مع `RejectionReasonItems`) في معاملة Checkpoint مستقلة وقصيرة مع حجز **Lease للمحاولة الأولى** (`LeaseOwner`, `LeaseToken`, `LeaseExpiresAtUtc = now + 3m`, `LastAttemptAtUtc = now`) قبل السماح للـ Worker باستلام القرار.
     4. بدء **`SharedTransaction`** حصراً على `AdministrationDbContext`، وقفل صف `VerificationDecision` مبكراً عبر `SELECT ... FOR UPDATE` طوال فترة الترقية، والتحقق من ملكية الـ `Lease` (`Fencing Check`: تطابق `LeaseToken` و`LeaseOwner` وسريان `LeaseExpiresAtUtc` مع تحديث نافذة الـ Lease داخل نفس القفل)، ومشاركة `DbConnection` و`DbTransaction` مع `UserManagementDbContext`.
     5. تنفيذ الترقية أو إعادة الفتح/الرفض النهائي وحفظ `UserManagementDbContext.SaveChangesAsync()` (دون `BeginTransaction`/`Commit`/`Rollback` مستقلة عند استقبال `SharedTransaction`)، ثم تحديث `VerificationDecision = Completed` (وتصفير الـ Lease)، وتحديث `VerificationCase.Status` (`Completed` أو `RejectedWaitingAction`)، وتحرير `VerificationClaim` (`Released`), وإدراج `AdminAuditLog` النهائي في `AdministrationDbContext.AdminAuditLogs`، ثم `SaveChangesAsync()` و`CommitAsync()`.
     6. عند أي فشل (بما فيه فشل `AdminAuditLog`): `sharedTx.RollbackAsync()` كاملاً؛ ثم تسجيل حالة الفشل المميزة (`PromotionFailed` أو `DraftReopenFailed` دون خلط) مع `RetryCount`, `LastFailureError`, `NextRetryAtUtc` وتصفير الـ Lease في معاملة مستقلة قصيرة (ويستمر بقاء الـ Checkpoint قابلاً للاسترداد حتى لو تعذر تسجيل تدقيق الفشل نفسه).
     7. إذا توقف التطبيق (Crash) قبل تسجيل النجاح أو الفشل: يستعيد `VerificationRetryWorker` القرار بعد انتهاء `LeaseExpiresAtUtc`.
2. **منسق الترقية الإدارية لشركة النقل (`TransportCompanyVerificationCoordinator`):**
   - تنفيذ واجهة `ITransportCompanyVerificationCoordinator` مع استقبال `DbTransaction? SharedTransaction` وقراءة `TargetDraftId` و`ActivityKind` من `Snapshot`.
   - فحص الـ `Idempotency` عبر `SourceVerificationRequestId` و`SourceDraftId` و`VerificationRequest.RequestStatus` قبل الترقية بحيث لا تتكرر `LicenseVersion` أو تتضاعف `VerifiedVersion` عند إعادة المحاولة، مع أرشفة أي ترخيص `Revoked` سابق باستهداف `@oldRevokedLicenseId` والتحقق من `rowsAffected == 1`.
   - تحديث `AccountVerificationStatus` وتجميد وثائق الإصدار في `transport_company_license_version_documents`، واستدعاء `SaveChangesAsync` ضمن `SharedTransaction`.
3. **منسق معالجة طلبات الاستكمال والرفض النهائي (`TransportCompanyActionRequiredCoordinator`):**
   - الاشتراك في `SharedTransaction` وتحديد المسودة بـ `TargetDraftId` / `VerificationSnapshot`.
   - الفصل الصارم بين `ActionRequired = 3` و`FinalRejected = 5`: **يُحظر إعادة مسودة `FinalRejected` إلى `Draft` أو `ActionRequired`**؛ ويُعامل تكرار تنفيذ `FinalRejection` لنفس المسودة كنجاح `Idempotent` دون زيادة `EditVersion`.
4. **تكامل مخزن التدقيق الرقابي (`PostgreSqlAdminAuditStore`) والفصل الصارم للمسؤوليات:**
   - في مسار قرارات التوثيق والترقية (`Administration -> UserManagement`): يُكتب `AdminAuditLog` النهائي مباشرة عبر `adminDbContext.AdminAuditLogs` ضمن `SharedTransaction` نفسها دون `IAdminAuditWriter` (الذي يختص بالتدفق العابر من `Identity` في Phase 3)، وبفشل حفظ التدقيق تتراجع المعاملة المشتركة بأكملها.

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] اكتمال تنفيذ المنسقات وتكامل التدقيق الدائم عبر المعاملة الذرية المشتركة (`0 Errors`).
- [ ] تأليف اختبارات التكامل للمعاملة الذرية المشتركة و`Rollback` عند فشل التدقيق (يُؤجَّل تشغيلها الفعلي إلى المرحلتين 7 و 8).

---

### المرحلة 5: واجهات برمجة التطبيقات والأمان وبوابات الدخول (APIs & Security Plan)

#### أ. الأهداف والنطاق:
بناء مسارات الـ API لممثلي الشركات والإدارة، وفرض بوابات الأمان الصارمة (`Strict Gates`)، وحماية الملكية (Ownership) ومنع هجمات IDOR.

#### ب. قائمة مسارات الـ APIs المصنفة:

| الفئة الوظيفية | الطريقة | المسار (Route) | الدور المسموح | شروط الوصول المسبقة والبوابات | الغرض والوظيفة |
|:---|:---:|:---|:---|:---|:---|
| **التسجيل** | `POST` | `/api/user-management/transport-companies/register` | ممثل الشركة المصادق | هوية مصادقة دون ملف منشأة بعد | تسجيل ملف منشأة شركة النقل الأولي |
| **الأنشطة** | `POST` | `/api/user-management/transport-companies/activities` | ممثل الشركة | الهوية معتمدة (البوابة 1) | اختيار أو إضافة أنشطة ناقلة (`TC-D12`) |
| **المنشأة** | `GET` | `/api/user-management/transport-companies/me/draft/foundation` | ممثل الشركة | الهوية معتمدة (`TC-D19`) | جلب مسودة المنشأة الحالية وبياناتها |
| **المنشأة** | `PUT` | `/api/user-management/transport-companies/me/draft/foundation` | ممثل الشركة | الهوية معتمدة | حفظ بيانات المنشأة والسجل تدريجياً |
| **المنشأة** | `POST` | `/api/user-management/transport-companies/me/draft/foundation/submit` | ممثل الشركة | الهوية معتمدة واكتمال السجل | إرسال المنشأة للمراجعة الإدارية (البوابة 2) |
| **المنشأة** | `POST` | `/api/user-management/transport-companies/me/draft/foundation/new-cycle` | ممثل الشركة | الدورة السابقة مرفوضة نهائياً | فتح دورة منشأة جديدة ($N+1$) |
| **التراخيص** | `GET` | `/api/user-management/transport-companies/me/draft/licenses/{activityKind}` | ممثل الشركة | الهوية معتمدة والنشاط مختار | جلب مسودة ترخيص النشاط والوثائق التاريخية |
| **التراخيص** | `PUT` | `/api/user-management/transport-companies/me/draft/licenses/{activityKind}` | ممثل الشركة | الهوية معتمدة (Draft=1 أو ActionRequired=3) | حفظ المسودة والمستندات تدريجياً (يُسمح قبل اعتماد المنشأة) |
| **التراخيص** | `POST` | `/api/user-management/transport-companies/me/draft/licenses/{activityKind}/submit` | ممثل الشركة | **المنشأة معتمدة (البوابة 2)** واكتمال الحقول | إرسال أو إعادة إرسال مسودة الترخيص للمراجعة (يرد بـ 409 إذا لم تُعتمد المنشأة) |
| **التراخيص** | `POST` | `/api/user-management/transport-companies/me/draft/licenses/{activityKind}/renew` | ممثل الشركة | ترخيص قائم معتمد بانتظار التجديد | فتح دورة تجديد مبكر للإصدار التالي ($V+1$) |
| **التراخيص** | `POST` | `/api/user-management/transport-companies/me/draft/licenses/{activityKind}/new-cycle` | ممثل الشركة | الدورة السابقة مرفوضة أو ملغاة | فتح دورة تقديم جديدة ($N+1$) برقم دورة جديد |
| **الوثائق** | `POST` | `/api/user-management/transport-companies/documents/upload` | ممثل الشركة | حساب نشط ودورة مسودة مفتوحة | رفع وثيقة جديدة وحساب بصمة SHA-256 |
| **الوثائق** | `GET` | `/api/user-management/transport-companies/documents/{documentId}/download` | الممثل / المشرف | مالك الوثيقة أو مشرف لديه صلاحية (`AdminOnly`/`VerificationReviewer`) | جلب رابط تنزيل موقع مؤقت زمنياً (`Presigned URL` عبر `/content`) بمفتاح HMAC مستقل وتسجيل التفويض في `AdminAuditLog` |
| **الوثائق** | `GET` | `/api/user-management/transport-companies/documents/{documentId}/content` | الممثل / المشرف | مصادقة JWT فعالة (حساب `Active`) + مطابقة `uid` مع التوقيع ومدة الصلاحية (`5m`) | بث الملف الفيزيائي بأمان مع حماية IDOR وPath Traversal وتسجيل التنزيل الفعلي في `AdminAuditLog` |
| **الأهلية** | `GET` | `/api/user-management/transport-companies/me/eligibility` | ممثل الشركة | التحقق من هوية المنشأة | فحص الأهلية التشغيلية المباشرة للأنشطة (SSOT) وحالة `AccountStatus` مع `Read-Repair` محمي من تعارض التزامن |
| **الإدارة (الأنشطة)** | `POST` | `/api/administration/transport-companies/{userProfileId}/activities/{activityKind}/suspend` | مشرف إداري | سياسة `AdminOnly` | تعليق ترخيص نشاط معين مع بيان السبب (دورة مستقلة عن تعليق الحساب العام) |
| **الإدارة (الأنشطة)** | `POST` | `/api/administration/transport-companies/{userProfileId}/activities/{activityKind}/unsuspend` | مشرف إداري | سياسة `AdminOnly` | رفع التعليق عن ترخيص النشاط واستعادة الفعالية |
| **الإدارة (الأنشطة)** | `POST` | `/api/administration/transport-companies/{userProfileId}/activities/{activityKind}/revoke` | مشرف إداري | سياسة `AdminOnly` | إلغاء ترخيص النشاط نهائياً ونقله للحالة الطرفية (`Revoked = 4`) |
| **الإدارة (الحسابات)** | `POST` | `/api/administration/users/{userId}/suspend` | مشرف إداري | سياسة `AdminOnly` | تعليق الحساب العام (`Suspended = 2`) وتطبيق التوكن المقيد وإبطال الجلسات و`RefreshToken` والتدقيق ذرياً وفق Phase 3 و`TC-D23` |
| **الإدارة (الحسابات)** | `POST` | `/api/administration/users/{userId}/disable` | مشرف إداري | سياسة `AdminOnly` | تعطيل الحساب العام وإبطال الجلسات والتوكنات والتدقيق ذرياً (`Disabled = 3`) |
| **الإدارة (الحسابات)** | `POST` | `/api/administration/users/{userId}/reactivate` | مشرف إداري | سياسة `AdminOnly` | إعادة تفعيل الحساب العام (`Active = 1`) والتدقيق ذرياً |

#### جـ. قواعد الأمان والبوابات الصارمة (Strict Gates & Security Rules):
1. **منع هجمات IDOR وفحص الملكية الصارم:** يتم اشتقاق `transport_company_profile_id` حصراً من `ClaimsPrincipal` للمستخدم المصادق عليه في الـ JWT Token، ولا يُقبل أي معرّف من مسار الـ URL أو الـ Body إلا لمشرفي الإدارة المصرح لهم بنطاقات الصلاحية الإدارية. كما يشترط مسار `/documents/{documentId}/content` مصادقة JWT كاملة ومطابقة `uid` الموقّع مع هوية المتصل، بمفتاح `DocumentSecurity:PresignedUrlHmacKey` مستقل يرفض التشغيل في الإنتاج إذا غاب، مع تسجيل كل من إصدار الرابط والتنزيل الفعلي في `admin_audit_logs`.
2. **هندسة البوابات المتدرجة وفرضها الصارم في الخادم (Backend Gate Enforcement):**
   - **البوابة 1 (Personal Identity Gate):** إلزامية لتمكين إدارة المنشأة وتجهيز التراخيص. أي محاولة لطلب مسارات المنشأة أو التراخيص قبل اعتماد الهوية الشخصية تُرد بـ `403 Forbidden` مع رمز الخطأ `PERSONAL_IDENTITY_NOT_VERIFIED`.
   - **البوابة 2 (Foundation Approval Gate & Drafting Flexibility):**
     * بعد اعتماد الهوية الشخصية (البوابة 1)، **يُسمح للشركة بمرونة كاملة في بدء إعداد مسودات تراخيص الأنشطة الناقلة، واختيار الأنشطة، ورفع المستندات والوثائق، والحفظ التدريجي عبر `PUT`**، حتى لو كانت مسودة المنشأة لا تزال قيد المراجعة أو الإعداد.
     * يُفرض القيد الصارم حصراً عند محاولة **إرسال مسودة ترخيص النشاط للمراجعة الإدارية (`POST /drafts/{kind}/submit`)**؛ حيث يتحقق الخادم من كون المنشأة معتمدة (`is_foundation_approved == true`). فإذا لم تكن المنشأة معتمدة بعد، يُرد بـ `409 Conflict` مع كود الخطأ الصريح `FOUNDATION_APPROVAL_REQUIRED`.
     * بمجرد اعتماد المنشأة رسمياً من قبل الإدارة (Gate 2)، يُفتح قفل الإرسال لكافة مسودات الأنشطة، وتخضع كل مسودة نشاط لمسار مراجعة وقرار إداري مستقل ومحايد تماماً.
   - **البوابة 3 (Operational Eligibility Gate):** تفعيل الأهلية التشغيلية وممارسة أي عمليات نقل مشروط بكون الحساب العام نشطاً (`AccountStatus == Active` عبر `IUserAccountStatusReader`) واعتماد نشاط ناقل واحد على الأقل وسريان إصداره الفعال بالرجوع إلى تاريخ اليوم الفعلي بتوقيت اليمن (مع حماية `Read-Repair` ضد `DbUpdateConcurrencyException`)؛ ومحاولة تنفيذ أي عملية نقل قبل السريان أو مع تعليق/تعطيل الحساب تُرد عبر `ITransportCompanyOperationalGate` / `TransportCompanyOperationalGateFilter` بـ `403 Forbidden` مع كود `OPERATIONAL_ELIGIBILITY_INACTIVE`.

#### د. معايير قبول المرحلة (Exit Criteria):
- [ ] اكتمال نقاط النهاية والـ Controllers وتأليف اختبارات التكامل والأمان واختراق `IDOR` وكسر البوابات (يُؤجَّل تشغيلها الفعلي إلى المرحلتين 7 و 8).

---

### المرحلة 6: المهام الخلفية المجدولة والمراقبة اليومية (Background Jobs & Schedulers)

#### أ. الأهداف والنطاق:
بناء خدمة المجدول اليومي لمعالجة السريان الزمني، وتصفير المؤشرات المنتهية، واستكمال وتأمين `VerificationRetryWorker` على جدول `administration.verification_decisions` بأمان تام ضد التصادم والتنفيذ المكرر دون إنشاء جدول `outbox_messages` في هذا الإصدار.

#### ب. المهام المطلوب تطويرها:
1. **مجدول الانتقال اليومي وسريان التراخيص (`DailyTransitionSweeper`):**
   - يعمل دورياً كل 24 ساعة (عند منتصف الليل فجر اليوم الجديد بتوقيت الجمهورية اليمنية `Asia/Aden` - UTC+3).
   - **فحص التراخيص المعتمدة الفعالة فقط:**
     * يستهدف المجدول حصراً التراخيص ذات الحالة المعتمدة (`authorization_status = TransportCompanyAuthorizationStatus.Approved` أي القيمة `2`) والتي تحمل `is_current = true`.
     * يُحظر تماماً استخدام الأرقام السحرية المباشرة (Magic Numbers) في منطق التطبيق والشيفرات البرمجية، ويُعتمد الرمز المسمى `TransportCompanyAuthorizationStatus.Approved` كأساس ثابت في استعلامات LINQ/Dapper.
     * التراخيص ذات الحالات الأخرى (`NotApproved = 1`, `Suspended = 3`, `Revoked = 4`) يتم تجاوزها تلقائياً؛ حيث إن غير المعتمد لا يمتلك إصداراً نافذاً، والمعلق والمفرغ يخضعان للحوكمة الإدارية المباشرة.
   - **التحديث الذري المشروط بحماية التزامن (`Optimistic Concurrency`):**
     ```sql
     UPDATE user_management.transport_company_licenses 
     SET active_effective_version_id = @newVersionId,
         updated_at_utc = @currentUtc
     WHERE id = @id 
       AND is_current = true 
       AND authorization_status = @approvedStatus
       AND active_effective_version_id IS NOT DISTINCT FROM @expectedOldVersionId 
       AND xmin = @expectedXmin;
     ```
     *حيث يتم تمرير المعامل `@approvedStatus` برمجياً بقيمة `(int)TransportCompanyAuthorizationStatus.Approved`، بما يضمن إزالة أي رقم مباشر (Magic Number) من نص استعلام SQL التزاماً صارماً بالمعيار الهندسي المعتمد.*
   - **معالجة التصادم والتنازع الإداري:**
     إذا كانت الصفوف المتأثرة `0`، فهذا يشير إلى حدوث تعديل متزامن (قرار تعليق، إلغاء، أو ترقية). يقوم المجدول بإعادة قراءة السجل فوراً: فإذا وجد أن الترخيص قد تغيرت حالته (مثل تعليقه أو إلغائه إدارياً أو تعديل إصداراته)، يتراجع المجدول فوراً ويلغي محاولة التحديث احتراماً للقرار الإداري أو التعديل الأحدث.
2. **تأمين ومعالجة الاسترداد وإعادة المحاولة عبر `VerificationDecisions` (`VerificationRetryWorker` — دون إنشاء `outbox_messages` الآن):**
   - فحص واسترداد جميع الحالات الخمس غير المكتملة (`PendingPromotion`, `PendingDraftReopen`, `PromotionFailed`, `DraftReopenFailed`, `RetryingUnderAdminOverride`) في `administration.verification_decisions` وفق جدول الـ `Backoff` المعتمد (`30s, 2m, 5m, 15m, 30m`) وبحد أقصى **`10` قرارات لكل دورة (`MaxDecisionsPerCycle = 10`)** مع مهلة `Lease = 3 minutes` لكل محاولة (ودون `Heartbeat` مستقل لأن `SharedTransaction` يمسك صف القرار بقفل `SELECT ... FOR UPDATE` طوال التنفيذ).
   - **استكمال وتأمين العامل بالاستحواذ الفردي والتنفيذ الموحد (`Acquire-One-Execute-One`):**
     * استحواذ فردي متسلسل (`AcquireNextDueDecisionAsync`) في معاملة قصيرة مستقلة عبر `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1` مع تعيين `LeaseOwner` + `LeaseToken` + `LeaseExpiresAtUtc` والالتزام (`Commit`) الفوري، ثم التنفيذ المباشر للقرار المستحوذ في `IServiceScope` جديد عبر `IVerificationDecisionExecutionDispatcher.ExecuteWithLeaseAsync` دون إبقاء أي دفعة محجوزة بالذاكرة بانتظار التنفيذ، والانتقال للقرار التالي بعد اكتمال القرار الحالي فقط.
     * فرض `SELECT ... FOR UPDATE` و`Fencing Check` داخل `sharedTx`: التحقق من تطابق `LeaseToken` و`LeaseOwner` وسريان `LeaseExpiresAtUtc` وتجديد نافذة الحيازة تحت القفل نفسه، وإجهاض المحاولة المتأخرة بالتراجع (`Rollback`) إن سُحب الـ Lease.
     * تحديد حالة `VerificationCase` بعد التعافي حسب نوع القرار ومحتواه (`IdentityApproved` أو `FINAL_REJECTION` $\rightarrow$ `Completed`؛ و`ActionRequired` $\rightarrow$ `RejectedWaitingAction`).
     * تحرير `VerificationClaim` (`Released` ومسح `ActiveClaimId`) عند الاكتمال **وكذلك** عند وصول القرار إلى `IsExhausted = true` (مع تسجيل `AdminAuditLog` بمستوى `Critical` ومنع إصدار قرار متعارض ببقاء الفهرس الفريد الجزئي سارياً على القرار غير المكتمل).

#### جـ. معايير قبول المرحلة (Exit Criteria):
- [ ] اكتمال تنفيذ المجدول اليومي وتأمين `VerificationRetryWorker` لقرارات شركات النقل وتأليف اختبارات محاكاة اليوم الجديد والتصادم ومنع التكرار (يُؤجَّل تشغيلها الفعلي إلى المرحلتين 7 و 8).

---

### المرحلة 7: استراتيجية الجودة والاختبارات الشاملة للسيناريوهات الـ 39 (Testing & QA Strategy)

#### أ. الأهداف والنطاق:
تغطية وثيقة التصميم بحزمة اختبارات آلية محكمة تستوعب **كافة السيناريوهات الـ 39 الواردة في التصميم** دون استثناء، وموزعة عبر طبقات الهرم الاختباري.

#### ب. مصفوفة ربط السيناريوهات الـ 39 بمراحل ومستويات الاختبار:

| رقم السيناريو | عنوان السيناريو ومحتواه من وثيقة التصميم | مستوى الاختبار | مشروع وموقع الاختبار المقترح | المرحلة المنجزة |
|:---:|:---|:---:|:---|:---:|
| **1** | التسجيل برقم هاتف فريد ورفض المكرر وتوليد OTP | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/RegistrationTests.cs` | Phase 3 |
| **2** | التحقق من الهاتف وحظر إنشاء الحساب قبل اكتمال OTP | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/RegistrationTests.cs` | Phase 3 |
| **3** | توثيق الهوية كبوابة إلزامية وحظر الانتقال للمنشأة قبل الاعتماد | E2E / API | `Hamoola.Api.IntegrationTests/TransportCompany/GateValidationTests.cs` | Phase 5 |
| **4** | تعديل مسودة الهوية بمرونة وحظر التعديل بعد الإرسال | Unit / Domain | `Hamoola.UserManagement.Tests/Unit/TransportCompany/DraftLifecycleTests.cs` | Phase 3 |
| **5** | طلب استكمال الهوية (ActionRequired) وإعادة الإرسال | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/ActionRequiredTests.cs` | Phase 4 |
| **6** | رفض الهوية الشخصية نهائياً (`FinalRejected`): إغلاق دورة الهوية الحالية ومنع بدء دورة المنشأة التابعة لها، مع بقاء حساب المستخدم مفتوحاً والسماح ببدء دورة هوية جديدة (`Cycle N+1`) وفق `TC-D27` مع الاحتفاظ بالسجل التاريخي الكامل | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/RejectionTests.cs` | Phase 4 |
| **7** | اعتماد المنشأة كبوابة ثانية: إتاحة إعداد مسودة الترخيص ورفض إرسالها بـ 409 (FOUNDATION_APPROVAL_REQUIRED) قبل الاعتماد | E2E / API | `Hamoola.Api.IntegrationTests/TransportCompany/GateValidationTests.cs` | Phase 5 |
| **8** | استقلال أنشطة النقل الستة وتقديم كل نشاط في مسار مراجعة منفصل | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/IndependentActivityTests.cs` | Phase 4 |
| **9** | استقلال قرارات الإدارة لكل نشاط ناقل دون تأثر الأنشطة الأخرى | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/IndependentActivityTests.cs` | Phase 4 |
| **10** | القاعدة الذهبية للاعتماد: تفعيل الحساب فور اعتماد أول نشاط ناقل | Domain / Int | `Hamoola.UserManagement.Tests/Unit/TransportCompany/AccountStatusTests.cs` | Phase 3 |
| **11** | حصر الأهلية التشغيلية في الأنشطة المعتمدة فقط وحظر غير المعتمد | Domain / Int | `Hamoola.UserManagement.Tests/Unit/TransportCompany/EligibilityTests.cs` | Phase 3 |
| **12** | مراجعة نشاط إضافي لاحق لا تسقط اعتماد الحساب الإجمالي القائم | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/SubsequentActivityTests.cs` | Phase 4 |
| **13** | طلب استكمال لنشاط لاحق لا يسقط اعتماد الحساب الإجمالي القائم | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/SubsequentActivityTests.cs` | Phase 4 |
| **14** | رفض نشاط إضافي لاحق لا يسقط اعتماد الحساب الإجمالي القائم | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/SubsequentActivityTests.cs` | Phase 4 |
| **15** | التقديم لدورة جديدة بعد الرفض النهائي مع ترقيم تراكمي كثيف | Unit / DB | `Hamoola.UserManagement.Tests/Unit/TransportCompany/CycleNumberingTests.cs` | Phase 3 |
| **16** | حظر فتح دورتين نشطتين لنفس النشاط في نفس الوقت (القيد الجزئي) | DB Constraint | `Hamoola.UserManagement.Tests/Unit/TransportCompany/ConstraintTests.cs` | Phase 2 |
| **17** | استمرار الأهلية للترخيص القديم أثناء دراسة طلب التجديد المبكر | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/EarlyRenewalTests.cs` | Phase 4 |
| **18** | عدم تداخل الصلاحية وتطبيق تواريخ السريان عند اعتماد التجديد المبكر | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/EarlyRenewalTests.cs` | Phase 4 |
| **19** | حسم الـ SSOT عند تأخر مؤشر الكاش وتنفيذ الإصلاح الذاتي (Read-Repair) | Domain / Unit | `Hamoola.UserManagement.Tests/Unit/TransportCompany/ReadRepairTests.cs` | Phase 3 |
| **20** | مرجعية توقيت اليمن (Asia/Aden) وسريان الترخيص حتى نهاية اليوم | Unit / Domain | `Hamoola.UserManagement.Tests/Unit/TransportCompany/TimePolicyTests.cs` | Phase 1 |
| **21** | المعاملة الذرية المشتركة وتراجع التعديلات بالكامل عند فشل التدقيق | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/AtomicTransactionTests.cs` | Phase 4 |
| **22** | حماية التزامن الشامل: تعليق متزامن مع اعتماد تجديد ورفض بـ 409 | Concurrency | `Hamoola.Api.IntegrationTests/TransportCompany/ConcurrencyTests.cs` | Phase 4 |
| **23** | كثافة ترقيم الدورات بعد التراجع (Gapless Rollback Guarantee) | Concurrency / DB | `Hamoola.UserManagement.Tests/Unit/TransportCompany/CycleNumberingTests.cs` | Phase 3 |
| **24** | منع تداخل فترات السريان واختبار حدود التواريخ الشاملة ([T1, T2] و [T2+1, T3]) | DB Constraint | `Hamoola.UserManagement.Tests/Unit/TransportCompany/ExclusionConstraintTests.cs` | Phase 2 |
| **25** | دورة حياة الترخيص بعد Revoked وتضييق نطاق الأرشفة وفحص الصفوف | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/RevocationArchivalTests.cs` | Phase 4 |
| **26** | مجدول الانتقال اليومي: استهداف التراخيص المعتمدة (Approved=2) وإعادة القراءة عند التصادم | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/SweeperTests.cs` | Phase 6 |
| **27** | السباق التزامني لفتح دورات التراخيص والقفل التشاؤمي لصف الشركة | Concurrency | `Hamoola.Api.IntegrationTests/TransportCompany/ConcurrencyTests.cs` | Phase 3 |
| **28** | تصنيف حالات التحرير (1 و 3) مقابل حالات الاعتماد (2 و 4 و 5) في قيد المسودة | DB Constraint | `Hamoola.UserManagement.Tests/Unit/TransportCompany/DraftCheckConstraintTests.cs` | Phase 2 |
| **29** | الحفظ التدريجي في ActionRequired ومنع إعادة الإرسال قبل الاكتمال | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/ActionRequiredDraftTests.cs` | Phase 4 |
| **30** | منع تعديل وحذف المسودات الطرفية عبر المشغّل الموحد trg_company_license_draft_immutability ودالة trg_prevent_terminal_draft_mutation | DB Trigger | `Hamoola.UserManagement.Tests/Unit/TransportCompany/TriggerImmutabilityTests.cs` | Phase 2 |
| **31** | ثبات المسودة المعتمدة Approved وحوكمة مسار التصحيح الإداري الرسمي | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/ApprovedImmutabilityTests.cs` | Phase 4 |
| **32** | حماية وثائق الدورات التاريخية وتطبيق ON DELETE RESTRICT | DB Constraint | `Hamoola.UserManagement.Tests/Unit/TransportCompany/DocumentIntegrityTests.cs` | Phase 2 |
| **33** | رفع وثيقة أولى ثم بديلة أثناء ActionRequired وبقاء الوثيقتين بالدورة | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/DocumentChainOfCustodyTests.cs` | Phase 4 |
| **34** | دعم تعدد الوثائق لنوع المستند نفسه (شهادة رئيسية وملاحق تشغيلية) | Domain / Int | `Hamoola.Api.IntegrationTests/TransportCompany/MultiDocumentTests.cs` | Phase 3 |
| **35** | تجميد مراجع الوثائق التي استند إليها قرار الاعتماد في version_documents | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/VersionDocumentFreezeTests.cs` | Phase 4 |
| **36** | محاولة حذف وثيقة تاريخية مستبدلة وتصدي ON DELETE RESTRICT | DB Constraint | `Hamoola.UserManagement.Tests/Unit/TransportCompany/DocumentIntegrityTests.cs` | Phase 2 |
| **37** | منع استبدال الملف الفيزيائي في مكانه وإثبات التخزين غير التدميري WORM | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/StorageWormTests.cs` | Phase 3 |
| **38** | رفع وثيقة جديدة في دورة لاحقة (N+1) وعزل وثائق الدورات تماماً | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/CycleDocumentIsolationTests.cs` | Phase 4 |
| **39** | تصحيح وثيقة مرفوعة بالخطأ مع حفظ أثرها وسجلها الرقابي الكامل | Integration | `Hamoola.Api.IntegrationTests/TransportCompany/DocumentCorrectionTests.cs` | Phase 4 |

#### جـ. معايير قبول المرحلة 7 وتوحيد معايير الجودة المستقلة:
تُفصل وتُوحد معايير القبول النهائية على ثلاثة محاور مستقلة واضحة دون أي تعارض في النسب أو الشروط:
1. **معيار نجاح السيناريوهات المعتمدة (100% Pass Rate):** نجاح **39/39** سيناريو بالكامل في المرحلة 7 (بالإضافة لاختبارات الحوكمة والتدقيق الدائم المحددة أدناه) دون أي فشل أو تخطٍ (`0 Failed, 0 Skipped`).
2. **معيار تغطية الشيفرة البرمجية المستهدف (Target Code Coverage ≥ 90%):** تحقيق نسبة تغطية كود لا تقل عن **90%** لمكونات موديول `TransportCompany` الجديدة والمعدّلة (تُقاس إجمالاً في المرحلة النهائية 7/8 وليس أثناء المراحل 1–6).
3. **معيار انعدام الانحدار (Zero Regression — 100% Baseline Preservation):** الحفاظ بنسبة **100%** على نجاح كافة الاختبارات الخضراء المثبتة في خط الأساس بالمرحلة 0 عبر جميع الموديولات، مع عزل وتوثيق أي إخفاقات تاريخية سابقة ثبتت مسبقاً في تقرير خط الأساس.

- **اختبارات PostgreSQL الفعلية لحوكمة الحسابات الستة والتدقيق الدائم (`TC-D23` — تُنفذ في المرحلتين 7 و 8):**
  * تحديث اختبارات `UserAccountGovernanceUnitTests`: تعديل `Scenario31` و`Scenario32` لاختبار رفض تعليق الحساب العام (`POST /api/administration/users/{userId}/suspend` و`SuspendAccountAsync`) برمز `409 Conflict — SUSPENDED_STATE_DEFERRED_TO_PHASE3` مع بقاء `AccountStatus` دون تغيير؛ والاحتفاظ بـ `Scenario33` لتعطيل الحساب (`Disabled = 3`)؛ وإضافة اختبارات تغطي إعادة التفعيل (`Reactivate` إلى `Active = 1`)، والحماية الدفاعية للحسابات المعلقة القائمة مسبقاً (`account_status = 2` في `hamoola_test` و`hamoola_unit_tests`) في المصادقة وتجديد التوكن و`OnTokenValidated` دون تعديل صفوفها، واختبار ذرية `IAdminAuditWriter` والتراجع الكامل (`Rollback`) عند فشل حفظ التدقيق.
  * اختبار تكامل PostgreSQL حقيقي لكل نوع من الأنواع الستة المرتبطة فعلياً بملفاتها (`Customer`، `IndividualMerchant`، `CompanyMerchant`، `Driver`، `TransportOffice`، `TransportCompany`) للتحقق من حفظ `AccountStatus`، وتوافق `IsEnabled` وقيد `chk_aspnetusers_account_status_is_enabled_sync`، وتدوير `SecurityStamp` وإبطال `user_sessions` و`refresh_tokens` القديمة فوراً.
  * اختبار وحدة وتكامل DI (`ValidateScopes: true`) يثبت خلو شجرة الاعتماديات بعد تحويل `IAdminAuditStore` و`IAdminAuditService` و`IAdministrationStatusService` إلى `Scoped` من أي `Captive Dependency`، ويثبت أن `ApplicationUser.AccountStatus` هو مصدر الحقيقة الوحيد وأن `IsEnabled` مقيدة (`private set`) ولا تتغير مستقلة عن `ApplyAccountStatus`، وأن `AccountSecurityService` يعمل موحداً عبر `IUserAccountGovernanceCoordinator`.
  * اختبار تكامل PostgreSQL للتدقيق الدائم يثبت الكتابة في `administration.admin_audit_logs` عبر كل من `UserAccountGovernanceController` و`AccountSecurityService` والقراءة الفعلية عبر `GET /api/administration/audit-logs` (`PostgreSqlAdminAuditStore`) وسياق `AdministrationDbContext.AsNoTracking()` مستقل، بالإضافة إلى اختبار `Rollback` الذري عند محاكاة فشل `IAdminAuditWriter` في مسار الحوكمة وفشل `AdminAuditLogs` في مسار التوثيق.
  * **اختبارات تكامل وتزامن دورة `VerificationDecisions` و`Leasing Retry` (تُؤلف في Phase 4 / 6 وتُشغَّل في Phase 7 فقط):**
    1. توقف (`Crash`) بعد حفظ Checkpoint وقبل بدء `sharedTx` واسترداد `PendingPromotion`/`PendingDraftReopen` بعد انتهاء `Lease`.
    2. توقف (`Crash`) أثناء `sharedTx` والتحقق من عدم بقاء ترقية جزئية واسترداد الـ Worker.
    3. فشل حفظ `AdminAuditLog` أثناء `sharedTx` والتحقق من `Rollback` الكامل للترقية وإكمال القرار، مع بقاء الـ Checkpoint قابلاً للاسترداد حتى عند تعذر تسجيل تدقيق الفشل.
    4. تكرار تنفيذ الترقية والتحقق من الـ `Idempotency` via `SourceVerificationRequestId` و`SourceDraftId` وعدم تكرار `LicenseVersion` أو `VerifiedVersion`.
    5. تنافس عاملي `VerificationRetryWorker` على نفس القرار وتأكيد معالجة واحدة فقط عبر `FOR UPDATE SKIP LOCKED` + `LeaseToken`.
    6. انتهاء `LeaseExpiresAtUtc` أثناء التنفيذ البطيء واستحواذ عامل جديد ثم فشل العامل القديم عبر `Fencing Check`.
    7. تكرار طلب اعتماد القضية أو وصول طلبين متزامنين من مسؤولين ومنعه عبر `FOR UPDATE` والفهرس الفريد الجزئي `uq_verification_decisions_active_case` (`409 Conflict`).
    8. استرداد `PendingPromotion` و`PendingDraftReopen` العالقتين، واسترداد `PromotionFailed` و`DraftReopenFailed` منفصلين دون خلط.
    9. التحقق من ثبات `FinalRejected` (عدم العودة إلى `Draft`/`ActionRequired` وتكرار الـ FinalRejection دون تعديل `EditVersion` وإغلاق القضية `Completed`) وفصلها عن `ActionRequired` (`RejectedWaitingAction`).
    10. تقديم مسودتين متزامنتين لنشاطين مختلفين لنفس الشركة واستخراج `ActivityKind`/`TargetDraftId` بدقة من `VerificationSnapshot` دون التباس.
    11. استنفاد المحاولات (`IsExhausted = true`)، تحرير `Claim` النشطة، تسجيل `AdminAuditLog` حرج، وتدخل `SuperAdmin` عبر `AdminOverrideService.RecoverStuckDecisionAsync` لإتمام القرار بنجاح.
  * تحديث نماذج الاختبارات القائمة التي تنشئ تراخيص محددة المدة جديدة (مثل `TransportCompanyDatabaseConstraintIntegrationTests`) لتزويدها بقيم `OfficialDocumentExpiryDate` صحيحة، مع إضافة اختبارات تتحقق من عدم منح `is_legacy_record = true` أي صلاحية تشغيلية أو اعتماد تلقائي.

---

### المرحلة 8: البناء الكامل والتحقق من الترقية والانحدار النهائي (Build, Migration Verification & Release)

- **الحالة:** **Completed** (اعتماد رسمي بتاريخ 28 نوفمبر 2026)
- **نتائج الإغلاق الموثقة:**
  - البناء الكامل للحل (`Hamoola-Backend/Hamoola.slnx`) في وضعي `Debug` و`Release`: **`0 Error(s)`**.
  - تشغيل كافة مشاريع الاختبارات الأربعة بعد آخر تعديل: **`594 / 594` Passed (`0 Failed`, `0 Skipped`)** (`Identity`: `95/95`، `Administration`: `55/55`، `UserManagement`: `234/234`، `Api.IntegrationTests`: `210/210`).
  - تغطية الكود (`Cobertura` باستبعاد `Migrations/` و`tests/`): **`3218 / 3481` (`92.44%`)** شامل `Configurations/` و**`2886 / 3149` (`91.65%`)** باستبعاد `Configurations/`.
  - حسم إصلاح `UserProfileId = userProfile.Id` في `TransportCompanyRegistrationService.cs` مع إضافة اختبار `RegisterTransportCompanyAsync_Succeeds_WhenUserProfileIdDiffersFromUserId`.
  - التحقق من استقرار الـ Migrations وقواعد البيانات (`identity: 4`, `user_management: 13`, `administration: 8`, `transport_resources: 1`).

#### أ. الأهداف والنطاق:
التحقق النهائي الشامل من الحل البرمجي، واختبار تطبيق الترقية والتراجع في بيئة نظيفة، وتأكيد جاهزية الإصدار للاعتماد.

#### ب. خطوات التحقق الإلزامية:
1. **بناء الحل بنسبة 100%:** `dotnet build Hamoola.sln -c Release` والتأكد من خلوه من أي تحذيرات أو أخطاء.
2. **اختبار ترقية وتراجع Migrations (`Up/Down/Up`) على قاعدة اختبار معزولة حصراً:**
   - **حظر الاختبار على `hamoola_dev`:** يُمنع منعاً باتاً تنفيذ اختبار التراجع وإعادة الترقية (`Up/Down/Up`) على قاعدة `hamoola_dev` مباشرة؛ يُقتصر الاختبار على **قاعدة اختبار معزولة ومخصصة** (مثل `hamoola_test` أو `hamoola_unit_tests`).
   - أخذ نسخة احتياطية كاملة (`pg_dump -Fc`) للقاعدة الاختبارية المعزولة قبل اختبار الترقية أو التراجع مباشرة، ودون حذف أو إعادة إنشاء أي قاعدة بيانات ودون فقدان أي بيانات موجودة.
   - تنفيذ `dotnet ef database update` $\leftarrow$ التراجع عبر `Down()` إلى الترحيل السابق $\leftarrow$ إعادة تطبيق الترقية حتى أحدث إصدار وتأكيد سلامة القيود والفهارس ودالة `Down()`.
3. **تشغيل فحص الانحدار الكامل (Full Regression Suite — هنا مع المرحلة 7 فقط):**
   - تشغيل اختبارات موديولات `Identity`, `UserManagement`, `Administration`, و `Api.IntegrationTests` (شاملةً اختبارات الوحدة والتكامل وE2E).
   - التأكد من تحقيق معيار **Zero Regression (100%)** لبقاء كافة اختبارات خط الأساس الخضراء ناجحة بالكامل (السائقين والتجار ومكاتب النقل والهوية والإدارة)، وقياس تغطية الكود المستهدفة `≥ 90%` لموديول `TransportCompany`.
4. **فحص سجلات التدقيق والأداء:**
   - فحص استعلامات الفهارس والتأكد من عدم وجود استعلامات مسح كامل للجداول (Seq Scans) في استعلامات التراخيص والأهلية.

---

## 6. جدول الاعتماديات وترتيب التنفيذ (Dependencies & Execution Sequence)

| المرحلة | حزمة الأعمال الرئيسية | الاعتماديات المسبقة | المخرجات البرمجية القابلة للتسليم | معيار القبول والاعتماد (DoD) | إمكانية التنفيذ المتوازي |
|:---:|:---|:---|:---|:---|:---:|
| **P0** | خط الأساس وفحص البنية الحالية | لا يوجد | تقرير خط الأساس وبيئة التطوير | نجاح بناء الحل (`dotnet build`) وتوثيق خط الأساس من التقارير الموثوقة (دون تشغيل اختبارات) | مستقلة (خطوة أولى إلزامية) |
| **P1** | عقود BuildingBlocks وطبقة الدومين | P0 | الكيانات، الـ Enums، الواجهات، والحراس، واختبارات الوحدة المؤلفة | اكتمال التنفيذ وبناء 0 Errors وتأليف الاختبارات (التشغيل مؤجل إلى P7/P8) | متسلسلة (تعتمد على P0) |
| **P2** | مخططات قاعدة البيانات وMigrations | P1 | ملفات الـ Migrations، القيود، والمشغلات | توليد وتطبيق الترحيل الأمامي والتحقق من التعريفات (اختبار Up/Down/Up المعزول مؤجل إلى P8) | متسلسلة (تعتمد على P1) |
| **P3** | خدمات الدومين والمسودات والوثائق والأهلية | P2 | خدمات التطبيق وحاسبة الأهلية والتخزين واختبارات الوحدة المؤلفة | اكتمال التنفيذ وبناء 0 Errors وتأليف الاختبارات (التشغيل والتغطية ≥ 90% مؤجلان إلى P7/P8) | يمكن موازاة الوثائق مع الأهلية |
| **P4** | تكامل Administration والترقية الذرية | P3 | Coordinators، المعاملة المشتركة، والتدقيق واختبارات التكامل المؤلفة | اكتمال التنفيذ وبناء 0 Errors وتأليف الاختبارات (التشغيل مؤجل إلى P7/P8) | متسلسلة (تعتمد على P3) |
| **P5** | واجهات الـ APIs وحوكمة الأمان | P4 | Controllers، Endpoints، وبوابات الأمان واختبارات الـ API/IDOR المؤلفة | اكتمال التنفيذ وبناء 0 Errors وتأليف الاختبارات (التشغيل مؤجل إلى P7/P8) | متسلسلة (تعتمد على P4) |
| **P6** | المجدولات اليومية واسترداد القرارات | P5 | `DailyTransitionSweeper` و`VerificationRetryWorker` والاختبارات المؤلفة | اكتمال التنفيذ وبناء 0 Errors وتأليف الاختبارات (التشغيل مؤجل إلى P7/P8) | يمكن موازاتها جزئياً مع P5 |
| **P7** | تشغيل حزمة الاختبارات الشاملة (الـ 39 سيناريو) | P6 (والمراحل السابقة) | 39 سيناريو اختبار منفذ وموثق + اختبارات `TC-D23` | **أول مرحلة لتشغيل الاختبارات:** نجاح 39/39 (100%) + `0 Failed, 0 Skipped` | يتجمع التأليف خلال P1–P6 ويُشغَّل هنا |
| **P8** | البناء والتحقق المعزول من الترقية والانحدار | P7 | حزمة الإصدار النهائي وتقرير الإغلاق | 0 أخطاء بناء، اختبار Up/Down/Up معزول، تغطية `TransportCompany ≥ 90%`، وZero Regression 100% — **الحالة: Completed (28 نوفمبر 2026)** | المرحلة الختامية الإلزامية |

---

## 7. سجل إدارة المخاطر التقنية (Risk Register)

| # | الخطر التقني المحتمل | الاحتمالية | التأثير | آلية الوقاية الهندسية المسبقة | إجراءات التحقق ومعيار الأمان |
|:---:|:---|:---:|:---:|:---|:---|
| **R1** | فشل قيد الاستبعاد الزمني لغياب امتداد `btree_gist` في PostgreSQL | متوسطة | مرتفع جداً | تضمين `CREATE EXTENSION IF NOT EXISTS btree_gist;` في أول سطر بـ Migration. | فحص وجود الامتداد في قاعدة البيانات قبل إنشاء قيد الاستبعاد. |
| **R2** | تعارض تزامني بين تعديل ممثل الشركة وقرار المشرف الإداري على المسودة | مرتفعة | مرتفع | استخدام رمز إصدار المسودة `edit_version` مع القفل التشاؤمي للصف `FOR UPDATE`. | اختبار تصادم نسختين في وقت واحد وتأكيد رجوع رمز `409 Conflict`. |
| **R3** | تشكل حالة هجينة عند فشل حفظ سجل التدقيق في Administration | منخفضة | حرج | فرض المعاملة الذرية المشتركة `sharedTx` ونفس الاتصال بين السياقين واستدعاء التراجع `Rollback`. | محاكاة انقطاع التدقيق وتأكيد تراجع تعديل الترخيص بالكامل. |
| **R4** | تداخل فترات السريان عند التجديد المبكر لاشتراك يوم السريان ($T_2$) | متوسطة | مرتفع | اعتماد قاعدة $T_{	ext{new}} = T_2 + 1	ext{ day}$، وقيد قاعدة البيانات الصارم `daterange('[]')`. | اختبار محاولة إدخال نفس اليوم وتأكيد إحباط العملية بقيد الاستبعاد. |
| **R5** | فقدان أو حذف وثيقة تاريخية سابقة بعد رفع وثيقة بديلة أثناء الاستكمال | متوسطة | حرج | استخدام جدول `transport_company_license_draft_documents` كـ SSOT والمفاتيح الأجنبية المقيدة `ON DELETE RESTRICT` مع إبقاء `transport_license_document_id` مؤشراً مشتقاً فقط. | محاولة حذف وثيقة سابقة وتأكيد اعتراض قاعدة البيانات ومنع الحذف. |
| **R6** | تعديل مسودة ترخيص أو منشأة بعد اعتمادها أو رفضها نهائياً | متوسطة | حرج | فرض المشغّلين الموحدين `trg_company_license_draft_immutability` و `trg_company_foundation_draft_immutability` مع دالة `trg_prevent_terminal_draft_mutation` وحراس الدومين لمنع UPDATE/DELETE. | اختبار محاولة استدعاء UPDATE أو DELETE وتأكيد رمي استثناء المشغّل فورياً لكافة المسودات الطرفية. |
| **R7** | تفاوت احتساب انتهاء التراخيص بفارق 3 ساعات بين UTC وتوقيت اليمن | مرتفعة | متوسط | اعتماد `Asia/Aden` (UTC+3) كمرجعية تقويمية رسمية موحدة في الكود واستعلامات SQL. | محاكاة الساعة 00:00:01 فجر يوم الانتهاء وتأكيد مطابقة السريان. |
| **R8** | انكسار الاختبارات الحالية لمكاتب النقل أو التجار (Regression) | منخفضة | مرتفع جداً | عزل كيانات وجداول `TransportCompany` تماماً وعدم تعديل الموديولات الأخرى إلا عبر العقود المشتركة. | تأليف الاختبارات خلال المراحل، ثم تشغيل حزمة الانحدار الكاملة ومطابقتها مع خط الأساس المعتمد في المرحلتين 7 و 8 النهائيتين (Zero Regression 100%). |

---

## 8. خطة إدارة قاعدة البيانات وبيئات العمل (Database & Safety Plan)

1. **فصل بيئة التطوير عن بيئة اختبار الـ Migrations والاختبارات الآلية:**
   - قاعدة `hamoola_dev` (المنفذ `5434` عبر `DefaultConnection`) مخصصة للتطوير وتطبيق الترحيلات الأمامية (`Forward Migrations`) فقط، **ويُمنع منعاً باتاً تشغيل اختبار التراجع وإعادة الترقية (`Up/Down/Up`) أو الاختبارات الآلية عليها مباشرة**.
   - تُخصَّص قواعد اختبار معزولة (`hamoola_test` و`hamoola_unit_tests`) لتشغيل اختبارات الوحدة والتكامل واختبار `Up/Down/Up` للترحيلات.
   - يُمنع منعاً باتاً تنفيذ أي Migrations أو اختبارات على أي قاعدة بيانات إنتاجية أو بيئة خارجية مشتركة، ولا يُسمح بحذف أو إعادة إنشاء أي قاعدة بيانات أو فقدان أي بيانات قائمة.
2. **استراتيجية النسخ الاحتياطي (Backup Strategy):**
   - أخذ نسخة احتياطية محلية كاملة (`pg_dump -Fc <db_name> > backup_pre_migration.dump`) **قبل أي تطبيق Migration أو أي اختبار ترقية/تراجع** على `hamoola_dev` أو على القاعدة الاختبارية المعزولة.
3. **التحقق من سلاسل الاتصال والـ Target Environment:**
   - ضبط البيئة محلياً بـ `ASPNETCORE_ENVIRONMENT=Development` والتأكد الصارم من توجيه `dotnet ef` وسلاسل الاتصال إلى الخادم المحلي وقاعدة البيانات الصحيحة قبل التنفيذ.
4. **خطة التراجع والاستعادة (Rollback & Disaster Recovery Plan):**
   - كتابة دالة `Down()` البرمجية في كل Migration بعناية تامة لإلغاء الجداول والقيود والـ Triggers المعنية فقط دون المساس بالجداول والبيانات السابقة.
   - في حال حدوث أي خطأ أثناء اختبار `Up/Down/Up` على القاعدة المعزولة أو الترقية، يتم استعادة النسخة الاحتياطية فوراً عبر `pg_restore` دون حذف البيانات المشروعة.

---

## 9. شروط قبول المراحل (Phase Acceptance Criteria)

لا يجوز الانتقال من أي مرحلة إلى المرحلة التالية إلا بعد استيفاء الشروط التالية (مع التزام تأجيل تشغيل كافة الاختبارات وقياس التغطية إلى المرحلتين `7` و`8` فقط):
- **Phase 0:** بناء الحل بنجاح 100% (`0 Errors`)، ومراجعة تقارير الاختبارات السابقة الموثوقة وتوثيق خط الأساس المتاح، وعزل أي إخفاقات تاريخية سابقة، واعتماد معيار Zero-Regression Standard (دون تشغيل `ArchitectureTests` أو أي اختبارات أخرى في هذه المرحلة).
- **Phase 1:** اكتمال كيانات الدومين والعقود والواجهات والحراس وبناؤها (`0 Errors`) وتأليف اختبارات الوحدة الخاصة بها (دون تشغيل).
- **Phase 2:** أخذ نسخة احتياطية وتطبيق الترحيلات الأمامية (`Forward`) وتأكيد وجود القيود والفهارس و`Triggers` في المخطط (ويُؤجَّل اختبار `Up/Down/Up` المعزول والاختبارات الفعلية للقيود إلى المرحلتين 7 و8).
- **Phase 3:** اكتمال خدمات التطبيق والأهلية التشغيلية والتخزين وحوكمة الحسابات وبناؤها (`0 Errors`) وتأليف اختبارات الوحدة الخاصة بها (دون تشغيل).
- **Phase 4:** اكتمال المنسقات وتكامل `Administration` وتوحيد التدقيق الدائم عبر المعاملة الذرية وبناؤها (`0 Errors`) وتأليف اختبارات التكامل (دون تشغيل).
- **Phase 5:** اكتمال الـ APIs، وفرض البوابات الصارمة، وبناؤها (`0 Errors`) وتأليف اختبارات التكامل و`IDOR` (دون تشغيل).
- **Phase 6:** اكتمال تنفيذ المجدول اليومي وتأمين `VerificationRetryWorker` على `VerificationDecisions` (دون إنشاء `outbox_messages`) وبناؤها (`0 Errors`) وتأليف اختبارات التزامن والتوقيت (دون تشغيل).
- **Phase 7:** **التشغيل الفعلي الشامل للاختبارات:** نجاح السيناريوهات الـ 39 بالكامل (`39/39 Passed`, `0 Failed`, `0 Skipped`)، ونجاح اختبارات حوكمة الحسابات الستة والتدقيق الدائم.
- **Phase 8:** **Completed (28 نوفمبر 2026)** — نجاح البناء في وضعي `Debug` و`Release` (`0 Errors`)، واجتياز اختبار الترقية والتراجع `Up/Down/Up` على القاعدة الاختبارية المعزولة بعد النسخ الاحتياطي، وتحقيق تغطية الكود لموديول `TransportCompany` (`92.44%` شامل `Configurations/` و`91.65%` باستبعادها)، ونجاح **594/594** اختباراً (`0 Failed`, `0 Skipped`).

---

## 10. قائمة التحقق للإصدار النهائي والإغلاق (Final Release Checklist)

- [x] بناء الحل بالكامل بنجاح: `dotnet build` في وضعي `Debug` و`Release` (`0 Errors`).
- [x] تطبيق Migrations بالترتيب الزمني الصحيح ومطابقة الـ Snapshots، واجتياز اختبار `Up/Down/Up` على قاعدة اختبار معزولة مع أخذ نسخة احتياطية مسبقة، والتحقق من ثبات سجلات `__EFMigrationsHistory` عبر `hamoola_dev` و`hamoola_test` و`hamoola_unit_tests`.
- [x] نجاح كافة اختبارات الـ Architecture Tests المضمنة في مشاريع الاختبارات والتأكد من نظافة الحدود المعمارية وخلو DI من `Captive Dependency`.
- [x] **معيار السيناريوهات والاختبارات:** نجاح جميع الاختبارات عبر المشاريع الأربعة بالكامل (**`594/594 Passed`**, `0 Failed`, `0 Skipped`)، متضمنةً إصلاح `UserProfileId = userProfile.Id` في `TransportCompanyRegistrationService.cs` والاختبار الجديد لاختلاف `Id` عن `UserId`.
- [x] **معيار تغطية الكود:** تحقيق تغطية كود **`92.44%` (`3218/3481`)** شامل `Configurations/` و**`91.65%` (`2886/3149`)** باستبعاد `Configurations/` لمكونات `TransportCompany` الإنتاجية (`≥ 90%`).
- [x] **معيار Zero Regression:** نجاح 100% لجميع الاختبارات عبر الموديولات الأربعة (`Identity: 95/95`، `Administration: 55/55`، `UserManagement: 234/234`، `Api.IntegrationTests: 210/210`).
- [x] التأكد من عدم حذف أو إعادة إنشاء أي قاعدة بيانات بعد إعادة البناء المعتمدة، وسلامة القيود والبيانات الاختبارية.
- [x] تطابق وثيقة التصميم المعماري مع خطة التنفيذ مع الكود الفعلي لنطاق دورة تسجيل وتوثيق شركة النقل.
- [x] **إغلاق Phase 8 رسمياً لنطاق دورة تسجيل وتوثيق شركة النقل فقط** *(ملاحظة نطاق ملزمة: إغلاق Phase 8 لا يعني أن النظام أصبح جاهزاً للإنتاج أو أن ميزات التشغيل والأسطول والسائقين قد نُفذت)*.

---
*تم إعداد هذه الخطة المرحلية التفصيلية لتكون الدليل الهندسي الملزم للتنفيذ، وتنتظر الموافقة والاعتماد الصريح من صاحب المشروع قبل الشروع في تنفيذ المرحلة الأولى.*
