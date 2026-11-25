# Hamoola Platform — UserManagement Phase 3 Implementation Blueprint
## وثيقة خطة التنفيذ البرمجي والهندسي لمنظومة إدارة المسودات والتوثيق (Phase 3 Implementation Blueprint)

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرحلة:** المرحلة الثالثة — إدارة المسودات ودورة حياة التوثيق (Phase 3: Draft Management & Verification Lifecycle)  
**الحالة:** وثيقة تخطيط ومعمارية جاهزة للاعتماد (Planning Blueprint — Ready for Execution Approval)  
**المراجع الحاكمة:** `AD-003`, `AD-013`, `AD-014`, `AD-015`, `AD-017`, `AD-018`, `AD-019`, `AD-020`, `AD-025`, `AD-026`, `AD-027`, `AD-028`, `OD-SC10-01`, `OD-SC10-02`, السيناريوهات `SC-01` إلى `SC-10`

---

## 1. الملخص التنفيذي وأهداف الخطة (Executive Summary & Objectives)

تهدف هذه الوثيقة إلى وضع خارطة طريق برمجية وهندسية صارمة لتحويل السيناريوهات المعمارية العشرة (`SC-01` إلى `SC-10`) ومعايير قبولها الـ **152** إلى كود برمجي عالي الجودة في الباك إند، مع ضمان:
1. **الالتزام الكامل بتعريف الاكتمال (DoD):** بنسبة نجاح 100% لجميع اختبارات الـ Unit و الـ Integration الحالية (158/158 اختباراً دون أي تراجع).
2. **المعمارية المعيارية المعتمدة:** طبقات Clean Architecture و Domain-Driven Design (APIs, Application, Domain, Infrastructure) والتسجيل عبر نقطة واحدة `ModuleRegistration.cs`.
3. **تطبيق القرارات المعمارية المعتمدة:**
   - المسودة الواحدة المستمرة لكل مستخدم (`AD-028`).
   - التزامن التفاؤلي الصارم عبر `EditVersion` (`SC-02-D5`).
   - حارس المرجعية للملفات الفيزيائية وعدم حذف ملفات اللقطات التاريخية (`SC-10`).
   - إنشاء سجل مستند جديد عند الاستبدال (`OD-SC10-01`).
   - واجهة بث مستقلة لوثائق اللقطات لصالح الإدارة (`OD-SC10-02`).

---

## 2. مصفوفة اعتماديات السيناريوهات وترتيب التنفيذ (Scenario Dependency & Execution Sequence)

```mermaid
flowchart TD
    classDef approved fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    classDef core fill:#e3f2fd,stroke:#1565c0,stroke-width:2px;
    classDef advanced fill:#fff3e0,stroke:#e65100,stroke-width:2px;

    SC01["SC-01: تهيئة وبدء المسودة"]:::core
    SC02["SC-02: استرجاع المسودة وعرضها"]:::core
    SC03["SC-03: تعديل الهوية المشتركة"]:::approved
    SC04["SC-04: تعديل البيانات التخصصية"]:::approved
    SC05["SC-05: إدارة المستندات (رفع/استبدال/حذف)"]:::approved
    SC10["SC-10: حماية دورة حياة ملفات اللقطات"]:::approved
    SC06["SC-06: عدم النشاط والتجميد والاستئناف"]:::advanced
    SC07["SC-07: معالجة الرفض وإعادة التقديم"]:::advanced
    SC08["SC-08: فحص الجاهزية والتحقق المسبق"]:::core
    SC09["SC-09: تقديم التوثيق وتوليد الـ Snapshot"]:::core

    SC01 --> SC02
    SC02 --> SC03
    SC02 --> SC04
    SC02 --> SC05
    SC05 --> SC10
    SC03 & SC04 & SC05 --> SC08
    SC08 --> SC09
    SC09 --> SC07
    SC01 & SC03 & SC04 & SC05 --> SC06
```

### تسلسل حزم التنفيذ المرحلي:
- **المرحلة التمهيدية (Phase 3.0):** مواءمة نموذج الكيانات وتحديث سكيما قاعدة البيانات (Database Schema & Migrations).
- **الحزمة الأولى (WP-1):** محرك دورة حياة المسودة والتزامن التفاؤلي (`SC-01`, `SC-02`).
- **الحزمة الثانية (WP-2):** تحرير وحفظ بيانات المسودة والهوية والبيانات التخصصية (`SC-03`, `SC-04`).
- **الحزمة الثالثة (WP-3):** إدارة المستندات وحارس المرجعية الفيزيائي وبث اللقطات (`SC-05`, `SC-10`, `OD-SC10-01`, `OD-SC10-02`).
- **الحزمة الرابعة (WP-4):** محرك الخمول والتجميد والاستئناف ومعالجة الرفض (`SC-06`, `SC-07`).
- **الحزمة الخامسة (WP-5):** محرك فحص الجاهزية والتقديم وتوليد اللقطة المجمدة (`SC-08`, `SC-09`).
- **الحزمة السادسة (WP-6):** اختبارات التكامل الشاملة واختبارات التزامن وأمان التخزين.

---

## 3. تقسيم العمل إلى حزم تنفيذية صغيرة (Work Packages Breakdown)

### الحزمة 0: نموذج البيانات والسكيما (WP-0: Entities & Schema Migration)
- **الأهداف:**
  - مواءمة كيانات `UserProfileDraft`, `ProfileDocument`, `VerificationSnapshot`, `VerificationSnapshotDocument`.
  - تطبيق الفهرس الفريد الجزئي أو علاقة الربط لحسم فجوة `ProfileDocument` وفق القرار المعماري `AD-029` المعروض للاعتماد.
  - تطبيق ترحيل EF Core آمن ومعزول في سكيما `user_management`.
- **المخرجات:**
  - `UserManagementDbContextModelSnapshot` محدث.
  - ترحيل EF Core جديد: `2026xxxx_DraftManagementPhase3Schema`.

### الحزمة 1: تهيئة واسترجاع المسودة (WP-1: Draft Core & Hydration — SC-01, SC-02)
- **الأهداف:**
  - توفير نقطة النهاية `GET /api/user-management/profiles/me/draft`.
  - التهيئة التلقائية للمسودة الفارغة للمستخدم المسجل حديثاً (إذا لم تكن موجودة) وضمان مسودة واحدة مستمرة (`AD-028`).
  - تطبيق استرجاع `EditVersion` الحالي وتضمين مصفوفة `documents` بالبيانات الوصفية فقط (`SC-02-D4`).
  - معالجة حالات التجميد وتوجيه المستخدم بالاستئناف الصريح (`SC-02-D2`).
- **عقود DTOs:**
  - `UserProfileDraftDto`, `DraftDocumentDto`, `DraftMetadataDto`.

### الحزمة 2: تحرير بيانات الهوية والبيانات التخصصية (WP-2: Common & Specialized Editing — SC-03, SC-04)
- **الأهداف:**
  - نقطة النهاية `PUT /api/user-management/profiles/me/draft/identity`:
    - استقبال `expectedEditVersion` والتحقق من التزامن التفاؤلي (`409 Conflict`).
    - حفظ `common_identity_payload` ذرياً مع زيادة `EditVersion = EditVersion + 1` وتحديث `LastActivityAtUtc = Now`.
  - نقطة النهاية `PUT /api/user-management/profiles/me/draft/specialized`:
    - التحقق من ملاءمة الحقول لنوع الحساب (`AccountType` وفق `AD-027`).
    - حظر بيانات المركبات والأساطيل (`AD-005`, `AD-015`).
    - حفظ `specialized_payload` ذرياً وترقية الإصدار.

### الحزمة 3: إدارة المستندات وحارس المرجعية وبث اللقطات (WP-3: Document Management & Reference Guard — SC-05, SC-10)
- **الأهداف:**
  - `POST /api/user-management/profiles/me/draft/documents` (رفع مستند جديد).
  - `PUT /api/user-management/profiles/me/draft/documents/{id}` (استبدال مستند):
    - تطبيق `OD-SC10-01`: إنشاء سجل جديد `ProfileDocument`، ووسم السجل القديم كـ `Superseded`.
    - فحص المرجعية: إبقاء الملف القديم إن كان مرتبطاً بلقطة، أو حذفه إن لم يكن كذلك.
  - `DELETE /api/user-management/profiles/me/draft/documents/{id}` (حذف من المسودة):
    - فك الارتباط من المسودة وحذف السجل من المسودة النشطة.
    - تفعيل حارس المرجعية: عدم حذف الملف الفيزيائي إن كانت هناك لقطة تشير إليه (`AC-SC10-03`).
  - `GET /api/user-management/profiles/me/draft/documents/{id}/stream` (بث مسودة المستخدم للمالك).
  - `GET /api/user-management/snapshots/{snapshotId}/documents/{docId}/stream` (`OD-SC10-02` للإدارة والمراجعين).

### الحزمة 4: محرك الخمول والتجميد والاستئناف (WP-4: Inactivity Engine & Resumption — SC-06, SC-07)
- **الأهداف:**
  - نقطة النهاية `POST /api/user-management/profiles/me/draft/resume` (استئناف المسودة المجمدة وإعادتها لحالة `Draft`).
  - تطوير `DraftInactivityWorker` كـ `BackgroundService` يفحص المسودات التي تجاوزت 90 يوماً منذ `LastActivityAtUtc` (بشرط وجود نشاط سابق) وتجميدها ذرياً.
  - معالجة حالات الرفض: إتاحة المسودة لإعادة التقديم دون سقف عددي (`AD-026`).

### الحزمة 5: محرك الجاهزية والتقديم وتوليد اللقطة (WP-5: Pre-Flight, Submission & Snapshots — SC-08, SC-09)
- **الأهداف:**
  - `GET /api/user-management/profiles/me/draft/readiness`:
    - فحص جاهزية الهوية والمستندات والبيانات التخصصية وإرجاع قائمة بالنواقص دون أي تعديل على قاعدة البيانات (Read-Only).
  - `POST /api/user-management/profiles/me/draft/submit`:
    - التحقق الإلزامي من الجاهزية بنسبة 100%.
    - منع وجود أكثر من طلب مراجعة نشط للمستخدم (`AC-SC09-08`).
    - توليد `VerificationSnapshot` و `VerificationSnapshotDocument` كلقطة رقمية مجمدة ومحمية ببصمة SHA-256.
    - إنشاء `VerificationRequest` بحالة `Submitted`.
    - إطلاق حدث تكاملي عبر النمط المعتمد (`AD-014`).

---

## 4. نموذج الكيانات والتغييرات في قاعدة البيانات (Entities & Relational Design)

### 4.1. الكيانات والعلاقات الأساسية:
```
+-----------------------------------+
|         user_profiles             |
+-----------------------------------+
| id (PK)                           |
| user_id (Unique)                  |
| account_type                      |
| verification_status               |
+-----------------------------------+
                 | 1:1
                 v
+-----------------------------------+         1:N         +-------------------------------------+
|      user_profile_drafts          |-------------------->|          profile_documents          |
+-----------------------------------+                     +-------------------------------------+
| id (PK)                           |                     | id (PK)                             |
| user_profile_id (Unique FK)       |                     | user_profile_id (FK)                |
| draft_status                      |                     | document_type                       |
| common_identity_payload (jsonb)   |                     | storage_path                        |
| specialized_payload (jsonb)       |                     | sha256_hash                         |
| edit_version                      |                     | document_status                     |
| last_activity_at_utc              |                     | is_active (مقترح AD-029)            |
+-----------------------------------+                     +-------------------------------------+
                 | 1:N                                                       |
                 v                                                           |
+-----------------------------------+                     1:N                |
|     verification_snapshots        |----------------------------------------+
+-----------------------------------+                     (Logical Reference: document_id & path)
| id (PK)                           |                                        |
| user_profile_id (FK)              |                                        v
| snapshot_payload (jsonb)          |                     +-------------------------------------+
| snapshot_hash (sha256)            |                     |   verification_snapshot_documents   |
| created_at_utc                    |                     +-------------------------------------+
+-----------------------------------+                     | id (PK)                             |
                 | 1:N                                    | snapshot_id (FK)                    |
                 v                                        | document_id (Reference)             |
+-----------------------------------+                     | storage_path                        |
|     verification_requests         |                     | sha256_hash                         |
+-----------------------------------+                     +-------------------------------------+
| id (PK)                           |
| snapshot_id (FK)                  |
| status (Submitted/Approved/...)   |
+-----------------------------------+
```

---

## 5. معالجة فجوة `ProfileDocument` والقرار المعماري المقترح `AD-029`

### 5.1. تشخيص الفجوة:
- يرتبط جدول `profile_documents` حالياً بـ `user_profile_id` دون قيد فريد يمنع تكرار المستند من نفس النوع (`DocumentType`).
- عند استبدال مستند (`OD-SC10-01`)، يُنشأ سجل جديد ويُحتفظ بالسجل القديم.
- **الخطر:** إذا اكتفينا بـ `DocumentStatus = 'Superseded'` دون قيود علائقية مدعومة في محرك قاعدة البيانات، فإن أي خلل برمجي أو تزامن قد يُنشئ سجلين نشطين لنفس نوع الوثيقة للمستخدم نفسه، مما يربك استرجاع المسودة وفحص الجاهزية.

### 5.2. الحل المعماري المقترح: القرار `AD-029` (معروض لموافقة المستخدم):

> ### [مقترح] AD-029: فصل وتمييز مستندات المسودة النشطة عبر الفهرس الفريد المشروط (Filtered Unique Index)
> **النص المقترح:**
> 1. إضافة عمود `is_active` من نوع `boolean` بقيمة افتراضية `true` في جدول `profile_documents` (أو استخدام شرط `document_status NOT IN ('Superseded', 'Archived')`).
> 2. فرض قيد فريد جزئي (Partial Unique Index) على مستوى PostgreSQL:
>    ```sql
>    CREATE UNIQUE INDEX uix_profile_documents_active_per_type 
>    ON user_management.profile_documents (user_profile_id, document_type) 
>    WHERE document_status != 'Superseded';
>    ```
> 3. عند استبدال وثيقة:
>    - تُحدث حالة السجل القديم ذرياً إلى `document_status = 'Superseded'`.
>    - يُدرج السجل الجديد بحالة `document_status = 'Uploaded'`.
> 4. يضمن هذا القيد على مستوى محرك PostgreSQL بنسبة 100%:
>    - استحالة وجود أكثر من وثيقة نشطة واحدة لكل نوع حساب ومسودة.
>    - بقاء الوثائق المستبدلة كأرشيف تاريخي غير نشط يُشير إليه `verification_snapshot_documents`.
>    - سهولة استعلام المسودة النشطة وفحص الجاهزية حصراً عبر الشرط: `WHERE user_profile_id = @id AND document_status != 'Superseded'`.

---

## 6. واجهات الـ API والخدمات المطلوبة (APIs & Services Map)

| نقطة النهاية (Endpoint) | الفعل (Method) | الدور والصلاحية | الغرض المعماري | السيناريو |
| :--- | :---: | :--- | :--- | :---: |
| `/api/user-management/profiles/me/draft` | `GET` | User (Self) | استرجاع بيانات المسودة وحالتها والوثائق النشطة | `SC-02` |
| `/api/user-management/profiles/me/draft/identity` | `PUT` | User (Self) | حفظ بيانات الهوية المشتركة مع فحص التزامن | `SC-03` |
| `/api/user-management/profiles/me/draft/specialized` | `PUT` | User (Self) | حفظ البيانات التخصصية وفق نوع الحساب | `SC-04` |
| `/api/user-management/profiles/me/draft/documents` | `POST` | User (Self) | رفع مستند جديد للمسودة (`multipart/form-data`) | `SC-05` |
| `/api/user-management/profiles/me/draft/documents/{id}` | `PUT` | User (Self) | استبدال مستند بإنشاء سجل جديد وصون القديم | `SC-05`, `SC-10` |
| `/api/user-management/profiles/me/draft/documents/{id}` | `DELETE` | User (Self) | فك ارتباط المستند وحذفه مع حارس المرجعية | `SC-05`, `SC-10` |
| `/api/user-management/profiles/me/draft/documents/{id}/stream` | `GET` | User (Self) / Admin | معاينة وبث مستند المسودة النشطة | `SC-05` |
| `/api/user-management/snapshots/{snapshotId}/documents/{docId}/stream` | `GET` | Admin / Reviewer | بث وتنزيل الوثائق التاريخية للقطة التوثيق | `OD-SC10-02` |
| `/api/user-management/profiles/me/draft/resume` | `POST` | User (Self) | استئناف المسودة المجمدة وإعادتها لحالة التحرير | `SC-06` |
| `/api/user-management/profiles/me/draft/readiness` | `GET` | User (Self) | فحص جاهزية المسودة والنواقص دون تعديل | `SC-08` |
| `/api/user-management/profiles/me/draft/submit` | `POST` | User (Self) | تقديم التوثيق وتوليد الـ Snapshot والطلب | `SC-09` |

---

## 7. تكامل الموديولات الخارجية (Inter-Module Integration)

1. **التكامل مع خدمة التخزين (`BuildingBlocks.Storage`):**
   - استدعاء `IPhysicalStorageEngine` لحفظ الملفات المرحلية، والترقية للمسار الدائم، وحساب بصمة SHA-256، وحذف الملفات غير المستخدمة.
   - تطبيق نمط المعاملة التعويضية (Compensating Transaction) لحذف الملف الفيزيائي فوراً إذا فشلت معاملة قاعدة البيانات.
2. **التكامل مع موديول الإدارة (`Hamoola.Administration`):**
   - إرسال حدث تكاملي عبر النمط المعتمد (`AD-014`) عند نجاح تقديم التوثيق (`VerificationSubmittedIntegrationEvent`) لإنشاء تذكرة مراجعة لدى المشرفين.
3. **التكامل مع موديول التواصل (`Hamoola.Communication`):**
   - إطلاق أحداث تكامل عند تجميد المسودة بسبب عدم النشاط (`DraftFrozenIntegrationEvent`) أو عند تقديم الطلب لإشعار العميل عبر SMS/Push Notifications.

---

## 8. استراتيجية وخطة الاختبارات الشاملة (Testing Strategy)

### 8.1. معايير تغطية الاختبارات:
- **اختبارات الوحدة (Unit Tests):** تغطية قواعد الدومين، آلة الحالات (State Transitions)، فحص الجاهزية، ومحرك حساب الهاش.
- **اختبارات التكامل (Integration Tests):**
  - اختبار جميع نقاط النهاية الـ 11 عبر `HamoolaWebApplicationFactory` و PostgreSQL الحقيقي.
  - اختبار التزامن التفاؤلي: محاكاة طلبين متزامنين بنفس `expectedEditVersion` والتأكد من نجاح الأول بـ `200` وفشل الثاني بـ `409 Conflict`.
- **اختبارات حارس المرجعية للتخزين (Reference Guard & Storage Tests):**
  - استبدال وثيقة مرتبطة بلقطة والتأكد من بقاء الملف القديم على القرص وقابليته للبث عبر نقطة الإدارة.
  - استبدال وثيقة غير مرتبطة بلقطة والتأكد من الحذف الفيزيائي الفعلي للملف القديم.
  - تشغيل `DocumentCleanupWorker` والتأكد من عدم مساسه بأي ملفات في المجلدات الدائمة.
- **الحفاظ الصارم على سلامة الاختبارات الحالية (158/158 اختباراً ناجحاً بنسبة 100%).**

---

## 9. الأصول القابلة لإعادة الاستخدام من Phase 1 و Phase 2 (Reuse Assets)

1. **محرك التخزين والتحقق الثنائي (`BuildingBlocks.Storage`):**
   - تم بناؤه في Phase 2 بالكامل: `PhysicalStorageEngine`, `FileIntegrityValidator` (فحص Magic Bytes، الحجم، والهاش).
2. **بنية التحقق من الهوية والأدلة (`VerificationProof`):**
   - استخدام التوكنات المعتمدة وربطها بعملية المصادقة.
3. **معالجة الأخطاء المعيارية والتسميات:**
   - مرشحات الأخطاء المركزية واستجابات ProblemDetails ونمط تسمية الجداول `snake_case`.

---

## 10. سجل المخاطر والإجراءات الوقائية (Risk & Mitigation Matrix)

| الخطر المعماري | مستوى الأثر | الاحتمالية | استراتيجية الوقاية والمعالجة |
| :--- | :---: | :---: | :--- |
| **تعارض التزامن وفقدان التعديلات** | عالي | متوسط | الاعتماد الصارم على `expectedEditVersion` وذرية التحديث في قاعدة البيانات (`SC-02-D5`). |
| **حذف ملفات اللقطات التاريخية بالخطأ** | حرج | منخفض | تفعيل حارس المرجعية الصارم (`SC-10`) ومنع أي حذف فيزيائي طالما وجد سجل في `verification_snapshot_documents`. |
| **تضارب المستندات النشطة مع المستبدلة** | عالي | متوسط | اعتماد القرار المقترح `AD-029` بالفهرس الفريد الجزئي على مستوى PostgreSQL. |
| **تراكم الملفات اليتيمة عند الفشل** | متوسط | متوسط | استراتيجية الحذف التعويضي الفوري للملف المؤقت عند فشل الالتزام العلائقي (`AD-020`). |

---

## 11. الخطوة القادمة للموافقة (Approval Gate)
- تتطلب هذه الخطة موافقة المستخدم على اعتماد الخطة واعتماد القرار المعماري المقترح `AD-029` قبل الشروع في كتابة كود الحزمة الأولى (WP-0 و WP-1).

