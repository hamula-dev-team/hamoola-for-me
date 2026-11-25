# Hamoola Platform — Scenario SC-ADM-03: Granular Snapshot & Document Audit
## وثيقة السيناريو المعماري: الفحص التفصيلي للقطة التوثيق والتدقيق الحبيبي للمستندات
### (Granular Verification Snapshot Inspection, Protected Document Streaming, Cryptographic Integrity & Item-Level Audit)

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** الإدارة والرقابة (`Hamoola.Administration`) بالتكامل مع إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرحلة:** المرحلة الأولى للإدارة — حوكمة المراجعة والتدقيق الإداري (Administration Phase 1: Review Governance)  
**معرف السيناريو:** `SC-ADM-03`  
**الحالة:** معتمد وموثق معمارياً (Approved & Architecture Documented)  
**المسار الكنسي للوثيقة:** `docs/architecture/administration/scenarios/phase-01/SC-ADM-03-granular-snapshot-document-audit.md`  
**المراجع الحاكمة:** `AD-013`, `AD-014`, `AD-017`, `AD-018`, `AD-020`, `AD-026`, `AD-027`, `AD-028`, `AD-029`, `SC-07`, `SC-08`, `SC-09`, `SC-10`, `OD-SC10-01`, `OD-SC10-02`, `SC-ADM-01`, `SC-ADM-02`

---

## 1. الهدف والنطاق (Goal & Scope)

### 1.1. الهدف المعماري (Architectural Objective)
تحديد وتوثيق القواعد المعمارية والإجرائية لتمكين المراجع الإداري المصادق عليه (`VerificationReviewer`) من **استعراض محتويات لقطة التوثيق المجمدة (`VerificationSnapshot`)** بدقة متناهية كما كانت لحظة التقديم في `SC-09`، و**إجراء فحص حبيبي دقيق ومستقل لكل مستند ثبوتي مرفوع (`Item-Level Document Audit`)**، ومعاينة الملفات الفيزيائية (صور، ملفات PDF) عبر مسارات بث آمنة ومحمية (`OD-SC10-02`) تضمن سلامة البصمة التشفيرية (`SHA-256`) وتمنع كشف المسارات الفيزيائية للتخزين؛ كل ذلك مشروط بحيازة المراجع لقفل حجز تزامني فعال وسارٍ تم الحصول عليه بموجب `SC-ADM-02`.

### 1.2. حدود النطاق (Scope Boundaries)
- **ما يقع داخل النطاق (In-Scope):**
  - اشتراط امتلاك حجز فعال (`Active Claim`) للقضية للتمكن من قراءة تفاصيلها أو استعراض مستنداتها.
  - استعراض بيانات لقطة التوثيق المجمدة (`SnapshotDataPayload`) الثابتة وقت التقديم، دون قراءة أو كشف بيانات المسودة القابلة للتعديل أو الملف الشخصي الرسمي المستمر.
  - استعراض البيانات الوصفية للمستندات المرتبطة باللقطة (نوع المستند، الاسم الأصلي، حجم الملف، امتداده، وتاريخ رفعه).
  - توفير معاينة محمية للصور والملفات (`Protected Streaming Preview`) عبر واجهة متخصصة دون كشف مسارات وسيط التخزين الفيزيائي.
  - التحقق من الارتباط الصارم للوثيقة باللقطة والقضية، والتحقق التشفيري من تطابق بصمة `SHA-256` وسلامة الملف الفيزيائي قبل عرضه.
  - التقييم الحبيبي المستقل لكل وثيقة على حدة (`Accepted`, `Rejected`, `RequiresResubmissionOrClarification`) مع تسجيل الأسباب والملاحظات الإلزامية.
  - استقلالية سجلات التدقيق التابعة للإدارة وعدم تعديل اللقطة أو المستند الأصلي أو الملف الفيزيائي في `UserManagement`.
  - التحقق الإلزامي من سريان القفل وصلاحية `ClaimId` و `ClaimVersion` عند كل استدعاء لقراءة أو تقييم وثيقة.
  - تسجيل أحداث المعاينة والتقييم في سجل التدقيق الإداري (`AdminAuditLogs`) مع احترام الخصوصية وعدم تدوين محتويات الوثائق الحساسة.
- **ما يقع خارج النطاق (Out-of-Scope):**
  - ❌ اتخاذ القرار النهائي باعتماد الحساب أو تفعيل الترقية الذرية للسجلات الرسمية (يختص به حصراً `SC-ADM-04`).
  - ❌ اتخاذ القرار النهائي برفض الطلب الكلي أو إرجاع المسودة للمستخدم كـ `ActionRequired` (يختص به حصراً `SC-ADM-05`).
  - ❌ التجاوز الإداري الإجباري لكسر حجز مراجع آخر (يختص به حصراً `SC-ADM-06`).
  - ❌ تعديل أي بيانات في موديول `UserManagement` (المسودة، الملف الرسمي، أو جداول اللقطات).
  - ❌ حسم النمط النهائي للتكامل بين الموديولين (القرار `AD-030` ما يزال قيد الدراسة الهندسية).

---

## 2. ملكية البيانات ومسؤوليات الموديولات (Data Ownership & Module Boundaries)

تنفيذاً للقرار المعماري المعتمد **`AD-014`**، يتم الفصل الصارم بين الرقابة وملكية البيانات:

```
┌─────────────────────────────────────────────────────────┐
│               USER MANAGEMENT MODULE                    │
│  (Data Owner - المالك الحصري للبيانات والوثائق)          │
│                                                         │
│  - UserProfile / AccountType (الكيان الرسمي المعتمد)    │
│  - UserProfileDraft (المسودة المستمرة للتحرير)           │
│  - ProfileDocument (سجلات المستندات الحالية للمسودة)    │
│  - VerificationRequest (طلب التوثيق المقدم)              │
│  - VerificationSnapshot (اللقطة المجمدة الثابتة)        │
│  - VerificationSnapshotDocument (وثائق اللقطة التاريخية)│
│  - Physical File Storage (الملفات الثنائية المشفرة)     │
└────────────────────────────┬────────────────────────────┘
                             │ قراءة وبث محمي فقط (Read-Only)
                             │ عبر OD-SC10-02 وعقود BuildingBlocks
                             ▼
┌─────────────────────────────────────────────────────────┐
│                ADMINISTRATION MODULE                    │
│  (Governance & Audit Owner - حوكمة المراجعة والتدقيق)   │
│                                                         │
│  - VerificationCase (قضية التوثيق المفتوحة في الإدارة)   │
│  - VerificationClaim (حجز القضية وقفل التزامن المؤقت)   │
│  - DocumentAuditRecord (سجل تقييم كل وثيقة مستقلاً)     │
│  - AdminAuditLog (سجل التدقيق الإداري الرقابي)          │
└─────────────────────────────────────────────────────────┘
```

1. **مسؤولية `UserManagement`:**
   - الحفظ الحصري لطلبات التوثيق (`VerificationRequest`) واللقطات الثابتة (`VerificationSnapshot`).
   - إدارة وصيانة وحماية الملفات الفيزيائية على القرص وحارس المرجعية التاريخية (`SC-10`).
   - توفير نقطة نهاية متخصصة ومحمية لبث الوثائق التاريخية للمشرفين المخولين وفق `OD-SC10-02`.
2. **مسؤولية `Administration`:**
   - حيازة قضايا التدقيق الإدارية (`VerificationCases`) والحجوزات الحصرية (`VerificationClaims`).
   - إنشاء وحفظ سجلات تقييم المستندات الحبيبية (`DocumentAuditRecords`) بصورة مستقلة تماماً.
   - توثيق وتتبع مسار المراجعة والوقت المستغرق وملاحظات التدقيق في `AdminAuditLogs`.
3. **حظر نقل الملكية:** لا يتم نسخ اللقطات أو حمولات البيانات أو الملفات الفيزيائية إلى سكيما أو مجلدات `Administration`.

---

## 3. الأطراف المشاركة والشروط المسبقة واللاحقة (Actors, Preconditions & Postconditions)

### 3.1. الأطراف المشاركة (Actors)
- **المراجع الإداري (`VerificationReviewer` / `Admin`):** المشرف المعتمد الذي حجز القضية بنجاح في `SC-ADM-02` ويقوم الآن بفحص وثائقها وتقييمها.
- **واجهة المشرفين (`AdminWeb`):** لوحة التحكم الإدارية التي تعرض تفاصيل القضية وتوفر عارض المستندات التفاعلي ونماذج التقييم.
- **محرك تدقيق الإدارة (`Administration Audit Engine`):** الخدمة المسؤولة عن التحقق من صلاحية الحجز وتسجيل تقييمات الوثائق.
- **خدمة بث الوثائق في إدارة المستخدمين (`UserManagement Document Streaming`):** الخدمة الموفرة وفق `OD-SC10-02` لقراءة الملف الفيزيائي وبثه بعد التحقق من انتماء الوثيقة للقطة وبصمتها.

### 3.2. الشروط المسبقة (Preconditions)
1. وجود قضية توثيق مسجلة في الإدارة بحالة مقبولة للفحص (`CaseStatus == Claimed`).
2. امتلاك المراجع المستدعي لحجز فعال وسارٍ وغير منتهٍ (`Active Claim` مع `UtcNow < ExpiresAtUtc`).
3. مطابقة هوية المراجع المستدعي لـ `ReviewerId` المسجل في الحجز.
4. مطابقة المعرّف الممرر في الترويسة `X-Claim-Id` لمعرف الحجز النشط `ActiveClaimId`.
5. وجود اللقطة `VerificationSnapshot` ومستنداتها في `UserManagement`.

### 3.3. الشروط اللاحقة (Postconditions)
1. استعراض المراجع للبيانات الثابتة كما كانت لحظة التقديم دون تعديل على أي ملف شخصي.
2. تسجيل تقييم المراجع لكل مستند في سجلات مراجعة مستقلة (`DocumentAuditRecords`) في موديول الإدارة.
3. بقاء اللقطة والمستندات والملفات الفيزيائية ثابتة ومحمية من أي تغيير (`Immutable`).
4. عدم اتخاذ أي قرار نهائي بالقبول الشامل أو الرفض الشامل للحساب داخل هذا السيناريو.
5. تسجيل أحداث الوصول والمعاينة والتقييم في سجل التدقيق الإداري.

---

## 4. رحلة العمل ومخطط التسلسل (Workflow & Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المراجع الإداري (Reviewer)
    participant AdminUI as لوحة الإدارة (AdminWeb)
    participant AdminAPI as Administration Audit API
    participant AdminDB as قاعدة الإدارة (administration schema)
    participant UM_API as UserManagement Streaming API (OD-SC10-02)
    participant UM_DB as قاعدة بيانات UserManagement
    participant Storage as وسيط التخزين الفيزيائي (Disk Storage)

    Note over Reviewer,AdminAPI: 1. طلب فتح وتفاصيل القضية واللقطة (Get Case Details)
    Reviewer->>AdminUI: النقر على القضية المحجوزة
    AdminUI->>AdminAPI: GET /api/administration/verification-cases/{caseId}<br/>Headers: X-Claim-Id: {claimId}
    AdminAPI->>AdminDB: التحقق من الحجز الفعال (ClaimId == ActiveClaimId && UtcNow < ExpiresAtUtc)
    alt الحجز منتهٍ أو غير مطابق للمراجع
        AdminAPI-->>AdminUI: 409 Conflict / 410 Gone ("الحجز منتهٍ أو غير صالح")
        AdminUI-->>Reviewer: تنبيه بانتهاء الحجز وإلزام إعادة الحجز
    else الحجز سارٍ ومملوك للمراجع
        AdminAPI->>UM_DB: قراءة بيانات اللقطة الثابتة SnapshotDataPayload وقائمة المستندات
        AdminAPI->>AdminDB: قراءة التقييمات المسجلة سابقاً للمستندات (إن وجدت)
        AdminAPI-->>AdminUI: 200 OK (CaseDetailDto: بيانات اللقطة + قائمة المستندات والتقييمات)
        AdminUI-->>Reviewer: عرض شاشة التدقيق الشاملة
    end

    Note over Reviewer,Storage: 2. معاينة مستند ثبوتي محمي (Protected Preview Stream)
    Reviewer->>AdminUI: النقر على "معاينة الوثيقة" (هوية / رخصة / سجل)
    AdminUI->>AdminAPI: GET /api/administration/verification-cases/{caseId}/documents/{docId}/preview<br/>Headers: X-Claim-Id: {claimId}
    AdminAPI->>AdminDB: التحقق من سريان الحجز وملكية القضية
    AdminAPI->>UM_API: استدعاء واجهة البث المعتمدة (OD-SC10-02)<br/>GET /snapshots/{snapshotId}/documents/{docId}/stream
    UM_API->>UM_DB: التحقق من انتماء المستند للقطة (SnapshotId == doc.SnapshotId)
    UM_API->>Storage: فحص وجود الملف الفيزيائي وتدفق القراءة
    UM_API->>UM_API: التحقق التشفيري من بصمة SHA-256 للملف الفيزيائي
    alt البصمة متطابقة والملف سليم
        UM_API-->>AdminAPI: 200 OK (FileStream, Content-Type: image/jpeg)
        AdminAPI-->>AdminUI: 200 OK (Stream إلى عارض المستندات الآمن)
        AdminUI-->>Reviewer: عرض صورة/ملف الوثيقة بدقة عالية
    else الملف تالف أو البصمة غير متطابقة
        UM_API-->>AdminAPI: 500 / 422 ("فشل التحقق من النزاهة التشفيرية للملف")
        AdminAPI-->>AdminUI: 502 Bad Gateway / 422 Unprocessable Entity
        AdminUI-->>Reviewer: إشعار بفساد الملف أو تلفه
    end

    Note over Reviewer,AdminDB: 3. التقييم الحبيبي للمستند (Granular Document Review)
    Reviewer->>AdminUI: تحديد نتيجة التقييم (مقبول / مرفوض / يتطلب إعادة رفع) + ملاحظات
    AdminUI->>AdminAPI: PUT /api/administration/verification-cases/{caseId}/documents/{docId}/review<br/>Headers: X-Claim-Id: {claimId}<br/>Body: { status: "Rejected", reasonCode: "BLURRY_IMAGE", notes: "الصورة غير واضحة" }
    AdminAPI->>AdminDB: التحقق الصارم من الحجز الفعال وصلاحية الوقت
    AdminAPI->>AdminDB: حفظ/تحديث سجل تقييم المستند DocumentAuditRecord
    AdminAPI->>AdminDB: تسجيل الحدث في AdminAuditLog (DocumentEvaluated)
    AdminAPI-->>AdminUI: 200 OK (DocumentAuditResultDto)
    AdminUI-->>Reviewer: تحديث حالة المستند في الشاشة إلى "مرفوض" مع إبراز السبب
```

---

## 5. قواعد العمل المعمارية والتشغيلية (Business Rules)

| معرف القاعدة | عنوان قاعدة العمل | التفصيل والاشتراطات التشغيلية |
| :--- | :--- | :--- |
| **`BR-01`** | **اشتراط الحجز الفعال للمعاينة** | يُحظر على أي مراجع أو مشرف فتح تفاصيل القضية أو استعراض لقطتها أو معاينة وثائقها ما لم يكن حائزاً لحجز فعال وسارٍ (`Active Claim`) على القضية وفق `SC-ADM-02`. |
| **`BR-02`** | **ثبات بيانات اللقطة (Snapshot Immutability)** | تُعرض بيانات المستخدم الشخصية والتجارية والمهنية حصراً من محتوى `VerificationSnapshot.SnapshotDataPayload` كما كانت لحظة التقديم؛ ويُحظر عرض بيانات المسودة النشطة الحالية لتفادي التشويش الناتج عن تعديلات المستخدم اللاحقة. |
| **`BR-03`** | **حظر كشف المسارات الفيزيائية للتخزين** | لا يجوز لأي واجهة برمجة تطبيقات كشف مسار التخزين الفيزيائي الفعلي (`StoragePath`) على القرص أو خادم الملفات؛ وتتم المعاينة حصراً عبر تدفق محمي (`Streaming / Proxy Result`). |
| **`BR-04`** | **التحقق الصارم من انتماء الوثيقة للقطة** | قبل بث أي مستند، يجب التحقق من أن معرف المستند ينتمي بشكل قطعي للقطة التوثيق المحددة للقضية (`SnapshotId == Document.SnapshotId`)؛ ويُرفض أي استدعاء عابر أو متلاعب به بـ `404 Not Found`. |
| **`BR-05`** | **التحقق التشفيري من سلامة البصمة (SHA-256)** | قبل إرسال تدفق الملف للمراجع، يتم التحقق من مطابقة بصمة الملف الفيزيائي الفعلي للهاش المسجل في اللقطة وقت التقديم (`Sha256Hash`). في حال عدم التطابق، يُمنع بث الملف ويُسجل تحذير أمني فوري. |
| **`BR-06`** | **التقييم الحبيبي المستقل لكل مستند** | يمتلك المراجع صلاحية تقييم كل وثيقة على حدة باختيار إحدى الحالات الثلاث المعتمدة (`Accepted`, `Rejected`, `RequiresResubmissionOrClarification`). |
| **`BR-07`** | **إلزامية أسباب الرفض أو الملاحظات** | عند اختيار حالة `Rejected` أو `RequiresResubmissionOrClarification`، يُلزم النظام المراجع باختيار رمز سبب قياسي (`ReasonCode`) مع كتابة ملاحظة توضيحية للمستخدم؛ ويُمنع حفظ التقييم بدون سبب مبرر. |
| **`BR-08`** | **استقلالية سجلات التقييم وعدم تعديل الأصل** | تُحفظ تقييمات المستندات في جدول تدقيق مستقل تابع لموديول الإدارة (`administration.document_audit_records`)؛ ولا يطرأ أي تعديل على سجلات المستندات الأصلية في `UserManagement`. |
| **`BR-09`** | **التحقق من سريان القفل عند كل عملية كتابة** | يتطلب استدعاء نقطة حفظ تقييم المستند إرسال معرف الحجز `X-Claim-Id`؛ ويتحقق الخادم ذرياً من أن الحجز ما زال نشطاً وسارياً (`UtcNow < ExpiresAtUtc`) ومملوكاً لنفس المشرف، ويُرفض الطلب برمز `409 Conflict` عند انتهاء المهلة. |
| **`BR-10`** | **حظر اتخاذ القرار النهائي في هذا السيناريو** | تقييم مستند معين بالرفض أو القبول لا يعني أبداً رفض القضية أو اعتماد الحساب تلقائياً؛ فإصدار القرار النهائي محكوم حصراً بسيناريوهي `SC-ADM-04` و `SC-ADM-05`. |
| **`BR-11`** | **إمكانية تعديل تقييم المستند أثناء سريان الحجز** | يحق للمراجع تعديل تقييمه لمستند معين (مثلاً من مرفوض إلى مقبول بعد إعادة الفحص بدقة) ما دام حيازة الحجز سارية وفعالة ولم يصدر قرار نهائي بالقضية. |
| **`BR-12`** | **صون الخصوصية في سجلات التدقيق (PII-Free Logging)** | يُسجل حدث فتح الملف ومعاينة الوثيقة وتقييمها في سجل التدقيق الإداري، مع حظر تسجيل محتوى الصور، أو مصفوفات البايتات، أو أرقام الهويات أو البيانات الحساسة غير الضرورية داخل نصوص الـ Logs. |

---

## 6. حالات تقييم المستندات وانتقالاتها (Document Audit States & Transitions)

### 6.1. الحالات المعتمدة لتقييم المستند (`DocumentAuditStatus`)
1. **قيد الانتظار (`PendingReview`):** الحالة الافتراضية لأي مستند مدرج في اللقطة لم يقم المراجع بمعاينته أو تقييمه بعد.
2. **مقبول (`Accepted`):** وثيقة واضحة وصحيحة وسارية المفعول ومطابقة للمتطلبات النظامية والشروط المعتمدة.
3. **مرفوض (`Rejected`):** وثيقة غير مقبولة نهائياً (مثل: وثيقة منتهية الصلاحية، وثيقة مزورة أو غير رسمية، وثيقة لا تخص صاحب الحساب، أو مستند لا يمت للمطلوب بصلة).
4. **يتطلب إعادة رفع أو توضيح (`RequiresResubmissionOrClarification`):** وثيقة قد تكون صحيحة ولكن يشوبها خلل إجرائي أو فني يمكن تصحيحه (مثل: صورة مشوشة أو مطموسة الأطراف، وجه خلفي مفقود، أو انعكاس ضوئي يحجب رقماً حيوياً).

### 6.2. مخطط انتقالات حالة المستند (State Transitions)
```mermaid
stateDiagram-v2
    [*] --> PendingReview: إنشاء القضية واستيعاب اللقطة
    PendingReview --> Accepted: مراجعة الوثيقة وتأكيد مطابقتها
    PendingReview --> Rejected: فحص الوثيقة وثبوت عدم أهليتها (مع سبب إلزامي)
    PendingReview --> RequiresResubmissionOrClarification: فحص الوثيقة والحاجة لإعادة رفعها واضحة (مع سبب إلزامي)
    
    Accepted --> Rejected: إعادة تقييم من المراجع أثناء سريان الحجز
    Accepted --> RequiresResubmissionOrClarification: إعادة تقييم من المراجع أثناء سريان الحجز
    
    Rejected --> Accepted: تصحيح التقييم من المراجع أثناء سريان الحجز
    Rejected --> RequiresResubmissionOrClarification: تعديل التوصيف الإجرائي
    
    RequiresResubmissionOrClarification --> Accepted: تصحيح التقييم
    RequiresResubmissionOrClarification --> Rejected: تعديل التوصيف إلى رفض قاطع
```

---

## 7. نموذج البيانات المقترح ومسؤولية الملكية (Data Models & Ownership)

### 7.1. نموذج كيانات موديول الإدارة (`Hamoola.Administration`)

#### كيان سجل تدقيق المستند (`DocumentAuditRecord`):
```csharp
public class DocumentAuditRecord
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; } // مرجع القضية في الإدارة
    public Guid SnapshotDocumentId { get; set; } // مرجع مستند اللقطة في UserManagement
    public Guid ReviewerId { get; set; } // معرف المشرف المقيّم
    public DocumentAuditStatus Status { get; set; } // PendingReview, Accepted, Rejected, RequiresResubmissionOrClarification
    public string? RejectionReasonCode { get; set; } // رمز السبب المعياري (إلزامي عند الرفض/طلب التوضيح)
    public string? ReviewerNotes { get; set; } // ملاحظات المشرف التفصيلية للمستخدم أو السجل الداخلي
    public DateTimeOffset EvaluatedAtUtc { get; set; }
    public uint AuditRecordVersion { get; set; } // لقفل التزامن التفاؤلي
}
```

### 7.2. نموذج الكيانات المقروءة من `Hamoola.UserManagement` (Read-Only)
- **`VerificationSnapshot`:** يُقرأ منها حقل `SnapshotDataPayload` (نص JSON يحتوي على كائن البيانات الشخصية والمؤسسية للمستخدم وقت التقديم).
- **`VerificationSnapshotDocument`:** يُقرأ منها معرّف الوثيقة `Id`، ونوع الوثيقة `DocumentType`، واسم الملف `FileName`، ونوعه `ContentType`، وحجمه `FileSizeBytes`، وتاريخ رفعه `UploadedAtUtc`، وبصمته التشفيرية `Sha256Hash`.

---

## 8. واجهات API المقترحة وعقود الاستدعاء (Conceptual API Contracts)

### 8.1. استعراض تفاصيل القضية واللقطة (Get Case Details & Snapshot)
- **الطلب:** `GET /api/administration/verification-cases/{caseId}`
- **الترويسات (Headers):**
  - `Authorization: Bearer <AdminToken>`
  - `X-Claim-Id: a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d`
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "accountType": "Driver",
    "caseStatus": "Claimed",
    "claimedByReviewerId": "88888888-4444-4444-4444-121212121212",
    "claimExpiresAtUtc": "2026-11-24T10:30:00Z",
    "submissionNumber": 1,
    "submittedAtUtc": "2026-11-24T08:30:00Z",
    "snapshot": {
      "snapshotId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
      "personalData": {
        "fullName": "سالم أحمد باعباد",
        "nationalId": "1098765432",
        "dateOfBirth": "1990-05-15",
        "gender": "Male"
      },
      "professionalData": {
        "driverLicenseNumber": "DL-998877",
        "licenseExpiryDate": "2028-10-01",
        "bloodGroup": "O+"
      }
    },
    "documents": [
      {
        "snapshotDocumentId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f",
        "documentType": "NationalIdFront",
        "fileName": "national_id_front.jpg",
        "contentType": "image/jpeg",
        "fileSizeBytes": 1048576,
        "uploadedAtUtc": "2026-11-24T08:25:00Z",
        "auditStatus": "PendingReview",
        "rejectionReasonCode": null,
        "reviewerNotes": null
      },
      {
        "snapshotDocumentId": "d4e5f6a7-b89c-0d1e-2f3a-4b5c6d7e8f9a",
        "documentType": "DriverLicense",
        "fileName": "driver_license.pdf",
        "contentType": "application/pdf",
        "fileSizeBytes": 2097152,
        "uploadedAtUtc": "2026-11-24T08:26:00Z",
        "auditStatus": "Accepted",
        "rejectionReasonCode": null,
        "reviewerNotes": "الرخصة واضحة ومطابقة للسجل"
      }
    ]
  }
}
```

### 8.2. المعاينة المحمية لملف الوثيقة (Protected Document Preview)
- **الطلب:** `GET /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/preview`
- **الترويسات (Headers):**
  - `Authorization: Bearer <AdminToken>`
  - `X-Claim-Id: a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d`
- **السلوك الوظيفي:**
  - يتحقق محرك الإدارة من سريان الحجز `X-Claim-Id` وصلاحيته.
  - يستدعي محرك الإدارة نقطة نهاية البث المعتمدة في `UserManagement` وفق `OD-SC10-02`:  
    `GET /api/user-management/snapshots/{snapshotId}/documents/{snapshotDocumentId}/stream`.
  - تقوم خدمة التخزين في `UserManagement` بفحص بصمة `SHA-256` وتدفق الملف بأمان.
- **الاستجابة الناجحة (`200 OK`):**
  - الترويسات: `Content-Type: image/jpeg` (أو `application/pdf`)، `Content-Disposition: inline; filename="preview.jpg"`.
  - الجسم: تدفق بايتات الملف المشفرة/المخزنة (`FileStreamResult`).

### 8.3. حفظ تقييم المستند الحبيبي (Submit Document Review)
- **الطلب:** `PUT /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/review`
- **الترويسات (Headers):**
  - `Authorization: Bearer <AdminToken>`
  - `X-Claim-Id: a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d`
- **الجسم (Request Body):**
```json
{
  "status": "Rejected",
  "rejectionReasonCode": "EXPIRED_DOCUMENT",
  "notes": "صلاحية رخصة القيادة منتهية في تاريخ 2026-10-01، يرجى تجديدها ورفع النسخة السارية."
}
```
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "snapshotDocumentId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f",
    "status": "Rejected",
    "rejectionReasonCode": "EXPIRED_DOCUMENT",
    "notes": "صلاحية رخصة القيادة منتهية في تاريخ 2026-10-01، يرجى تجديدها ورفع النسخة السارية.",
    "evaluatedAtUtc": "2026-11-24T10:15:30Z"
  },
  "message": "تم تسجيل تقييم المستند بنجاح."
}
```

---

## 9. المعاينة المحمية والتحقق التشفيري (Protected Streaming & Cryptographic Integrity)

1. **حظر الروابط المباشرة (No Direct Object Links):**  
   لا يتم توليد روابط وصول مباشرة للملفات الفيزيائية على القرص، ولا يتم توجيه المتصفح لمسارات الخادم المحلية (مثل `file:///...` أو مجلدات التخزين). تتم المعاينة حصراً كتدفق بيانات بايتية عبر قناة HTTP المؤمنة.
2. **التحقق من بصمة التجزئة (`SHA-256 Verification`):**  
   عند طلب تدفق الملف من وسيط التخزين، يقوم محرك التخزين في `UserManagement` بقراءة الملف وحساب بصمته، والتأكد من مطابقتها بنسبة 100% للهاش المحفوظ في `verification_snapshot_documents.sha256_hash`:
   - إذا تطابقت البصمة، يُبث الملف بأمان.
   - إذا حدث أي اختلاف بين البصمة المحسوبة والبصمة المسجلة (مما يدل على حدوث تلف في القرص أو تلاعب بالملف خارج النظام)، يتم حظر البث فوراً، وإرجاع رمز الخطأ **`422 Unprocessable Entity`** أو **`500 Internal Error`** مع تسجيل تنبيه أمني عاجل في سجلات النظام.
3. **ترويسات الأمان للمعاينة:**  
   يتم إرسال ترويسات أمان تمنع تضمين المحتوى في إطارات خبيثة:  
   `X-Content-Type-Options: nosniff`, `Cache-Control: no-store, no-cache, must-revalidate`.

---

## 10. الصلاحيات والتحكم بالوصول (RBAC & Security)

1. **الأدوار المخولة بالتدقيق والمعاينة:**  
   - `VerificationReviewer` (مدقق التوثيق).
   - `Admin` (مشرف النظام الإداري).
   - `SuperAdmin` (المشرف العام).
2. **حظر وصول المستخدمين العاديين:**  
   أي محاولة من مستخدم عادي أو سائق أو عميل تجاري لاستدعاء نقاط نهاية التدقيق الإدارية أو معاينة وثائق لقطات الآخرين تُرفض فوراً برمز **`403 Forbidden`**.
3. **حصر التقييم بمالك الحجز:**  
   حتى لو كان المستخدم يحمل دور `VerificationReviewer`، لا يحق له تقييم مستندات قضية محجوزة لزميل آخر؛ ويُشترط أن يكون `ReviewerId` المستخرج من توكن المشرف مطابقاً لحاجز القضية الحالي.

---

## 11. التحقق من الحجز وحماية الطلبات القديمة (Claim Validation & Stale Protection)

تطبيقاً لمحددات `SC-ADM-02` الصارمة:
1. **التحقق من الترويسة `X-Claim-Id`:**  
   يجب أن تتضمن كل عملية فحص أو تقييم ترويسة `X-Claim-Id`.
2. **حظر الحجوزات المنتهية (`Expired Lease Guard`):**  
   إذا انقضت مهلة الـ 30 دقيقة الخاصة بالحجز أثناء استعراض المراجع للوثائق، فإن محاولة إرسال تقييم مستند تُرفض فوراً برمز **`409 Conflict`** أو **`410 Gone`** مع الرسالة: *"انتهت مهلة حجز القضية، لا يمكن حفظ التقييم"*.
3. **رفض الطلبات الشبكية القديمة (`Stale Review Requests`):**  
   إذا تم استبدال الحجز أو تجديده أو تحريره، فإن أي طلبات تقييم تحمل معرّف حجز قديم (`Stale ClaimId`) تُهمل وتُرفض دون المساس بسجلات التدقيق الحالية.

---

## 12. سجل التدقيق الإداري والخصوصية (Audit Events & Privacy Governance)

تسجل المنصة الحركات الرقابية التالية في `admin_audit_logs`:

| اسم الحدث (`EventName`) | البيانات الموثقة رقابياً | ضوابط حماية الخصوصية (Privacy Guards) |
| :--- | :--- | :--- |
| **`CaseDetailsViewed`** | `CaseId`, `ReviewerId`, `ClaimId`, `TimestampUtc` | يُحظر تدوين نصوص بيانات المستخدم الشخصية داخل سجل التدقيق. |
| **`SnapshotDocumentPreviewed`** | `CaseId`, `SnapshotDocumentId`, `DocumentType`, `ReviewerId`, `TimestampUtc` | يُسجل معرف ونوع الوثيقة فقط دون تسجيل محتواها أو مسارها الفيزيائي. |
| **`DocumentAuditRecorded`** | `CaseId`, `SnapshotDocumentId`, `DocumentType`, `Status`, `ReasonCode`, `ReviewerId`, `TimestampUtc` | يُسجل رمز السبب والملاحظة الرقابية دون تكرار أي أرقام هوية. |
| **`DocumentIntegrityCheckFailed`** | `CaseId`, `SnapshotDocumentId`, `ExpectedHash`, `CalculatedHash`, `TimestampUtc` | تنبيه أمني عاجل يرصد فشل تطابق البصمة التشفيرية. |

---

## 13. مصفوفة معايير القبول المعتمدة لسيناريو SC-ADM-03 (Acceptance Criteria Matrix)

| المعيار | المرجع والقاعدة | السيناريو والحالة | الشروط المسبقة | السلوك الوظيفي المتوقع (Expected Behavior) | التحقق ونزاهة البيانات (Data Integrity) | نوع الاختبار | الأولوية |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`AC-ADM03-01`** | SC-ADM-03, BR-01 | اشتراط وجود حجز فعال لاستعراض تفاصيل القضية | طلب فتح القضية من مشرف لا يحجزها حالياً | رفض الطلب فوراً برمز `409 Conflict` أو `403 Forbidden` ومنع كشف البيانات. | حماية خصوصية ملفات التوثيق وحصر الفحص بالمراجع الحاجز. | Security / State | Critical |
| **`AC-ADM03-02`** | SC-ADM-03, BR-02 | استعراض بيانات اللقطة الثابتة دون التأثر بتعديلات المسودة | قيام المستخدم بتعديل مسودته بعد تقديم التوثيق | إرجاع بيانات المستخدم كما كانت وقت التقديم في `SnapshotDataPayload` فقط. | ثبات اللقطات وعدم تسرب بيانات المسودة غير المعتمدة. | Architecture / Immutability | Critical |
| **`AC-ADM03-03`** | SC-ADM-03, BR-03 | إرجاع البيانات الوصفية للمستندات دون كشف المسار الفيزيائي | استعلام قائمة مستندات اللقطة | إرجاع (DocumentType, FileName, FileSize, ContentType, UploadDate) مع إخفاء StoragePath تماماً. | أمان البنية التحتية وحجب المسارات الداخلية. | Security / DTO | High |
| **`AC-ADM03-04`** | SC-ADM-03, BR-04 | التحقق الصارم من انتماء الوثيقة للقطة التوثيق | محاولة طلب معاينة مستند بمعرف لا يتبع لقطة القضية | رفض الطلب برمز `404 Not Found` ورسالة خطأ معيارية. | منع التلاعب بمعرفات المستندات أو استعراض وثائق لقطات أخرى. | Authorization / Integrity | Critical |
| **`AC-ADM03-05`** | SC-ADM-03, BR-05 | التحقق التشفيري الإلزامي من بصمة SHA-256 قبل البث | استدعاء نقطة المعاينة لملف فيزيائي سليم | حساب هاش الملف ومطابقته بدقة مع الهاش المحفوظ في اللقطة بنسبة 100%. | سلامة الملفات وضمان عدم حدوث أي تعديل فيزيائي للمحتوى. | Cryptography / File | Critical |
| **`AC-ADM03-06`** | SC-ADM-03, BR-05 | منع بث المستند عند عدم تطابق بصمة التجزئة | محاولة معاينة ملف تم التلاعب به أو طرأ عليه تلف فيزيائي | وقف تدفق الملف فوراً، وإرجاع `422 Unprocessable Entity` مع تسجيل تنبيه أمني. | حماية المراجع من فحص وثائق فاسدة أو غير موثوقة. | Security / Failure | Critical |
| **`AC-ADM03-07`** | SC-ADM-03, OD-SC10-02 | البث الآمن للملفات كـ Stream مع الترويسات الصحيحة | استدعاء معاينة صورة JPEG أو مستند PDF | بث محتوى الملف بنجاح برمز `200 OK` مع ترويسة `Content-Type` ونمط العرض `inline`. | تجربة مستخدم سلسة في عارض لوحة الإدارة. | Functional / API | High |
| **`AC-ADM03-08`** | SC-ADM-03, BR-06 | التقييم الحبيبي المستقل لكل مستند على حدة | اختيار المراجع لحالة تقييم محددة للمستند | تسجيل تقييم المستند بنجاح (Accepted / Rejected / RequiresClarification). | استقلالية التقييمات وعدم تعميم حالة وثيقة على البقية. | Business / Logic | Critical |
| **`AC-ADM03-09`** | SC-ADM-03, BR-07 | إلزامية إدخال السبب والملاحظة عند رفض المستند | إرسال تقييم `Rejected` أو `RequiresClarification` بحقول أسباب فارغة | رفض الطلب برمز `400 Bad Request` مع إلزام المشرف باختيار ReasonCode وتوضيح السبب. | دقة التقارير الرقابية وتمكين المستخدم من تصحيح الخلل. | Validation / API | High |
| **`AC-ADM03-10`** | SC-ADM-03, BR-08 | حفظ التقييمات في سكيما الإدارة وعدم تعديل جداول UserManagement | تنفيذ تقييمات متعددة للمستندات | حفظ السجلات في `administration.document_audit_records` دون أي تعديل في `profile_documents` أو اللقطة. | الامتثال الصارم لـ AD-014 وعدم كسر حدود الموديولات. | Architecture / Boundary | Critical |
| **`AC-ADM03-11`** | SC-ADM-03, BR-09 | رفض حفظ تقييم المستند عند انتهاء مهلة الحجز (TTL) | إرسال تقييم مستند بعد انقضاء الـ 30 دقيقة الخاصة بالحجز | رفض الطلب فوراً برمز `409 Conflict` أو `410 Gone` وإلزام المراجع بإعادة الحجز. | سلامة القفل التزامني ومنع التعديل الفاقد للشرعية. | Concurrency / Lease | Critical |
| **`AC-ADM03-12`** | SC-ADM-03, BR-09 | حماية الحجز من الطلبات الشبكية القديمة المتأخرة | إرسال تقييم بمعرف حجز ملغى أو سابق (`Stale ClaimId`) | رفض الطلب بأمان دون التأثير على الحجز الفعال الجديد أو سجلات التدقيق. | حماية البيانات من سباق الشبكات والحزم المتأخرة. | Concurrency / Robustness | High |
| **`AC-ADM03-13`** | SC-ADM-03, BR-10 | عدم إصدار قرار نهائي بالقضية نتيجة تقييم مستند | تقييم مستند بالرفض القاطع أو تقييم كافة المستندات بالقبول | بقاء حالة القضية `Claimed` وعدم تحويلها تلقائياً إلى `Approved` أو `Rejected`. | الفصل التام بين تدقيق المستندات واتخاذ القرار النهائي. | State / Integrity | Critical |
| **`AC-ADM03-14`** | SC-ADM-03, BR-11 | السماح للمراجع بتعديل تقييم المستند أثناء سريان الحجز | قيام المراجع بتعديل تقييم وثيقة من مرفوضة إلى مقبولة | تحديث سجل التقييم بنجاح وزيادة رقم الإصدار وتوثيق التحديث في السجل الرقابي. | مرونة المراجعة البشرية قبل اعتماد القرار النهائي. | Functional / State | High |
| **`AC-ADM03-15`** | SC-ADM-03, BR-12 | تسجيل عمليات استعراض القضية والمعاينة في سجل التدقيق | فتح شاشة القضية أو طلب معاينة ملف | تسجيل قيود التدقيق بدقة في `admin_audit_logs` متضمنة هوية المراجع والتوقيت والمعرفات. | شفافية الرقابة الإدارية ومساءلة المشرفين. | Audit / Traceability | High |
| **`AC-ADM03-16`** | SC-ADM-03, BR-12 | حظر تدوين بيانات PII الحساسة في سجلات النظام | تدوين أحداث المعاينة والتقييم في ملفات السجلات | خلو السجلات تماماً من نصوص الهويات الشخصية أو مصفوفات البايتات. | صون أمن وسرية بيانات العملاء والمستخدمين. | Privacy / Compliance | Critical |
| **`AC-ADM03-17`** | SC-ADM-03 | حظر وصول المستخدمين غير المصرح لهم للتدقيق | استدعاء نقاط التدقيق بتوكن مستخدم عادي أو مجهول | رفض الطلب فوراً برمز `401 Unauthorized` أو `403 Forbidden`. | إحكام أمن بوابات الإدارة والرقابة. | Security / RBAC | Critical |
| **`AC-ADM03-18`** | SC-ADM-03 | التعامل المنضبط مع فقدان الملف الفيزيائي على القرص | طلب معاينة مستند حُذف ملفه الفيزيائي من وسيط التخزين بالخطأ | إرجاع خطأ تشغيلي منضبط `404 Not Found` أو `500` مع تسجيل تنبيه للنظام دون انهيار الواجهة. | استقرار المنظومة والتعامل المرن مع الأعطال التخزينية. | Resilience / Storage | High |
| **`AC-ADM03-19`** | SC-ADM-03 | دعم فحص المستندات لكافة فئات الحسابات الخمسة | فتح وتدقيق قضايا لحسابات فرد، منشأة، سائق، مكتب، أو شركة | استعراض المستندات التخصصية لكل فئة بدقة وفق هيكلة `AD-027`. | شمولية منظومة التدقيق لكافة أنواع الحسابات. | Functional / Domain | High |
| **`AC-ADM03-20`** | SC-ADM-03, SC-10 | حصانة ملفات اللقطات التاريخية من الحذف أثناء التدقيق | قيام المستخدم بحذف المستند من مسودته أثناء قيام المشرف بفحصه | استمرار قدرة المشرف على معاينة الوثيقة التاريخية بفضل حارس المرجعية `SC-10`. | صون أدلة التدقيق واستقلالية اللقطات. | Concurrency / Storage | Critical |

---

## 14. سيناريوهات الاختبار وحالات الفشل المتوقعة (Test & Failure Scenarios)

1. **اختبار فشل الوصول بدون حجز (`Unauthorized Claim Check`):**  
   محاولة استدعاء تفاصيل القضية بدون تمرير `X-Claim-Id` أو بتمرير معرف يخص مراجعاً آخر -> التحقق من إرجاع `409 Conflict` أو `403 Forbidden`.
2. **اختبار انقضاء مهلة الحجز أثناء التدقيق (`Claim Lease Expiration`):**  
   حجز القضية، ثم محاكاة مرور 31 دقيقة دون تجديد، ثم محاولة حفظ تقييم لمستند -> التحقق من إرجاع `409 Conflict` / `410 Gone` وعدم تعديل قاعدة البيانات.
3. **اختبار عدم تطابق البصمة التشفيرية (`SHA-256 Mismatch / Corruption`):**  
   تعديل بايت واحد في الملف الفيزيائي المخزن ومحاولة استدعاء نقطة المعاينة -> التحقق من كشف عدم التطابق ووقف البث وإرجاع رمز الخطأ المناسب.
4. **اختبار سلامة وثائق اللقطة بعد حذف مستند المسودة (`Post-Draft-Deletion Audit`):**  
   يقوم المستخدم بحذف رخصة القيادة من مسودته الحالية وفق `SC-10`، ثم يقوم المشرف بطلب معاينة رخصة القيادة التابعة للقطة السابقة -> التحقق من نجاح البث واستقرار الملف.
5. **اختبار إلزامية أسباب الرفض (`Validation Rule Enforcement`):**  
   إرسال طلب تقييم بحالة `Rejected` مع ترك `rejectionReasonCode` فارغاً -> التحقق من رفض الطلب برمز `400 Bad Request`.

---

## 15. الأسئلة المفتوحة والخيارات التصميمية (Open Questions & Architecture Design Choices)

> [!NOTE]
> هذه النقاط مفتوحة للدراسة الهندسية ولن تُعتمد كقرارات قطعية دون موافقة صريحة من المستخدم، ولا تؤثر على سريان هذا السيناريو:

### النقطة المفتوحة 1: نمط توفير بث المعاينة من UserManagement إلى لوحة الإدارة (`Streaming Delivery Pattern`)
- **الخيار (أ) - الوسيط الآمن عبر الإدارة (Administration Reverse Proxy):**  
  تستقبل واجهة الإدارة `Administration API` طلب المعاينة، وتتحقق من الحجز `ClaimId`، ثم تتصل داخلياً بواجهة `UserManagement Streaming API` وتبث الملف للمتصفح.
  - *المميزات:* عزل تام للمتصفح عن تفاصيل موديول البيانات، والتحقق المركزي من الحجز في نقطة واحدة.
  - *العيوب:* استهلاك حركة مرور شبكية إضافية داخلية بين الموديولين.
- **الخيار (ب) - التوكن المؤقت المباشر (Short-Lived Signed Media Token):**  
  تولد الإدارة توكناً رقمياً موقعاً صالحاً لدقائق معدودة، ويقوم المتصفح بطلب الملف مباشرة من `UserManagement` مع تقديم هذا التوكن.
  - *المميزات:* كفاءة نقل فائقة وتخفيف الحمل عن خادم الإدارة.
  - *العيوب:* زيادة تعقيد إدارة التوكنات المؤقتة والتحقق الموزع.
- **الحالة:** `Open / Under Evaluation` (مرتبط أيضاً بدراسة `AD-030`).

---

## 16. مراجعة الاتساق المعماري والتكاملي (Architectural Alignment)

1. **الاتساق التام مع `SC-ADM-01` و `SC-ADM-02`:**  
   - يبني هذا السيناريو مباشرة على استقبال الطابور في `SC-ADM-01` وحيازة القفل التزامني في `SC-ADM-02`.
   - لا يمكن تقييم أي وثيقة ما لم يكن الحجز فعالاً وسارياً.
2. **الاتساق الصارم مع `AD-014`:**  
   - الفصل المطلق بين ملكية وثائق وبيانات المستخدم (`UserManagement`) وسجلات التقييم وحوكمة المراجعة (`Administration`).
3. **الاتساق مع `SC-10` و `OD-SC10-02`:**  
   - الالتزام بنقطة نهاية البث المعتمدة لوثائق اللقطات التاريخية، والاستفادة الكاملة من حارس المرجعية الفيزيائي الذي يصون الملفات من الحذف.
4. **الاتساق مع `AD-028`:**  
   - فحص اللقطة المستقلة الثابتة `VerificationSnapshot`، وضمان عدم تأثر الفحص بالمسودة الواحدة المستمرة التي يمتلكها المستخدم.
5. **التمهيد المنضبط لسيناريوهات اتخاذ القرارات (`SC-ADM-04` و `SC-ADM-05`):**  
   - يوفر هذا السيناريو الأساس الرقابي والملاحظات المسببة التي سيبني عليها المشرف قراره النهائي إما بالقبول والترقية الذرية (`SC-ADM-04`) أو بالرفض وإعادة التقديم الهادف (`SC-ADM-05`).

---
*تم إعداد وتوثيق السيناريو SC-ADM-03 بالكامل كوثيقة معمارية مرجعية معتمدة، وفقاً لكافة القواعد والقرارات المعمارية المعتمدة لمنصة حمولة.*

