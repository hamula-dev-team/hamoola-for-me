# Hamoola Platform — Scenario SC-ADM-06: Case Reopening & Administrative Override Audit
## وثيقة السيناريو المعماري: إعادة فتح القضايا، التجاوز الإداري الاستثنائي، وحوكمة التدقيق الرقابي
### (Case Reopening, Force Release Claim, Stuck Processing Recovery & Strict Administrative Override Audit)

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** الإدارة والرقابة (`Hamoola.Administration`) بالتكامل مع إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرحلة:** المرحلة الأولى للإدارة — حوكمة المراجعة والتدقيق الإداري (Administration Phase 1: Review Governance)  
**معرف السيناريو:** `SC-ADM-06`  
**الحالة:** معتمد وموثق معمارياً (Approved & Architecture Documented)  
**المسار الكنسي للوثيقة:** `docs/architecture/administration/scenarios/phase-01/SC-ADM-06-case-reopening-administrative-override-audit.md`  
**المراجع الحاكمة:** `AD-009`, `AD-013`, `AD-014`, `AD-016`, `AD-017`, `AD-018`, `AD-020`, `AD-026`, `AD-027`, `AD-028`, `AD-029`, `SC-07`, `SC-09`, `SC-10`, `OD-SC10-01`, `OD-SC10-02`, `SC-ADM-01`, `SC-ADM-02`, `SC-ADM-03`, `SC-ADM-04`, `SC-ADM-05`  
**القرار المعماري المفتوح المرتبط:** `AD-030: Cross-Module Verification Decision & Coordination Pattern` (يظل مفتوحاً للدراسة)

---

## 1. الهدف والنطاق (Purpose & Scope)

### 1.1. الهدف المعماري (Architectural Objective)
تحديد وتوثيق القواعد المعمارية والإجرائية لتمكين المشرف العام المصادق عليه حصراً (`SuperAdmin`) من **ممارسة آليات التدخل والتجاوز الإداري الاستثنائي المحكوم (`Controlled Administrative Override`)** لمعالجة الحالات التشغيلية غير الاعتيادية، وفك القضايا العالقة، وإعادة فتح القضايا المغلقة عند ثبوت مبرر نظامي، مع **صون نزاهة التاريخ الإداري، والامتثال الصارم لحدود الموديولات، وحظر أي تعديل مباشر على بيانات الهوية الرسمية أو اللقطات المجمدة في `UserManagement`**، وتوثيق كافة التدخلات في سجل تدقيق غير قابل للتعديل أو الحذف (`Append-Only Tamper-Proof Audit Log`).

### 1.2. العمليات الثلاث المستقلة في السيناريو (Three Independent Operations)
يشمل السيناريو ثلاث عمليات إدارية مستقلة تماماً، ولا تعني أو تستتبع أي منها تنفيذ الأخرى تلقائياً:
1. **إعادة فتح القضية المغلقة (`Case Reopening`):** إعادة فتح قضية مغلقة نهائياً (`Completed` أو `RejectedWaitingAction`) وإعادتها لمسار التدقيق عند اكتشاف معطيات إدارية جديدة أو خطأ إجرائي مبرر.
2. **التحرير الإجباري للحجز (`Force Release Claim`):** كسر الحجز الإداري الفعال (`Active Claim`) وقفل التزامن الذي يمتلكه مراجع آخر عند تعذر تحريره بالطرق المعتادة (مثل مغادرة المراجع أو عطله التقني).
3. **التعافي من العمليات المعلقة (`Stuck Processing Recovery`):** تفعيل إعادة التشغيل الإداري المنضبط للعمليات التقنية التي توقفت في حالة فشل مؤقت (`PromotionFailed` في `SC-ADM-04` أو `DraftReopenFailed` في `SC-ADM-05`).

### 1.3. حدود النطاق المعماري (Scope Boundaries)
- **ما يقع داخل النطاق (In-Scope):**
  - حصر صلاحيات العمليات الثلاث حصراً بدور `SuperAdmin`.
  - إلزامية تسجيل سبب مبرر ومفصل (`OverrideReason`) لكل عملية تدخل.
  - الحفاظ التام على سجل القرارات السابقة والحجوزات السابقة دون حذف.
  - إبطال معرفات الحجز القديمة (`ClaimId`) ومنع الطلبات الشبكية المتأخرة من تنفيذ أي عمليات.
  - إعادة تفعيل مسار المعالجة الآمن عبر الموديول المالك للبيانات دون كسر حدود العزل (`AD-014`).
  - معالجة التنافسية ومنع التضارب بين التدخل الإداري والعمال الخلفيين النشطين (`Background Workers`).
  - التوثيق الرقابي الشامل لكافة أحداث التجاوز والمحاولات غير المصرح بها في `AdminAuditLogs`.
- **ما يقع خارج النطاق (Out-of-Scope):**
  - ❌ اتخاذ قرار اعتماد الهوية أو رفضها مباشرة من قبل `SuperAdmin` كجزء من التجاوز (يجب أن يتم الاعتماد أو الرفض حصراً عبر مساري `SC-ADM-04` و `SC-ADM-05`).
  - ❌ التعديل المباشر على بيانات المستخدم الرسمية `user_profiles` أو المسودات من داخل موديول `Administration`.
  - ❌ تعديل أو حذف أي لقطة تاريخية `VerificationSnapshot` (تبقى ثابتة ومجمدة إلى الأبد).
  - ❌ إنشاء مسودة جديدة في موديول المستخدمين (المسودة تظل واحدة مستمرة وفق `AD-028`).
  - ❌ تحرير الحجز تلقائياً عند إعادة فتح القضية، أو إعادة فتح القضية تلقائياً عند كسر الحجز.

---

## 2. مصفوفة الصلاحيات والحوكمة الصارمة (Permission Matrix & Governance)

```
┌────────────────────────────────────────────────────────────────────────┐
│                   ADMINISTRATIVE OVERRIDE PERMISSIONS                  │
├──────────────────────────────┬──────────────┬─────────┬────────────────┤
│ العملية الإدارية             │ Reviewer     │ Admin   │ SuperAdmin     │
├──────────────────────────────┼──────────────┼─────────┼────────────────┤
│ استعراض الطابور والفلترة     │ مسموح        │ مسموح   │ مسموح          │
│ حجز وتجديد وتحرير حجز النفس  │ مسموح        │ مسموح   │ مسموح          │
│ تدقيق الوثائق الحبيبي        │ مسموح        │ مسموح   │ مسموح          │
│ اعتماد الهوية أو رفضها مسبباً │ مسموح        │ مسموح   │ مسموح          │
│ Case Reopening (إعادة الفتح) │ ❌ محظور (403)│ ❌ محظور│ ✅ مسموح حصراً  │
│ Force Release Claim (الكسر)  │ ❌ محظور (403)│ ❌ محظور│ ✅ مسموح حصراً  │
│ Stuck Processing Recovery    │ ❌ محظور (403)│ ❌ محظور│ ✅ مسموح حصراً  │
└──────────────────────────────┴──────────────┴─────────┴────────────────┘
```

### القواعد الحاكمة للصلاحيات:
1. **الحظر القطعي للأدوار الأدنى:** أي استدعاء لواجهات التجاوز الثلاث من مراجع عادي (`VerificationReviewer`) أو مشرف عادي (`Admin`) يُرفض فوراً على مستوى البوابة الأمنية برمز **`403 Forbidden`**، مع تدوين محاولة الوصول غير المصرح بها في سجل الرقابة `AdminAuditLog` تحت حدث `UnauthorizedOverrideAttempt`.
2. **إلزامية السبب المبرر:** يُمنع النظام قبول أي عملية تجاوز دون نص مبرر واضح (`OverrideReason`) يتجاوز طوله حداً أدنى معقولاً (مثلاً 10 أحرف) يوضح الضرورة الإدارية أو التقنية للتدخل؛ والطلب الخالي من السبب يُرفض برمز **`400 Bad Request`**.
3. **عدم قابلية سجلات التدقيق للتعديل أو الحذف (`WORM - Write Once, Read Many`):** لا تتوفر أي واجهة برمجية أو إدارية لحذف أو تعديل سجلات `AdminAuditLogs`؛ وتبقى محفوظة كأدلة قانونية ورقابية دائمة.

---

## 3. العملية الأولى: إعادة فتح القضية المغلقة (Case Reopening)

### 3.1. التوصيف والأهداف
تمكن هذه العملية الـ `SuperAdmin` من إعادة فتح قضية أُغلقت سابقاً بقرار اعتماد (`Completed` في `SC-ADM-04`) أو قرار رفض (`RejectedWaitingAction` في `SC-ADM-05`)، نتيجة ثبوت خطأ بشري من المراجع، أو ورود معلومات إدارية ثبوتية جديدة، أو اكتشاف خلل إجرائي يستدعي إعادة الفحص.

### 3.2. القواعد المعمارية لإعادة الفتح
1. **أهلية القضية:** لا يمكن إعادة فتح قضية إلا إذا كانت بحالة نهائية مغلقة (`Completed` أو `RejectedWaitingAction`). لا يمكن إعادة فتح قضية مفتوحة أساساً أو محجوزة.
2. **صون التاريخ والقرارات السابقة:** لا يتم حذف أو تعديل قرار الاعتماد أو الرفض السابق المسجل في `VerificationDecision`؛ بل يُحفظ سجل تاريخي جديد يثبت قرار إعادة الفتح (`CaseReopened`) ويرتبط بالدورة السابقة.
3. **ثبات اللقطة المجمدة:** لا يتم تعديل محتوى `VerificationSnapshot` الأصلية أو مستنداتها؛ وتظل مرجعاً لما تم فحصه سابقاً.
4. **عدم تعديل السجلات الرسمية تلقائياً:** إعادة الفتح إجراء إداري محض في سكيما الإدارة؛ ولا يؤدي تلقائياً إلى سحب هوية المستخدم المعتمدة أو تغيير بياناته في `UserManagement` (تغيير الصفة الرسمية يتطلب قراراً لاحقاً ومسبباً).
5. **العودة للمسار الإداري:** تتحول حالة القضية الإدارية إلى **`Reopened`** (أو `Open`)، وتدرج تلقائياً في الطابور العام (`SC-ADM-01`) لتصبح متاحة للحجز والتدقيق من جديد.
6. **التمييز الصارم عن إعادة التقديم:**  
   - *إعادة الفتح (`Case Reopening`):* تدخل إداري استثنائي من `SuperAdmin` على نفس القضية ونفس اللقطة السابقة.
   - *إعادة التقديم (`User Resubmission`):* إجراء يملكه المستخدم في `UserManagement` ينشئ لقطة جديدة `SnapshotId_new` وطلباً جديداً برقم تسلسلي تالٍ وفق `AD-026` و `SC-09`.

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    participant UI as لوحة الإدارة (AdminWeb)
    participant API as Administration Override API
    participant DB as قاعدة بيانات الإدارة (administration schema)
    participant Audit as سجل التدقيق (AdminAuditLog)

    SA->>UI: النقر على "إعادة فتح القضية المغلقة"
    UI->>API: POST /api/administration/verification-cases/{caseId}/reopen<br/>Headers: Authorization: Bearer <SuperAdminToken><br/>Body: { reason: "اكتشاف خطأ في مطابقة رقم السجل التجاري" }
    
    API->>API: التحقق الأمني: الدور == SuperAdmin
    API->>DB: فحص حالة القضية الحالية (SELECT FOR UPDATE)
    alt القضية غير مؤهلة (ليست مغلقة Completed / RejectedWaitingAction)
        API-->>UI: 409 Conflict ("لا يمكن إعادة فتح قضية غير مغلقة")
    else القضية مؤهلة
        DB-->>DB: تحديث CaseStatus = 'Reopened' (أو Open)<br/>زيادة ReopenCount++<br/>تصفير ActiveClaimId
        DB->>Audit: تسجيل حدث التدقيق CaseReopened (ActorId, CaseId, Reason, TimestampUtc)
        API-->>UI: 200 OK ("تمت إعادة فتح القضية بنجاح وأعيدت للطابور العام")
        UI-->>SA: تحديث واجهة القضية لتظهر كقضية معاد فتحها
    end
```

---

## 4. العملية الثانية: التحرير الإجباري للحجز (Force Release Claim)

### 4.1. التوصيف والأهداف
تمكن هذه العملية الـ `SuperAdmin` من كسر الحجز الحصري الفعال (`Active Claim`) وقفل التزامن الذي يمتلكه مراجع آخر (`Reviewer A`)، عندما يتعذر عليه تحريره طوعياً (مثل إغلاق المتصفح مع بقاء 25 دقيقة في الـ TTL، أو مغادرة العمل، أو عطل تقني)، وذلك لتحرير القضية وإتاحتها لمدقق آخر دون انتظار انقضاء المهلة الزمنية.

### 4.2. القواعد المعمارية للتحرير الإجباري
1. **صلاحية SuperAdmin الحصرية:** لا يحق لأي مراجع كسر حجز زميله؛ هذه الصلاحية مقصورة تماماً على المشرف العام.
2. **تسجيل الحجز السابق والمراجع الأصلي:** يتم توثيق هوية المراجع السابق `OriginalReviewerId` ومعرف الحجز المكسور `ClaimId` وسبب التجاوز في سجل التدقيق.
3. **إبطال معرف الحجز القديم قطيعاً (`Claim Invalidation`):**  
   يتحول سجل الحجز القديم في `verification_claims` إلى حالة **`ForceReleased`** (أو `Superceded`).  
   إذا حاول المراجع الأصلي إرسال أي طلب كتابة أو تقييم لاحق باستخدام الـ `ClaimId` القديم، يُرفض طلبه فوراً برمز **`409 Conflict`** أو **`410 Gone`** ("تم تحرير الحجز إدارياً بواسطة الإدارة العليا").
4. **انعدام القرار التحكيمي التلقائي:** تحرير الحجز لا يعني قبول الطلب ولا رفضه؛ بل هو مجرد إسقاط للقفل الإجرائي.
5. **استقلالية كيانات UserManagement:** لا يطرأ أي تعديل على `VerificationRequest` أو المسودة أو اللقطات في موديول المستخدمين نتيجة كسر الحجز.
6. **عودة القضية للطابور:** تتحول حالة القضية `VerificationCase` إلى `Open` وتصبح قابلة للحجز من أي مراجع مؤهل وفق `SC-ADM-02`.

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    actor Rev as المراجع الأصلي (Reviewer A)
    participant API as Administration Override API
    participant DB as قاعدة بيانات الإدارة (administration schema)
    participant Audit as سجل التدقيق (AdminAuditLog)

    SA->>API: POST /api/administration/verification-cases/{caseId}/force-release-claim<br/>Body: { reason: "انقطاع اتصال المراجع والحاجة لإحالة القضية لمدقق مناوب" }
    API->>API: التحقق الأمني: الدور == SuperAdmin
    API->>DB: فحص الحجز الفعال (SELECT ActiveClaim FOR UPDATE)
    alt لا يوجد حجز فعال سارٍ على القضية
        API-->>SA: 409 Conflict ("القضية غير محجوزة بحجز فعال حالياً")
    else يوجد حجز فعال للمراجع A
        DB-->>DB: تحديث حالة الحجز القديم VerificationClaim إلى ForceReleased<br/>تحديث حالة القضية VerificationCase إلى Open<br/>تصفير ActiveClaimId
        DB->>Audit: تسجيل حدث ClaimForceReleased (ActorId, CaseId, ClaimId, OriginalReviewerId, Reason)
        API-->>SA: 200 OK ("تم كسر الحجز بنجاح وأعيدت القضية للطابور العام")
    end

    Note over Rev,API: محاولة متأخرة من المراجع الأصلي لاستخدام الحجز القديم
    Rev->>API: PUT /documents/{docId}/review (مع ترويسة X-Claim-Id القديم)
    API->>DB: التحقق من سريان ClaimId
    DB-->>API: الحجز ملغى بحالة ForceReleased
    API-->>Rev: 409 Conflict / 410 Gone ("تم إلغاء حجزك إدارياً ولم تعد تملك القضية")
```

---

## 5. العملية الثالثة: التعافي من العمليات المعلقة (Stuck Processing Recovery)

### 5.1. التوصيف والأهداف
في حالات الفشل التقني النادرة في التنسيق بين الموديولات، قد تتوقف العملية في حالة وسيطة غير مكتملة، مثل:
- توقف قرار الاعتماد عند حالة **`PromotionFailed`** في `SC-ADM-04` (فشل ترقية السجل الرسمي في `UserManagement` بعد استنفاد محاولات إعادة المحاولة التلقائية).
- توقف قرار الرفض عند حالة **`DraftReopenFailed`** في `SC-ADM-05` (فشل فتح المسودة كـ `ActionRequired` للمستخدم في `UserManagement`).

توفر هذه العملية لـ `SuperAdmin` القدرة على مراجعة تفاصيل العطل، وأسباب الفشل التقنية، ثم إطلاق **أمر إعادة معالجة منضبط وآمن (`Trigger Recovery Execution`)**.

### 5.2. القواعد المعمارية للتعافي الإداري
1. **احترام ملكية الموديولات (Module Ownership Preservation):**  
   التدخل الإداري لا يقوم بتعديل جداول `UserManagement` مباشرة؛ بل يقوم بإعادة تفعيل العقد والمسار الآمن الذي يملكه موديول `UserManagement` لتنفيذ الترقية أو فتح المسودة.
2. **استخدام نفس المعرفات ومفتاح منع التكرار (`Same Idempotency Key`):**  
   تُعاد المحاولة باستخدام نفس `CaseId` و `SnapshotId` و `RequestId`؛ ويُمنع منعاً باتاً إنشاء أي طلب توثيق جديد، أو لقطة جديدة، أو مسودة إضافية.
3. **منع التضارب مع العمال الخلفيين (`Worker Concurrency Lock`):**  
   قبل بدء إعادة المعالجة، يتم فحص قفل العملية في قاعدة البيانات:
   - إذا كان العامل الخلفي الدوري (`RetryWorker`) ينفذ محاولة معالجة في نفس اللحظة، يتم قفل السجل (`Row Lock`) لمنع تنفيذ محاولتين متزامنتين.
   - إذا كانت العملية قد اكتملت بنجاح لتوها بواسطة العامل، يكتفي النظام بتحديث واجهة المشرف العام بـ `Already Completed` دون تكرار الإجراء.
4. **تسجيل التدخل الإداري والنتيجة:**  
   يتم تسجيل استدعاء المشرف العام لعملية التعافي في `AdminAuditLogs` وتوثيق ما إذا كانت محاولة التعافي قد نجحت أم استمرت في التعثر.

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    participant UI as لوحة الإدارة (AdminWeb)
    participant API as Administration Recovery API
    participant DB as قاعدة الإدارة (administration schema)
    participant Worker as Background Retry Worker
    participant UM as موديول UserManagement
    participant Audit as سجل التدقيق (AdminAuditLog)

    SA->>UI: استعراض شاشة "العمليات المعلقة" (Stuck Operations)
    UI->>API: GET /api/administration/recovery/stuck-operations
    API->>DB: استعلام العمليات بحالة PromotionFailed أو DraftReopenFailed
    DB-->>API: قائمة العمليات المعلقة وتفاصيل الاستثناءات
    API-->>UI: 200 OK (عرض تفاصيل الخطأ وعدد المحاولات السابقة)

    SA->>UI: النقر على "إعادة المعالجة اليدوية"
    UI->>API: POST /api/administration/recovery/{decisionId}/retry<br/>Body: { reason: "تم إصلاح قفل قاعدة البيانات وجاهز لإعادة المعالجة" }
    
    API->>DB: التحقق من حالة القرار (SELECT FOR UPDATE)
    alt العملية اكتملت بالفعل عبر العامل الخلفي
        API-->>UI: 200 OK ("العملية مكتملة مسبقاً بنجاح")
    else العملية قيد التنفيذ حالياً بواسطة Worker
        API-->>UI: 409 Conflict ("العملية قيد المعالجة الآن بواسطة العامل الخلفي")
    else العملية جاهزة لإعادة المحاولة
        DB-->>DB: تحديث ProcessingStatus = 'RetryingUnderAdminOverride'<br/>زيادة OverrideRetryCount++
        DB->>Audit: تسجيل حدث RecoveryRequested (SA, DecisionId, Reason)
        
        API->>UM: استدعاء واجهة الترقية أو فتح المسودة بنفس IdempotencyKey
        alt نجاح المعاملة في UserManagement
            UM-->>API: Success Confirmation
            DB-->>DB: تحديث ProcessingStatus = 'Completed'<br/>تحديث CaseStatus إلى الحالة المناسبة (Completed أو RejectedWaitingAction)
            DB->>Audit: تسجيل حدث RecoverySucceeded
            API-->>UI: 200 OK ("نجحت إعادة المعالجة واكتملت الترقية الرسمية")
        else استمرار الفشل التقني
            UM-->>API: Failure Error
            DB-->>DB: تحديث ProcessingStatus = 'PromotionFailed' (أو DraftReopenFailed)<br/>تحديث LastFailureError
            DB->>Audit: تسجيل حدث RecoveryFailed
            API-->>UI: 502 Bad Gateway ("تعثرت إعادة المعالجة مجدداً: [تفاصيل الخطأ]")
        end
    end
```

---

## 6. قواعد العمل المعمارية والتشغيلية (Business Rules)

| معرف القاعدة | عنوان قاعدة العمل | التفصيل والاشتراطات التشغيلية |
| :--- | :--- | :--- |
| **`BR-01`** | **حصر التجاوز بالـ SuperAdmin** | لا يُسمح بتنفيذ أي من العمليات الاستثنائية الثلاث (`Case Reopening`, `Force Release Claim`, `Stuck Processing Recovery`) إلا للمستخدم الحامل لدور `SuperAdmin` حصراً؛ وتُرفض طلبات بقية الأدوار بـ `403 Forbidden`. |
| **`BR-02`** | **إلزامية النص المبرر للتجاوز** | يجب أن يتضمن كل طلب تجاوز نصاً تفسيرياً يوضح سبب التدخل (`OverrideReason`)؛ ويُرفض أي طلب خالٍ من المبرر برمز `400 Bad Request`. |
| **`BR-03`** | **الفصل الصارم بين العمليات الثلاث** | كل عملية من العمليات الثلاث مستقلة بذاتها وتتطلب استدعاءً منفرداً؛ فإعادة فتح القضية لا تكسر الحجز، وكسر الحجز لا يعيد فتح القضية المغلقة، وإعادة المحاولة لا تغير قرارات الحكم. |
| **`BR-04`** | **حظر اتخاذ قرارات الحكم المباشرة** | لا تمنح صلاحيات التجاوز الـ `SuperAdmin` سلطة تجاوز معايير القبول أو فرض قرار اعتماد/رفض دون المرور عبر المسارات المقررة في `SC-ADM-04` و `SC-ADM-05`. |
| **`BR-05`** | **عدم المساس باللقطات التاريخية** | تبقى لقطات التوثيق التاريخية `VerificationSnapshots` ومستنداتها محمية ومجمدة ومحصنة تماماً ضد أي تعديل أو حذف أثناء كافة عمليات التجاوز. |
| **`BR-06`** | **عدم تعديل بيانات UserManagement مباشرة** | يُحظر على موديول الإدارة إجراء أي تحديث مباشر على جداول `user_profiles` أو `user_profile_drafts`؛ وتتم أي ترقية أو تعديل حصراً عبر توجيه الأوامر للموديول المالك. |
| **`BR-07`** | **إبطال الحجز المكسور ومنع الطلبات القديمة** | عند تنفيذ `Force Release Claim`، يتحول الحجز إلى `ForceReleased` ويُلغى اعتماده فوراً؛ وأي استدعاء شبكي متأخر يحمل نفس الـ `ClaimId` يُرفض فوراً بـ `409 Conflict`. |
| **`BR-08`** | **صون تاريخ الحجوزات والقرارات السابقة** | لا يُحذف سجل الحجز المكسور ولا سجل القرار المعاد فتحه؛ بل تُحفظ السجلات السابقة وتُربط بالعملية الاستثنائية لضمان الاكتمال التاريخي بنسبة 100%. |
| **`BR-09`** | **أهلية إعادة فتح القضية** | لا تقبل إعادة الفتح إلا إذا كانت القضية في حالة نهائية مغلقة (`Completed` أو `RejectedWaitingAction`)؛ والقضايا المفتوحة أو المحجوزة تُرفض برمز `409 Conflict`. |
| **`BR-10`** | **منع تضارب التعافي مع العمال الخلفيين** | يتم قفل سجل العملية المعلقة ذرياً (`Row Lock`) أثناء محاولة `Stuck Processing Recovery` لمنع تداخل محاولة المشرف مع محاولة العامل الخلفي المتزامن. |
| **`BR-11`** | **منع ازدواجية السجلات عند التعافي** | تستخدم إعادة المعالجة نفس المعرفات الأصلية (`CaseId`, `SnapshotId`, `RequestId`)؛ ويُمنع إنشاء أي طلب أو مسودة أو لقطة إضافية نتيجة إعادة المحاولة. |
| **`BR-12`** | **عدم قابلية سجلات التدقيق للتعديل (WORM)** | تُسجل كافة أحداث التجاوز والمحاولات الفاشلة في `AdminAuditLogs` بشكل تراكمي دائم لا يقبل الحذف أو التعديل من أي واجهة إدارية. |
| **`BR-13`** | **صون المسودة الواحدة المستمرة (AD-028)** | لا تؤدي أي من العمليات الاستثنائية إلى إنشاء مسودة جديدة للمستخدم في `UserManagement`؛ ويستمر الحساب على مسودته الوحيدة المعتمدة. |
| **`BR-14`** | **الحفاظ على الاعتماد السابق للمستخدم المعتمد** | إعادة فتح القضية لا تسقط تلقائياً هوية المستخدم المعتمدة سلفاً (`AD-013`) حتى يصدر قرار نظامي معتمد ومسبب بنزع الاعتماد. |

---

## 7. نموذج ومخطط انتقالات الحالات (State Transition Diagrams)

### 7.1. انتقالات حالة القضية الإدارية (`VerificationCase.CaseStatus`)
```mermaid
stateDiagram-v2
    [*] --> Open: استيعاب من SC-ADM-01
    Open --> Claimed: حجز المراجع (SC-ADM-02)
    Claimed --> Open: تحرير طوعي (SC-ADM-02) أو Force Release (SC-ADM-06)
    Claimed --> Completed: اعتماد الهوية والترقية (SC-ADM-04)
    Claimed --> RejectedWaitingAction: رفض الهوية وفتح المسودة (SC-ADM-05)
    
    Completed --> Reopened: إعادة فتح استثنائية (SC-ADM-06)
    RejectedWaitingAction --> Reopened: إعادة فتح استثنائية (SC-ADM-06)
    
    Reopened --> Open: العودة التلقائية للطابور العام
```

### 7.2. انتقالات حالة الحجز الإداري (`VerificationClaim.ClaimStatus`)
```mermaid
stateDiagram-v2
    [*] --> Active: إنشاء حجز جديد (TTL 30m)
    Active --> Renewed: تجديد الحجز (SC-ADM-02)
    Renewed --> Active: استمرار السريان
    Active --> Released: تحرير طوعي من المشرف (SC-ADM-02)
    Active --> Expired: انتهاء مهلة 30 دقيقة دون تجديد
    Active --> ForceReleased: كسر إجباري من SuperAdmin (SC-ADM-06)
    Renewed --> ForceReleased: كسر إجباري من SuperAdmin (SC-ADM-06)
```

### 7.3. انتقالات حالة معالجة القرارات المعلقة (`DecisionProcessingStatus`)
```mermaid
stateDiagram-v2
    [*] --> PendingPromotion: صدور قرار الاعتماد
    PendingPromotion --> Completed: نجاح الترقية في UserManagement
    PendingPromotion --> PromotionFailed: تعثر الترقية في قاعدة البيانات
    PromotionFailed --> RetryingUnderAdminOverride: تدخل SuperAdmin لإعادة المحاولة (SC-ADM-06)
    RetryingUnderAdminOverride --> Completed: نجاح إعادة المحاولة
    RetryingUnderAdminOverride --> PromotionFailed: استمرار الفشل التقني
```

---

## 8. حوكمة سجل التدقيق الاستثنائي (Tamper-Proof Audit Governance)

تسجل المنصة في جدول `administration.admin_audit_logs` الأحداث الاستثنائية التالية بشكل إلزامي:

| اسم الحدث (`EventName`) | الحقول الموثقة إجبارياً | المغزى الرقابي والقانوني |
| :--- | :--- | :--- |
| **`CaseReopened`** | `ActorId`, `ActorRole`, `CaseId`, `PreviousStatus`, `Reason`, `TimestampUtc` | توثيق إعادة فتح القضية والمبرر الإداري. |
| **`ClaimForceReleased`** | `ActorId`, `ActorRole`, `CaseId`, `ClaimId`, `OriginalReviewerId`, `Reason`, `TimestampUtc` | إثبات كسر قفل التزامن وسبب عزل المراجع الأصلي. |
| **`RecoveryRequested`** | `ActorId`, `ActorRole`, `DecisionId`, `CaseId`, `ProcessingType`, `Reason`, `TimestampUtc` | توثيق طلب إعادة المحاولة الإدارية للعملية المعلقة. |
| **`RecoverySucceeded`** | `ActorId`, `DecisionId`, `CaseId`, `DurationMs`, `TimestampUtc` | إثبات نجاح التعافي واكتمال الترقية الرسمية. |
| **`RecoveryFailed`** | `ActorId`, `DecisionId`, `CaseId`, `ErrorCode`, `ExceptionMessage`, `TimestampUtc` | رصد استمرار العطل وتفاصيل الاستثناء الفني. |
| **`InvalidOverrideAttempt`** | `ActorId`, `ActorRole`, `OperationType`, `TargetCaseId`, `ValidationFailureReason`, `TimestampUtc` | رصد محاولات التجاوز على قضايا غير مؤهلة. |
| **`UnauthorizedOverrideAttempt`** | `ActorId`, `ActorRole`, `OperationType`, `TargetCaseId`, `ClientIpAddress`, `TimestampUtc` | إنذار أمني يرصد محاولة مراجع غير مصرح له كسر الحجز أو إعادة الفتح. |

---

## 9. عقود واجهات API المفاهيمية المقترحة (Conceptual API Contracts)

### 9.1. إعادة فتح قضية مغلقة (Case Reopening)
- **الطلب:** `POST /api/administration/verification-cases/{caseId}/reopen`
- **الترويسات:** `Authorization: Bearer <SuperAdminToken>`
- **جسم الطلب (Body):**
```json
{
  "reason": "اكتشاف تباين في رقم السجل التجاري يستدعي إعادة الفحص والتدقيق الإداري."
}
```
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "previousStatus": "Completed",
    "newStatus": "Reopened",
    "reopenedByAdminId": "99999999-0000-0000-0000-111111111111",
    "reopenedAtUtc": "2026-11-24T13:00:00Z",
    "reason": "اكتشاف تباين في رقم السجل التجاري يستدعي إعادة الفحص والتدقيق الإداري."
  },
  "message": "تمت إعادة فتح القضية بنجاح وأعيدت لمسار المراجعة."
}
```

### 9.2. التحرير الإجباري للحجز (Force Release Claim)
- **الطلب:** `POST /api/administration/verification-cases/{caseId}/force-release-claim`
- **الترويسات:** `Authorization: Bearer <SuperAdminToken>`
- **جسم الطلب (Body):**
```json
{
  "reason": "انقطاع اتصال المراجع الأصلي لأكثر من 20 دقيقة مع وجود طلب عاجل."
}
```
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "releasedClaimId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "originalReviewerId": "88888888-4444-4444-4444-121212121212",
    "caseStatus": "Open",
    "forceReleasedByAdminId": "99999999-0000-0000-0000-111111111111",
    "releasedAtUtc": "2026-11-24T13:05:00Z"
  },
  "message": "تم كسر الحجز بنجاح وأعيدت القضية للطابور العام."
}
```

### 9.3. إعادة معالجة عملية معلقة (Retry Stuck Processing)
- **الطلب:** `POST /api/administration/recovery/decisions/{decisionId}/retry`
- **الترويسات:** `Authorization: Bearer <SuperAdminToken>`
- **جسم الطلب (Body):**
```json
{
  "reason": "معالجة انقطاع اتصال قاعدة البيانات وإعادة إطلاق الترقية الرسمية."
}
```
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "decisionId": "f7e6d5c4-b3a2-1098-7654-3210fedcba98",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "processingStatus": "Completed",
    "retriedByAdminId": "99999999-0000-0000-0000-111111111111",
    "completedAtUtc": "2026-11-24T13:10:00Z"
  },
  "message": "تمت إعادة المعالجة بنجاح واكتملت ترقية السجل الرسمي."
}
```

---

## 10. نموذج البيانات المقترح للتجاوزات الإدارية (Conceptual Data Models)

### كيان عملية التجاوز الإداري (`AdminOverrideOperation`)
```csharp
public class AdminOverrideOperation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public OverrideOperationType OperationType { get; set; } // CaseReopening, ForceReleaseClaim, StuckProcessingRecovery
    public Guid TargetCaseId { get; set; }
    public Guid? TargetClaimId { get; set; }
    public Guid? TargetDecisionId { get; set; }
    public Guid ExecutedByAdminId { get; set; }
    public string ExecutedByAdminName { get; set; } = string.Empty;
    public string OverrideReason { get; set; } = string.Empty;
    public string PreviousState { get; set; } = string.Empty;
    public string NewState { get; set; } = string.Empty;
    public OverrideExecutionResult Result { get; set; } // Succeeded, Failed, RejectedDueToConflict
    public string? FailureDetails { get; set; }
    public DateTimeOffset ExecutedAtUtc { get; set; }
}

public enum OverrideOperationType
{
    CaseReopening,
    ForceReleaseClaim,
    StuckProcessingRecovery
}

public enum OverrideExecutionResult
{
    Succeeded,
    Failed,
    RejectedDueToConflict
}
```

---

## 11. مصفوفة معايير القبول المعتمدة لسيناريو SC-ADM-06 (Acceptance Criteria Matrix)

| المعيار | المرجع والقاعدة | السيناريو والحالة | الشروط المسبقة | السلوك الوظيفي المتوقع (Expected Behavior) | التحقق ونزاهة البيانات (Data Integrity) | نوع الاختبار | الأولوية |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`AC-ADM06-01`** | SC-ADM-06, BR-01 | حصر صلاحيات التجاوزات الثلاث حصراً بدور SuperAdmin | استدعاء أي من واجهات التجاوز بتوكن مراجع عادي أو مشرف | رفض الطلب فوراً برمز `403 Forbidden` وتدوين محاولة وصول غير مصرح بها. | منع المراجعين والمشرفين من كسر الحجوزات أو إعادة فتح القضايا. | Security / RBAC | Critical |
| **`AC-ADM06-02`** | SC-ADM-06, BR-02 | إلزامية السبب المبرر لكل عملية تجاوز إداري | إرسال طلب إعادة فتح أو كسر حجز بسبب فارغ أو قصير جداً | رفض الطلب برمز `400 Bad Request` مع إلزام المشرف بتقديم نص تفسيري واضح. | منع التدخلات الإدارية العشوائية غير المبررة. | Validation / API | Critical |
| **`AC-ADM06-03`** | SC-ADM-06, BR-03 | الاستقلالية التامة للعمليات الثلاث وعدم التبعية الآلية | تنفيذ عملية Force Release Claim على قضية محجوزة | كسر الحجز بنجاح دون إعادة فتح القضية، ودون اتخاذ أي قرار قبول أو رفض. | الفصل الصارم بين العمليات الإدارية. | Architecture / Scope | Critical |
| **`AC-ADM06-04`** | SC-ADM-06, BR-04 | حظر اتخاذ قرارات الحكم المباشرة عبر واجهات التجاوز | محاولة اعتماد هوية أو رفضها مباشرة عبر واجهة التجاوز | رفض الطلب برمز `400 Bad Request` والتوجيه للمسارات المعتمدة SC-ADM-04 و SC-ADM-05. | صون مسار التحكيم المعتمد وحظر القفز على الشروط. | Governance / Policy | Critical |
| **`AC-ADM06-05`** | SC-ADM-06, BR-05 | حصانة وثبات اللقطات التاريخية من التعديل أو الحذف | تنفيذ إعادة فتح القضية المغلقة | بقاء `VerificationSnapshot` ومستنداتها مجمدة وثابتة تماماً في قاعدة البيانات. | حفظ سجل أدلة التدقيق الرقابي والقضائي. | Integrity / Immutability | Critical |
| **`AC-ADM06-06`** | SC-ADM-06, BR-06 | حظر التعديل المباشر على بيانات UserManagement | تنفيذ أي من العمليات الاستثنائية الثلاث | عدم إجراء أي استعلام تعديل مباشر على جداول `user_profiles` من موديول الإدارة. | الامتثال الصارم للقرار المعماري AD-014. | Architecture / Boundary | Critical |
| **`AC-ADM06-07`** | SC-ADM-06, BR-07 | إبطال معرف الحجز المكسور ومنع الطلبات القديمة | محاولة المراجع الأصلي إرسال تقييم مستند بعد كسر حجزه | رفض الطلب القديم فوراً برمز `409 Conflict` أو `410 Gone` وحظر الكتابة في قاعدة البيانات. | حماية استقرار التزامن ومنع سباق الشبكات. | Security / Concurrency | Critical |
| **`AC-ADM06-08`** | SC-ADM-06, BR-08 | صون تاريخ الحجوزات السابقة وعدم حذفها | كسر حجز فعال لمراجع سابق | بقاء سجل الحجز في `verification_claims` وتحويل حالته إلى `ForceReleased` مع ربط المراجع. | اكتمال السجل التاريخي بنسبة 100%. | Audit / Traceability | High |
| **`AC-ADM06-09`** | SC-ADM-06, BR-09 | قصر إعادة فتح القضية على القضايا المغلقة المؤهلة | محاولة إعادة فتح قضية ما تزال مفتوحة أو محجوزة | رفض الطلب برمز `409 Conflict`؛ وحصر الإجراء بالقضايا المغلقة (Completed أو Rejected). | منع التلاعب بحالات القضايا النشطة. | State / Validation | High |
| **`AC-ADM06-10`** | SC-ADM-06, BR-10 | منع التضارب بين تعافي SuperAdmin والعامل الخلفي | محاولة المشرف إعادة معالجة قرار ينفذه Worker في نفس اللحظة | قفل السجل ذرياً (`SELECT FOR UPDATE`) وإرجاع `409 Conflict` أو الانتظار الآمن. | حماية المعاملات من التداخل والتنافس المزدوج. | Concurrency / DB | Critical |
| **`AC-ADM06-11`** | SC-ADM-06, BR-11 | عدم إنشاء سجلات مكررة عند إعادة المحاولة | تكرار طلب إعادة المعالجة لنفس القرار المعلق | تنفيذ المعالجة بنفس المعرفات الأصلية دون إنشاء طلب جديد أو مسودة أو لقطة إضافية. | منع تضخم وتشويه السجلات الرسمية. | Robustness / Idempotency | Critical |
| **`AC-ADM06-12`** | SC-ADM-06, BR-12 | عدم قابلية سجلات التدقيق للتعديل أو الحذف (WORM) | محاولة استدعاء أي عملية لحذف أو تعديل سجل في AdminAuditLogs | انعدام وجود أي نقطة نهاية برمجية للتعديل، وحماية السجلات على مستوى الصلاحيات. | الشفافية الرقابية وحصانة السجلات القانونية. | Security / Audit | Critical |
| **`AC-ADM06-13`** | SC-ADM-06, BR-13, AD-028 | صون المسودة الواحدة المستمرة للمستخدم | تنفيذ إعادة الفتح أو كسر الحجز أو التعافي | بقاء مسودة المستخدم الوحيدة في `user_profile_drafts` دون حذف ودون إنشاء مسودة ثانية. | الامتثال التام للقرار المعماري AD-028. | Architecture / Lifecycle | Critical |
| **`AC-ADM06-14`** | SC-ADM-06, BR-14, AD-013 | بقاء الاعتماد السابق سارياً عند إعادة فتح قضية تحديث | إعادة فتح قضية تخص طلب تحديث هوية لمستخدم معتمد سلفاً | بقاء الهوية الرسمية القديمة معتمدة وسارية في المنظومة دون سحبها أو تجميدها آلياً. | الامتثال الصارم للقرار المعماري AD-013. | Business / Policy | Critical |
| **`AC-ADM06-15`** | SC-ADM-06 | تسجيل وتوثيق كافة التدخلات الإدارية بدقة متناهية | تنفيذ أي من العمليات الاستثنائية بنجاح أو فشل | تسجيل قيد فوري غير قابل للتعديل في `admin_audit_logs` متضمناً كافة المعرفات والمبرر. | إمكانية التدقيق والمراجعة والمساءلة الإدارية. | Audit / Traceability | High |
| **`AC-ADM06-16`** | SC-ADM-06 | إدراج القضية المعاد فتحها في الطابور العام بنجاح | اكتمال إعادة فتح القضية وتحول حالتها إلى Reopened | ظهور القضية تلقائياً في طابور المراجعة العام الموحد وفق معايير SC-ADM-01. | استئناف دورة المراجعة بسلاسة دون ضياع القضية. | Workflow / Ingestion | High |
| **`AC-ADM06-17`** | SC-ADM-06 | التعامل المنضبط مع إعادة المعالجة في حال استمرار الفشل | تعثر محاولة التعافي التقني بسبب استمرار تعطل موديول البيانات | إرجاع `502 Bad Gateway` مع بقاء الحالة كـ `PromotionFailed` وتوثيق سبب الخطأ للمشرف. | استقرار المنظومة والوضوح التشغيلي للأعطال. | Resilience / Failure | High |
| **`AC-ADM06-18`** | SC-ADM-06 | حظر تدوين البيانات الحساسة PII في سجلات التجاوز | تدوين أحداث إعادة الفتح أو التحرير أو التعافي في السجلات | خلو السجلات تماماً من نصوص كلمات المرور أو أرقام الهويات أو صور الوثائق. | صون الخصوصية والأمان وفق متطلبات الامتثال. | Privacy / Compliance | Critical |
| **`AC-ADM06-19`** | SC-ADM-06 | استعادة العمل الطبيعي للقضية بعد كسر الحجز | كسر حجز المراجع الأصلي بنجاح وتحول الحالة إلى Open | تمكين أي مراجع مؤهل آخر من حجز القضية عبر SC-ADM-02 ومتابعة تدقيقها. | استمرار التدفق التشغيلي ومنع تعليق طلبات المستخدمين. | Functional / Concurrency | High |
| **`AC-ADM06-20`** | SC-ADM-06 | دعم التدخلات الاستثنائية لكافة أنواع الحسابات الخمسة | تنفيذ التجاوزات لقضايا تخص فرد، منشأة، سائق، مكتب، أو شركة | شمولية محرك التجاوزات لكافة فئات المنصة المعتمدة في AD-027. | الاتساق وتغطية كافة نماذج الحسابات. | Functional / Domain | High |

---

## 12. سيناريوهات الاختبار وحالات الفشل المتوقعة (Test & Failure Scenarios)

1. **اختبار محاولة مراجع عادي كسر حجز زميله (`Unauthorized Override Test`):**  
   تسجيل دخول مراجع عادي وإرسال طلب `force-release-claim` لقضية يملكها مراجع آخر -> التحقق من رفض الطلب فوراً برمز `403 Forbidden` وتدوين الحدث الأمني في `admin_audit_logs`.
2. **اختبار رفض الطلبات القديمة بعد كسر الحجز (`Stale Request Rejection After Force Release`):**  
   حجز القضية للمراجع (A)، ثم قيام المشرف العام بكسر الحجز قسراً، ثم قيام المراجع (A) بمحاولة تقييم وثيقة باستخدام معرّف الحجز القديم -> التحقق من رفض طلبه برمز `409 Conflict` وعدم تعديل قاعدة البيانات.
3. **اختبار محاولة إعادة فتح قضية غير مغلقة (`Invalid Reopening Attempt Test`):**  
   محاولة استدعاء واجهة `reopen` لقضية ما تزال بحالة `Claimed` أو `Open` -> التحقق من رفض الطلب برمز `409 Conflict` مع رسالة خطأ توضح أن القضية لم تُغلق بعد.
4. **اختبار التنافس بين المشرف العام والعامل الخلفي (`Admin vs Worker Concurrency Test`):**  
   محاكاة تنفيذ `Stuck Processing Recovery` يدوياً في نفس اللحظة التي يلتقط فيها `RetryWorker` نفس القرار -> التحقق من حماية السجل بقفل التزامن وتنفيذ العملية مرة واحدة فقط بنجاح بنسبة 100%.
5. **اختبار استمرار سريان الهوية القديمة عند إعادة فتح قضية تحديث (`Verified Identity Survival Test`):**  
   مستخدم معتمد سلفاً تم اعتماد تحديث هويته (`Completed`) ثم قرر المشرف العام إعادة فتح القضية لوجود استيضاح -> التحقق من أن هويته الرسمية في `user_profiles` تظل سارية ولا تتأثر بمجرد إعادة فتح القضية الإدارية.

---

## 13. الأسئلة المفتوحة (Open Questions)

1. **إشعار المراجع عند كسر حجزه قسراً (`Reviewer Notification Policy`):**  
   هل يتم إرسال إشعار فوري عبر المتصفح (WebSocket / SignalR) للمراجع الأصلي يفيده بأن حيازة القضية قد أُسقطت إدارياً بواسطة الإدارة العليا، لمنعه من مواصلة مراجعة الوثائق دون جدوى؟  
   *(يُوصى باعتماد هذا التنبيه في مواصفات واجهات AdminWeb مستقبلاً).*
2. **حدود مرات إعادة الفتح المسموحة (`Max Reopen Threshold`):**  
   هل يحتاج النظام إلى فرض حد أقصى تنبيهي لعدد مرات إعادة فتح نفس القضية (مثلاً: تنبيه رقابي خاص للمشرف العام إذا أُعيد فتح القضية أكثر من مرتين)؟  
   *(مفتوح للدراسة الرقابية).*

---

## 14. مراجعة الاتساق المعماري والتكاملي (Architectural Alignment)

1. **اكتمال منظومة الإدارة للمرحلة الأولى (`SC-ADM-01` إلى `SC-ADM-06`):**  
   يكتمل بهذا السيناريو العقد المعماري الشامل لإدارة وتدقيق التوثيق:
   - استقبال الطلبات والفلترة (`SC-ADM-01`).
   - الحجز وقفل التزامن الحصري (`SC-ADM-02`).
   - المعاينة المحمية والتدقيق الحبيبي للوثائق (`SC-ADM-03`).
   - اعتماد الهوية والترقية الذرية (`SC-ADM-04`).
   - رفض الهوية وإعادة المسودة الهادفة (`SC-ADM-05`).
   - إعادة الفتح والتدخلات الاستثنائية والرقابة المشددة (`SC-ADM-06`).
2. **الاتساق مع `AD-014` و `AD-028` و `SC-10`:**  
   عزل تام للمسؤوليات، حصانة للقطات التاريخية، احترام للمسودة الواحدة المستمرة، وحماية الملفات الفيزيائية من الحذف.

---
*تم إعداد وتوثيق السيناريو SC-ADM-06 بالكامل كوثيقة معمارية مرجعية معتمدة، لتكتمل بذلك وثائق المرحلة الأولى للإدارة (Phase 1) وحوكمة التوثيق والترقية لمنصة حمولة بنسبة 100%.*

