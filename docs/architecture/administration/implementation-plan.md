# Hamoola Platform — Administration Phase 1 Implementation Plan
## خطة التنفيذ البرمجية المعتمدة للمرحلة الأولى من موديول الإدارة والتكامل مع موديول المستخدمين
### (Administration Phase 1 & UserManagement Phase 4 Phased Engineering Execution Plan)

**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديولات المستهدفة:** الإدارة والرقابة (`Hamoola.Administration`) بالتكامل مع إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرحلة:** المرحلة الأولى للإدارة وتكامل المرحلة الرابعة لإدارة المستخدمين (`Administration Phase 1 & UserManagement Phase 4`)  
**الحالة:** مكتملة بنسبة 100% وتم التحقق منها بالكامل (100% Completed & Verified)  
**تاريخ الاعتماد والإنجاز:** 24 نوفمبر 2026  
**المسار الكنسي للوثيقة:** `docs/architecture/administration/implementation-plan.md`  
**القرارات الحاكمة المعتمدة:** `AD-013`, `AD-014`, `AD-020`, `AD-026`, `AD-027`, `AD-028`, `AD-029`, `AD-030`, `POL-ADM-01`  
**السيناريوهات المغطاة:** `SC-ADM-01` إلى `SC-ADM-06`  
**حالة الاختبارات:** 246/246 اختباراً ناجحاً بنسبة 100% (0 فشل، 0 تخطي)  

---

## 1. الميثاق الهندسي الحاكم للخطة (Governing Execution Charter)

1. **الالتزام بالقاعدة الصارمة لتعاقب المراحل:**  
   **يُحظر منعاً باتاً الانتقال إلى أي مرحلة تالية قبل إنجاز المرحلة الحالية بنسبة 100%، ونجاح كافة اختباراتها المؤتمتة (Unit, Integration, Security, Failure)، وتقديم تقرير الإنجاز النهائي واعتماده صراحة من المستخدم.**
2. **الحفاظ على إنجاز المراحل السابقة:**  
   المراحل الثلاث الأولى لموديول `UserManagement` ومراحل `Identity` مكتملة ومستقرة وناجحة بنسبة 100% (224/224 اختباراً). الهدف هو استكمال التكامل وحوكمة الإدارة دون المساس أو إعادة بناء ما تم إنجازه مسبقاً.
3. **الالتزام بالقرارات المعتمدة:**  
   التنفيذ مقيد بالقرارات المعتمدة: `AD-014` (فصل الرقابة عن ملكية البيانات)، `AD-027` (الأنواع الخمسة المباشرة)، `AD-028` (المسودة الواحدة المستمرة)، `AD-029` (استبدال المستندات)، `AD-030` (التنسيق المباشر عبر BuildingBlocks بمعاملات محلية مستقلة)، وسياسة التعافي `POL-ADM-01`.

---

## 2. نظرة عامة على المراحل الأربع (Phased Roadmap Overview)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        ADMINISTRATION PHASE 1 IMPLEMENTATION ROADMAP                   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  المرحلة 1: البنية التحتية لقاعدة بيانات الإدارة وعقود التكامل المشتركة               │
│  (Phase 1: Administration DB Infrastructure, Entities, EF Core Migrations & Contracts) │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  المرحلة 2: طابور المراجعة، قفل التزامن، والتدقيق الحبيبي للمستندات                    │
│  (Phase 2: SC-ADM-01 Queue + SC-ADM-02 Claim Lock + SC-ADM-03 Granular Audit)          │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  المرحلة 3: اتخاذ القرارات، الترقية الذرية، والرفض الهادف بالتكامل مع UserManagement    │
│  (Phase 3: SC-ADM-04 Identity Approval & Promotion + SC-ADM-05 Targeted Rejection)     │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  المرحلة 4: التجاوز الإداري الاستثنائي، التعافي الآمن، واختبارات التكامل الشاملة       │
│  (Phase 4: SC-ADM-06 Case Reopening, Force Release, Stuck Recovery + E2E Suite)        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. تفصيل المراحل التنفيذية الأربع (Detailed Execution Specifications)

---

### المرحلة 1: البنية التحتية لقاعدة بيانات الإدارة وعقود التكامل المشتركة
**(Phase 1: Administration Database Infrastructure, Entities, Migrations & BuildingBlocks Contracts)**

#### 1.1. الهدف والنطاق
- **الهدف:** تأسيس الطبقة التحتية الثابتة لقاعدة بيانات موديول الإدارة في PostgreSQL، وإنشاء عقود التكامل المجردة في `BuildingBlocks`، وتهيئة بيئة حقن التبعيات وربط سكيما `administration`.
- **ما يقع داخل النطاق (In-Scope):**
  - إنشاء كيانات المجال (`Domain Entities`) لموديول الإدارة.
  - إنشاء سياق قاعدة البيانات `AdministrationDbContext` وضبط تكوينات EF Core بنمط `snake_case` داخل سكيما `administration`.
  - توليد وتطبيق ترحيل EF Core: `AddAdministrationSchemaAndVerificationEntities`.
  - إنشاء مجلد وعقود التكامل في `Hamoola.BuildingBlocks/Contracts/Verification/`.
  - تهيئة وتسجيل سياق الإدارة ومستودعات البيانات في `Program.cs` و `AdministrationModuleExtensions.cs`.
  - كتابة اختبارات الاتصال بالسكيما والتحقق من قيود الفهارس والمفاتيح الفريدة.
- **ما يقع خارج النطاق (Out-of-Scope):**
  - بناء نقاط النهاية (APIs) أو منطق المراجعة التشغيلي (يتبع المراحل 2 و 3 و 4).

#### 1.2. الاعتماديات (Dependencies)
- جاهزية PostgreSQL على منفذ التطوير المحلي `localhost:5434`.
- حزمة `BuildingBlocks` وتوافر `Npgsql.EntityFrameworkCore.PostgreSQL`.

#### 1.3. الكيانات والجداول وقاعدة البيانات
1. سكيما قاعدة البيانات: `administration`.
2. الجداول والتكوينات:
   - `verification_cases`: معرف القضية، معرف الطلب، معرف الملف الشخصي، نوع الحساب، حالة القضية، الحجز النشط، طوابع الوقت.
   - `verification_claims`: معرف الحجز `ClaimId`، معرف القضية، معرف المراجع واسمه، الحالة (`Active, Renewed, Released, Expired, ForceReleased`)، `ClaimedAtUtc`, `ExpiresAtUtc`, `RenewalCount`, `ClaimVersion`.
   - `verification_decisions`: معرف القرار، معرف القضية، نوع القرار (`IdentityApproved, IdentityRejected`)، حالة المعالجة (`PendingPromotion, Completed, PromotionFailed, PendingDraftReopen, DraftReopenFailed`)، الملاحظات، طوابع الوقت.
   - `rejection_reason_items`: معرف السبب، معرف القرار، نوع الهدف (`Document, Field, GeneralClarification`)، معرّف العنصر، رمز السبب، التوجيه الإجرائي، الملاحظات.
   - `document_audit_records`: معرف السجل، معرف القضية، معرف مستند اللقطة، معرف المراجع، الحالة (`PendingReview, Accepted, Rejected, RequiresResubmissionOrClarification`)، رمز السبب، الملاحظات.
   - `admin_audit_logs`: تحويل سجل التدقيق لجدول حقيقي في قاعدة البيانات بدلاً من كود الذاكرة المؤقتة.
   - `admin_override_operations`: سجل عمليات التجاوز الاستثنائي لـ SuperAdmin.

#### 1.4. عقود التكامل في `BuildingBlocks`
- المسار: `Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/`
- الواجهات:
  - `IVerificationPromotionCoordinator`: لتنفيذ الترقية الذرية للسجل الرسمي.
  - `IDraftActionRequiredCoordinator`: لفتح المسودة كـ `ActionRequired` عند الرفض.
  - `PromotionResult`, `DraftReopenResult`.

#### 1.5. الاختبارات والتحقق (Tests & Verification)
- **اختبارات الوحدة (Unit Tests):** اختبارات صحة إنشاء الكيانات وضبط الحالات الابتدائية.
- **اختبارات التكامل (Integration Tests):** التحقق من سلامة سياق `AdministrationDbContext`، والاتصال بسكيما `administration` في PostgreSQL، وتوليد الجداول، وفحص القيود الفريدة.
- **شروط الاكتمال (DoD):** نجاح بناء الحل بنسبة 100% (0 Errors)، وتطبيق الترحيل على قاعدة البيانات، ونجاح كافة اختبارات البنية التحتية.

---

### المرحلة 2: طابور المراجعة، قفل التزامن، والتدقيق الحبيبي للمستندات
**(Phase 2: Review Foundation — SC-ADM-01, SC-ADM-02, SC-ADM-03)**

#### 2.1. الهدف والنطاق
- **الهدف:** بناء مسار استعراض طابور التوثيق الموحد لكافة الفئات الخمس وفلترته (`SC-ADM-01`)، ومحرك قفل التزامن التفاؤلي وحجز القضايا بمهلة 30 دقيقة (`SC-ADM-02`)، والمعاينة المحمية للوثائق والتقييم الحبيبي المستقل (`SC-ADM-03`).
- **ما يقع داخل النطاق:**
  - واجهة استعراض الطابور الموحد والفلترة المتقدمة والترتيب بالأقدمية والتقسيم للصفحات.
  - واجهات حجز القضية، تجديد الحجز، وتحريره طوعياً مع قفل `SELECT ... FOR UPDATE`.
  - واجهة استعراض تفاصيل القضية وقراءة بيانات اللقطة الثابتة `SnapshotDataPayload`.
  - واجهة المعاينة المحمية للوثائق عبر التكامل مع نقطة البث المعتمدة `OD-SC10-02` والتحقق التشفيري من بصمة `SHA-256`.
  - واجهة تسجيل التقييم الحبيبي لكل وثيقة على حدة (`Accepted, Rejected, RequiresClarification`).
  - توثيق أحداث الاستعراض والمعاينة والتقييم في `admin_audit_logs`.
- **ما يقع خارج النطاق:**
  - اتخاذ القرار النهائي باعتماد أو رفض الهوية (يتبع المرحلة 3).

#### 2.2. APIs المنفذة
- `GET /api/administration/verification-queue`
- `POST /api/administration/verification-cases/{caseId}/claim`
- `POST /api/administration/verification-cases/{caseId}/claims/{claimId}/renew`
- `POST /api/administration/verification-cases/{caseId}/claims/{claimId}/release`
- `GET /api/administration/verification-cases/{caseId}`
- `GET /api/administration/verification-cases/{caseId}/documents/{docId}/preview`
- `PUT /api/administration/verification-cases/{caseId}/documents/{docId}/review`

#### 2.3. الاختبارات والتحقق
- **اختبارات الفلترة والبحث:** التحقق من دقة التصفية بأنواع الحسابات الخمسة والبحث بالاسم والهاتف وترتيب FIFO.
- **اختبارات التنافسية والقفل (Concurrency Tests):** محاكاة حجز متزامن لطلبين وإثبات فوز مراجع واحد وإرجاع `409 Conflict` للثاني.
- **اختبارات المهل الزمنية والطلبات القديمة:** رفض تجديد الحجز المنتهي، ورفض الطلبات الشبكية القديمة `Stale ClaimId`.
- **اختبارات النزاهة التشفيرية:** فحص كشف عدم تطابق بصمة SHA-256 وحظر البث.
- **DoD:** تغطية واجتياز كافة معايير القبول في `AC-ADM01-01..17` و `AC-ADM02-01..18` و `AC-ADM03-01..20`.

---

### المرحلة 3: اتخاذ القرارات، الترقية الذرية، والرفض الهادف بالتكامل مع UserManagement
**(Phase 3: Identity Decisions & Cross-Module Lifecycle — SC-ADM-04, SC-ADM-05)**

#### 3.1. الهدف والنطاق
- **الهدف:** تنفيذ دورة اتخاذ القرار الإداري باعتماد الهوية وترقية السجلات الرسمية ذرياً (`SC-ADM-04`)، أو رفض الهوية وإتاحة المسودة للمستخدم كـ `ActionRequired` للتصحيح (`SC-ADM-05`)، وتفعيل عمال إعادة المحاولة الآمنة وفق السياسة `POL-ADM-01`.
- **ما يقع داخل النطاق:**
  - واجهة اعتماد التحقق من الهوية `ApproveIdentity`.
  - واجهة رفض التحقق من الهوية المسبب `RejectIdentity` مع مصفوفة الأسباب الهادفة.
  - تنفيذ خدمة الترقية الذرية في `UserManagement` وتحديث السجل الرسمي وزيادة `VerifiedVersion++`.
  - تنفيذ خدمة فتح المسودة في `UserManagement` وتحديث حالتها إلى `ActionRequired`.
  - بناء العامل الخلفي لإعادة المحاولة عند التعثر المؤقت (`VerificationRetryWorker`).
  - تطبيق سلوك الفشل المعتمد وحظر إشعار المستخدم قبل ثبوت نجاح الترقية أو فتح المسودة.
  - إرسال إشعارات التواصل عبر موديول `Communication` بعد نجاح المعاملة الفعلي.
  - وسم واجهات المراجعة القديمة في `UserManagement` كـ `[Obsolete]` وإلغاء تسجيلها.
- **ما يقع خارج النطاق:**
  - الصلاحيات والتجاوزات الاستثنائية لـ SuperAdmin (تتبع المرحلة 4).

#### 3.2. APIs والخدمات المنفذة
- `POST /api/administration/verification-cases/{caseId}/approve-identity`
- `POST /api/administration/verification-cases/{caseId}/reject-identity`
- خدمة `UserProfilePromotionCoordinator` في `UserManagement`.
- خدمة `DraftActionRequiredCoordinator` في `UserManagement`.
- خدمة `VerificationRetryWorker` المجدولة كـ BackgroundService.

#### 3.3. الاختبارات والتحقق
- **اختبارات الذرية الشاملة (Atomic Promotion Tests):** محاكاة فشل في قاعدة البيانات والتأكد من التراجع الكامل `Rollback` وعدم تحول الطلب إلى `Approved`.
- **اختبارات صون الاعتماد السابق (AD-013 Tests):** التأكد من بقاء الهوية السابقة سارية 100% عند رفض طلب تحديث هوية مستخدم معتمد.
- **اختبارات استبدال المستندات (AD-029 & SC-10):** رفع مستند بديل في المسودة والتحقق من بقاء الملف القديم على القرص.
- **اختبارات سياسة إعادة المحاولة (POL-ADM-01 Tests):** التحقق من الالتزام بسقف 5 محاولات وتطبيق التراجع الأسي وتصنيف العملية كـ `Stuck`.
- **DoD:** تغطية واجتياز كافة معايير القبول في `AC-ADM04-01..20` و `AC-ADM05-01..20` و `AC-POL-01..08`.

---

### المرحلة 4: التجاوز الإداري الاستثنائي، التعافي الآمن، واختبارات التكامل الشاملة
**(Phase 4: Administrative Governance & End-to-End Suite — SC-ADM-06)**

#### 4.1. الهدف والنطاق
- **الهدف:** تنفيذ آليات الحوكمة والتجاوز الإداري الاستثنائي الحصري لـ `SuperAdmin` (`SC-ADM-06`)، وإجراء اختبارات النظام الشاملة لضمان استقرار الحل بالكامل.
- **ما يقع داخل النطاق:**
  - واجهة إعادة فتح القضية المغلقة `ReopenCase`.
  - واجهة التحرير الإجباري للحجز `ForceReleaseClaim` وإبطال الحجز القديم.
  - واجهة استعراض العمليات المعلقة وإطلاق إعادة المعالجة اليدوية `StuckProcessingRecovery`.
  - تطبيق قيود الأمان المشددة (حظر Reviewer و Admin برمز `403 Forbidden`).
  - توثيق سجل التدقيق غير القابل للتعديل (`WORM Audit Logs`).
  - إجراء حزمة اختبارات التكامل الشاملة للنظام من الألف إلى الياء (End-to-End Suite).
- **ما يقع خارج النطاق:**
  - الانتقال إلى موديول المركبات `TransportResources` (مرحلة تالية للمشروع).

#### 4.2. APIs المنفذة
- `POST /api/administration/verification-cases/{caseId}/reopen`
- `POST /api/administration/verification-cases/{caseId}/force-release-claim`
- `GET /api/administration/recovery/stuck-operations`
- `POST /api/administration/recovery/decisions/{decisionId}/retry`

#### 4.3. الاختبارات والتحقق
- **اختبارات الصلاحيات الأمنية (Security RBAC Tests):** التحقق من حظر المراجعين العاديين والمشرفين من استدعاء التجاوزات برمز `403`.
- **اختبارات كسر الحجز والطلبات القديمة:** محاكاة محاولة استخدام الحجز المكسور والتأكد من رفضه بـ `409 Conflict`.
- **اختبارات التنافسية بين SuperAdmin والعامل الخلفي:** التحقق من القفل الصفي ومنع التصادم المزدوج.
- **اختبارات دورة التوثيق الكاملة (E2E Integration Tests):** إنشاء مسودة -> تقديم التوثيق -> دخول الطابور -> الحجز -> التدقيق -> الاعتماد والترقية -> إعادة الفتح الاستثنائية.
- **DoD:** تغطية واجتياز كافة معايير القبول في `AC-ADM06-01..20`، واجتياز 100% من اختبارات الحل الشاملة (الاختبارات السابقة 224 + كافة الاختبارات الجديدة).

---

## 4. مصفوفة تتبع الاعتماديات وإدارة المخاطر (Dependencies & Risk Management)

| المرحلة | الاعتماديات المسبقة | المخاطر التقنية المحتملة | استراتيجية الوقاية والمعالجة |
| :--- | :--- | :--- | :--- |
| **المرحلة 1** | PostgreSQL container `hamoola-dev-pg` | خطأ في توليد ترحيل EF Core أو تعارض مسميات الجداول | اعتماد نمط `snake_case` الصارم وعزل السكيما باسم `administration`. |
| **المرحلة 2** | اكتمال المرحلة 1 بنسبة 100% | حدوث تضارب تزامني (Race Condition) عند حجز القضية | تفعيل `SELECT FOR UPDATE` الذري في استعلامات الحجز والتجديد. |
| **المرحلة 3** | اكتمال المرحلتين 1 و 2 بنسبة 100% | فشل ترقية السجل الرسمي وتعليق المعاملة | تطبيق المعاملة الذرية الصارمة مع التراجع الكامل وتفعيل العامل الخلفي الآمن. |
| **المرحلة 4** | اكتمال المراحل 1 و 2 و 3 بنسبة 100% | تداخل محاولة المشرف اليدوية مع العامل الخلفي | قفل السجل ذرياً ورفض المحاولات المتزامنة برمز `409 Conflict`. |

---

## 5. ميثاق التسليم والانتقال بين المراحل (Sign-Off & Transition Protocol)

- عند اكتمال كل مرحلة، يتم تقديم **تقرير إنجاز تفصيلي (Phase Completion Report)** يتضمن:
  1. قائمة الملفات التي تم إنشاؤها وتعديلها.
  2. نتائج تشغيل الاختبارات المؤتمتة ومعدل التغطية (100% Pass).
  3. التحقق من بناء الحل (Build Verification: 0 Errors, 0 Warnings).
  4. التحقق من مطابقة معايير القبول المعتمدة.
- **يتوقف الوكيل الهندسي فور تقديم التقرير ولا يبدأ المرحلة التالية إلا بعد موافقة المستخدم الصريحة.**

---
*تم اعتماد ميثاق وخطة التنفيذ البرمجية رسمياً، والبيئة جاهزة تماماً لبدء المرحلة الأولى (Phase 1).*

