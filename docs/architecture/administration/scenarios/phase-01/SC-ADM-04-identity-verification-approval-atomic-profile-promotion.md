# Hamoola Platform — Scenario SC-ADM-04: Identity Verification Approval & Atomic Profile Promotion
## وثيقة السيناريو المعماري: اعتماد التحقق من الهوية والترقية الذرية لبيانات الملف الشخصي
### (Identity Verification Approval, Atomic Official Profile Promotion, Idempotent Governance & Cross-Module Lifecycle)

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** الإدارة والرقابة (`Hamoola.Administration`) بالتكامل مع إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرحلة:** المرحلة الأولى للإدارة — حوكمة المراجعة والتدقيق الإداري (Administration Phase 1: Review Governance)  
**معرف السيناريو:** `SC-ADM-04`  
**الحالة:** معتمد وموثق معمارياً (Approved & Architecture Documented)  
**المسار الكنسي للوثيقة:** `docs/architecture/administration/scenarios/phase-01/SC-ADM-04-identity-verification-approval-atomic-profile-promotion.md`  
**المراجع الحاكمة:** `AD-013`, `AD-014`, `AD-016`, `AD-017`, `AD-018`, `AD-020`, `AD-024`, `AD-026`, `AD-027`, `AD-028`, `AD-029`, `SC-07`, `SC-09`, `SC-10`, `OD-SC10-01`, `OD-SC10-02`, `SC-ADM-01`, `SC-ADM-02`, `SC-ADM-03`  
**القرار المعماري المفتوح المرتبط:** `AD-030: Cross-Module Verification Decision & Promotion Coordination Pattern` (قيد التحليل والمفاضلة — يظل مفتوحاً)

---

## 1. تنبيه جوهري حول النطاق المعماري (Essential Scope Boundary)

> [!IMPORTANT]
> **نطاق الاعتماد في هذا السيناريو محصور حصراً بـ "التحقق من الهوية الرسمية" (Identity Verification Approval)**  
> هذا السيناريو يعتمد ويُرقّي بيانات ووثائق **الهوية الثبوتية والبيانات التأسيسية للملف الشخصي فقط** لكافة أنواع الحسابات الخمسة (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`).  
> **هذا السيناريو لا يعني إطلاقاً ولا يمنح الآتي:**
> 1. ❌ **لا يعني اعتماد الحساب بالكامل (Not Full Account Approval):** لا ينتقل الحساب لحالة تفعيل كلي أو تشغيل شامل.
> 2. ❌ **لا يعني تفعيل كافة الصلاحيات التشغيلية (No Operational Authorization):** لا يمنح السائق حق قيادة رحلات أو نقل حمولات تجارية، ولا يمنح الشركة حق تشغيل أسطول.
> 3. ❌ **لا يعني اعتماد المركبات أو الأساطيل (No Vehicle/Fleet Approval):** أصول المركبات ورخص السير والفحص الدوري والتأمين تتبع حصراً موديول `TransportResources` وفق `AD-015`.
> 4. ❌ **لا يعني اكتمال الجاهزية التشغيلية (Triple-Lock Rule Incomplete):** التشغيل الفعلي للسائق يخضع لقاعدة الأهلية الثلاثية: `(سائق معتمد الهوية + مركبة معتمدة + تفويض سارٍ يربطهما)`.
> 5. ❌ **حظر إنشاء حالات وهمية:** يُحظر قطيعاً إنشاء أو تعيين حالات مثل `AccountFullyApproved` أو `AccountActivated` كمخرجات لهذا السيناريو.

---

## 2. الهدف والنطاق (Purpose & Scope)

### 2.1. الهدف المعماري (Architectural Objective)
تحديد وتوثيق القواعد المعمارية والإجرائية المنظمة لاتخاذ المراجع الإداري المصادق عليه (`VerificationReviewer`) لقرار **اعتماد التحقق من الهوية (`Identity Verification Approval`)** بعد استيفاء فحص لقطة التوثيق ووثائقها في `SC-ADM-03`، وتنسيق تنفيذ **المعاملة الذرية لنقل وترقية بيانات ووثائق الهوية المعتمدة من اللقطة المجمدة (`VerificationSnapshot`) إلى السجلات الرسمية في `UserManagement` (`Atomic Profile Promotion`)**، مع ضمان عدم إعلان الاعتماد أو تحديث حالة الطلب إلى `Approved` إلا بعد التأكد التام من نجاح الترقية في قاعدة البيانات بنسبة 100%، وصون استقلالية المسودة الواحدة المستمرة (`AD-028`) والحفاظ على بيانات الحساب المعتمد سلفاً عند التحديث (`AD-013`).

### 2.2. حدود النطاق (Scope Boundaries)
- **ما يقع داخل النطاق (In-Scope):**
  - اتخاذ المراجع لقرار اعتماد الهوية استناداً إلى حجز فعال وسارٍ (`Active Claim`) بموجب `SC-ADM-02`.
  - التحقق من استيفاء كافة وثائق الهوية لشروط القبول (`Accepted`) في `SC-ADM-03`.
  - تنسيق تنفيذ الترقية الذرية في موديول `UserManagement` لنقل بيانات الهوية إلى `user_profiles` والسجلات التخصصية المطابقة لـ `AccountType`.
  - معالجة حالتي الاستخدام: (أ) اعتماد الهوية الأولي للمستخدم الجديد، و (ب) اعتماد تحديث هوية مستخدم معتمد سلفاً.
  - تطبيق سلوك الفشل المعتمد عند تعثر الترقية: إبقاء البيانات السابقة، منع تحول الطلب إلى `Approved`، تسجيل الحالة كـ `PendingPromotion / PromotionFailed`، وإعادة المحاولة الآمنة برمجياً دون تكرار.
  - منع التنافس والتنفيذ المكرر (`Idempotency Guard`).
  - توثيق القرار في سجل التدقيق الإداري (`AdminAuditLogs`).
  - إطلاق إشعار إجرائي عبر موديول الاتصالات (`Communication`) يُعلم المستخدم باعتماد هويته الثبوتية حصراً.
- **ما يقع خارج النطاق (Out-of-Scope):**
  - ❌ اتخاذ قرار الرفض الكلي أو الجزئي وتوجيه الملاحظات للمستخدم (يختص به حصراً `SC-ADM-05`).
  - ❌ التجاوز الإداري أو كسر الحجز بالقوة (يختص به حصراً `SC-ADM-06`).
  - ❌ اعتماد المركبات، رخص السير، الفحص، أو التأمين (تتبع موديول `TransportResources`).
  - ❌ تفعيل صلاحيات الدفع المالي والتعاقدات (تتبع موديولي `Finance` و `OffersAgreements`).
  - ❌ اعتماد القرار النهائي لـ `AD-030` (يظل مفتوحاً للدراسة الهندسية).

---

## 3. الأطراف المشاركة وملكية البيانات (Actors, Responsibilities & Data Ownership)

تنفيذاً للقرار المعماري المعتمد **`AD-014`**، يتم الفصل الصارم بين حوكمة القرار وملكية البيانات الرسمية:

| الموديول / الطرف | نطاق الملكية الحصرية (Data & Domain Ownership) | المسؤوليات في هذا السيناريو |
| :--- | :--- | :--- |
| **موديول الإدارة (`Hamoola.Administration`)** | - قضايا التوثيق (`VerificationCase`).<br/>- سجلات الحجز وقفل التزامن (`VerificationClaim`).<br/>- قرارات الاعتماد الإدارية (`VerificationDecision`).<br/>- بيانات المراجع، وقت القرار، والملاحظات.<br/>- حالة معالجة الترقية (`PromotionStatus`).<br/>- سجل التدقيق الإداري (`AdminAuditLog`). | - التحقق من صلاحية المراجع وسريان الحجز الفعال.<br/>- فحص اكتمال تقييمات الوثائق ومطابقتها للمتطلبات.<br/>- تسجيل قرار الموافقة الإداري.<br/>- قيادة عملية التنسيق والتأكد من نجاح الترقية في موديول البيانات.<br/>- تحديث حالة القضية الإدارية إلى `Completed` بعد نجاح الترقية. |
| **موديول إدارة المستخدمين (`Hamoola.UserManagement`)** | - الملف الشخصي الرسمي (`UserProfile`).<br/>- الملفات التخصصية الرسمية الخمسة (`SpecializedProfiles`).<br/>- المسودة الواحدة المستمرة (`UserProfileDraft`).<br/>- طلبات التوثيق (`VerificationRequest`).<br/>- لقطات التوثيق المجمدة (`VerificationSnapshot`).<br/>- مستندات اللقطات والملفات الفيزيائية المحمية. | - المالك الوحيد والمنفّذ الحصري لعملية الترقية الذرية (`Atomic Promotion`).<br/>- تحديث `UserProfile.VerificationStatus = 'Approved'`.<br/>- زيادة رقم الإصدار الرسمي المعتمد `VerifiedVersion++`.<br/>- تحديث `VerificationRequest.RequestStatus = 'Approved'`.<br/>- إعادة ضبط المسودة المستمرة إلى حالة العمل الأساسية دون حذفها (`AD-028`). |
| **موديول الاتصالات (`Hamoola.Communication`)** | - قوالب وسجلات الإشعارات والرسائل (`Notifications`). | - إرسال إشعار للمستخدم بنجاح **اعتماد الهوية الثبوتية فقط** بعد استلام تأكيد نجاح الترقية التام.<br/>- لا يملك أي سلطة في اتخاذ القرار أو اعتماده. |
| **حزمة البناء المشتركة (`Hamoola.BuildingBlocks`)** | - العقود المجردة ونماذج نقل البيانات وأحداث التكامل. | - توفير قنوات التخاطب وعقود التكامل المعزولة بين الموديولات. |

---

## 4. الشروط المسبقة واللاحقة (Preconditions & Postconditions)

### 4.1. الشروط المسبقة (Preconditions)
1. وجود قضية توثيق مسجلة في الإدارة بحالة `Claimed` للمراجع المستدعي.
2. امتلاك المراجع لحجز فعال وسارٍ (`Active Claim` مع `UtcNow < ExpiresAtUtc`) ومطابقة `ReviewerId` و `ClaimId` و `ClaimVersion`.
3. اكتمال تدقيق وثائق اللقطة وفق `SC-ADM-03`، وثبوت أن جميع المستندات الإلزامية الخاصة بهوية نوع الحساب المعني بحالة مقبول (`Accepted`).
4. حالة طلب التوثيق المقابل في `UserManagement` هي `Submitted` (أو `UnderReview`).
5. اللقطة المعتمدة مطابقة تماماً للقطة التي تمت مراجعتها (`SnapshotId Match`).
6. عدم وجود أي قرار اعتماد أو رفض نهائي مسجل مسبقاً لنفس القضية أو نفس دورة التقديم (`No Previous Final Decision`).

### 4.2. الشروط اللاحقة (Postconditions)
1. ترقية بيانات هوية المستخدم ووثائقها الذرية إلى السجل الرسمي المعتمد `user_profiles` والسجل التخصصي في `UserManagement`.
2. تحديث `VerificationRequest.RequestStatus` إلى `Approved` وتوثيق تاريخ الاعتماد `DecidedAtUtc`.
3. زيادة رقم الإصدار المعتمد للملف الشخصي `VerifiedVersion` وحفظ طابع الاعتماد `ApprovedAtUtc`.
4. تحديث حالة القضية الإدارية `VerificationCase.CaseStatus` إلى `Completed` (أو `Closed`).
5. بقاء اللقطة التاريخية `VerificationSnapshot` ومستنداتها مجمدة وثابتة دون تعديل فيزيائي أو حذفي.
6. استمرار المسودة الواحدة للمستخدم (`AD-028`) جاهزة للاستخدام المستقبلي دون مساس بسجلاتها.
7. تسجيل حدث الاعتماد والترقية كاملاً في سجل التدقيق الإداري `AdminAuditLogs`.
8. إرسال إشعار للمستخدم باعتماد هويته الثبوتية بنجاح.

---

## 5. رحلة العمل ومخطط التسلسل (Main Workflow & Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المراجع الإداري (Reviewer)
    participant AdminUI as لوحة الإدارة (AdminWeb)
    participant AdminAPI as Administration Decision API
    participant AdminDB as قاعدة بيانات الإدارة (administration schema)
    participant Coord as منسق التكامل (Integration Coordinator)
    participant UM_Service as خدمة الترقية في UserManagement
    participant UM_DB as قاعدة بيانات UserManagement
    participant Comm as موديول الاتصالات (Communication)

    Note over Reviewer,AdminAPI: 1. تقديم قرار اعتماد الهوية (Submit Approval)
    Reviewer->>AdminUI: النقر على "اعتماد التحقق من الهوية" (مع تأكيد الملاحظات)
    AdminUI->>AdminAPI: POST /api/administration/verification-cases/{caseId}/approve-identity<br/>Headers: X-Claim-Id: {claimId}<br/>Body: { notes: "البيانات والوثائق مستوفية للشروط" }
    
    Note over AdminAPI,AdminDB: 2. الفحص الأمني والتحقق من الصلاحيات والحجز
    AdminAPI->>AdminDB: التحقق من الحجز الفعال (ClaimId == ActiveClaimId && UtcNow < ExpiresAtUtc)
    AdminAPI->>AdminDB: التحقق من اكتمال تقييمات الوثائق (All Mandatory Docs == Accepted)
    AdminAPI->>AdminDB: التحقق من عدم وجود قرار سابق (Idempotency Guard)
    
    alt الحجز منتهٍ أو الوثائق غير مكتملة القبول
        AdminAPI-->>AdminUI: 409 Conflict / 422 Unprocessable Entity
        AdminUI-->>Reviewer: رفض الطلب وتوضيح مانع الاعتماد
    else مستوفٍ لكافة الشروط
        Note over AdminAPI,AdminDB: 3. تسجيل القرار الإداري بحالة قيد الترقية (Pending Promotion)
        AdminDB-->>AdminDB: حفظ سجل القرار VerificationDecision (Status: Approved, ProcessingStatus: PendingPromotion)
        
        Note over AdminAPI,Coord: 4. بدء تنسيق عملية الترقية الذرية (Cross-Module Coordination)
        AdminAPI->>Coord: ExecuteIdentityPromotion(caseId, requestId, snapshotId, reviewerId)
        Coord->>UM_Service: PromoteSnapshotToOfficialProfile(requestId, snapshotId)
        
        Note over UM_Service,UM_DB: 5. المعاملة الذرية الصارمة في UserManagement (Single DB Transaction)
        UM_Service->>UM_DB: BEGIN TRANSACTION (PostgreSQL Serializable/RowLock)
        UM_Service->>UM_DB: التحقق من حالة VerificationRequest == Submitted/UnderReview
        UM_Service->>UM_DB: فك حمولة اللقطة SnapshotDataPayload
        UM_Service->>UM_DB: إنشاء أو تحديث السجل الرسمي UserProfile + SpecializedProfile
        UM_Service->>UM_DB: تحديث حالة الوثائق الرسمية ProfileDocuments
        UM_Service->>UM_DB: تعيين UserProfile.VerificationStatus = 'Approved'
        UM_Service->>UM_DB: زيادة UserProfile.VerifiedVersion++ وتعيين ApprovedAtUtc = UtcNow
        UM_Service->>UM_DB: تحديث VerificationRequest.RequestStatus = 'Approved'
        UM_Service->>UM_DB: إعادة ضبط UserProfileDraft.DraftStatus = 'Draft' (AD-028)
        
        alt نجاح المعاملة الذرية بالكامل (100% Success)
            UM_DB-->>UM_Service: COMMIT TRANSACTION
            UM_Service-->>Coord: PromotionResult: SUCCESS (VerifiedVersion, ApprovedAtUtc)
            Coord-->>AdminAPI: تأكيد نجاح الترقية الرسمية
            
            Note over AdminAPI,AdminDB: 6. إغلاق القضية الإدارية وتوثيق الاكتمال
            AdminAPI->>AdminDB: تحديث VerificationDecision.ProcessingStatus = 'Completed'<br/>تحديث VerificationCase.CaseStatus = 'Completed'<br/>تصفير ActiveClaimId وتوثيق AdminAuditLog
            
            Note over AdminAPI,Comm: 7. إطلاق إشعار اعتماد الهوية للمستخدم
            AdminAPI->>Comm: SendNotification(UserId, "تم اعتماد هويتك الثبوتية بنجاح في منصة حمولة.")
            
            AdminAPI-->>AdminUI: 200 OK ("تم اعتماد الهوية وترقية السجل الرسمي بنجاح.")
            AdminUI-->>Reviewer: عرض شاشة تأكيد الاعتماد وإغلاق القضية
        else فشل المعاملة في UserManagement (Rollback)
            UM_DB-->>UM_Service: ROLLBACK TRANSACTION
            UM_Service-->>Coord: PromotionResult: FAILED (ErrorDetails)
            Coord-->>AdminAPI: تعثر الترقية الرسمية
            
            Note over AdminAPI,AdminDB: 8. تطبيق سلوك الفشل المعتمد (No User Approval)
            AdminAPI->>AdminDB: تحديث VerificationDecision.ProcessingStatus = 'PromotionFailed'<br/>جدولة إعادة المحاولة الآمنة وإبقاء CaseStatus = 'Claimed'<br/>تسجيل سبب الفشل في AdminAuditLog
            AdminAPI-->>AdminUI: 500 / 502 ("تعثرت الترقية الذرية للبيانات الرسمية؛ تم تعليق القرار وتفعيل إعادة المحاولة.")
            AdminUI-->>Reviewer: تنبيه بوجود عائق تقني دون إعلان الاعتماد
        end
    end
```

---

## 6. قواعد العمل المعمارية والتشغيلية (Business Rules)

| معرف القاعدة | عنوان قاعدة العمل | التفصيل والاشتراطات التشغيلية |
| :--- | :--- | :--- |
| **`BR-01`** | **قصر الاعتماد على الهوية الثبوتية فقط** | يقتصر أثر الموافقة في هذا السيناريو حصراً على اعتماد صحة الهوية الشخصية أو التجارية للمستخدم، ولا يمنح الحساب صفة الاعتماد التشغيلي الكلي ولا يغني عن اشتراطات موديول المركبات (`TransportResources`). |
| **`BR-02`** | **اشتراط الحجز الفعال لاتخاذ القرار** | يُحظر قبول أي طلب اعتماد هوية ما لم يكن المراجع حائزاً لقفل حجز فعال وسارٍ (`Active Claim` مع `UtcNow < ExpiresAtUtc`)؛ وتُرفض أي محاولة بعد انتهاء المهلة برمز `409 Conflict`. |
| **`BR-03`** | **اكتمال التقييم الحبيبي الإيجابي للوثائق** | لا يجوز اتخاذ قرار الموافقة إذا كانت أي وثيقة إجبارية من وثائق هوية الحساب في حالة `Rejected` أو `RequiresResubmissionOrClarification` أو `PendingReview` في `SC-ADM-03`. |
| **`BR-04`** | **حظر اعتماد لقطة غير مطابقة (Snapshot Guard)** | يجب أن تتطابق `SnapshotId` الممررة في قرار الاعتماد بشكل قطعي مع `SnapshotId` المسجلة في قضية التوثيق والتي خضعت للمعاينة؛ ويُمنع ترقية أي مسودة نشطة حديثة. |
| **`BR-05`** | **الترقية الذرية الشاملة (All-or-Nothing Promotion)** | تتم ترقية بيانات الهوية والوثائق المرتبطة كوحدة ذرية واحدة لا تقبل التجزئة داخل معاملة قاعدة بيانات متسقة؛ ويُمنع تحديث بعض الحقول وترك الأخرى. |
| **`BR-06`** | **حظر تغيير حالة الطلب قبل اكتمال الترقية** | لا يجوز تحويل حالة `VerificationRequest.RequestStatus` إلى `Approved` إلا بعد نجاح الـ `COMMIT` لمعاملة ترقية السجل الرسمي في `UserManagement`. |
| **`BR-07`** | **إغلاق القضية الإدارية بعد تأكيد الترقية فقط** | تظل حالة القضية الإدارية `VerificationCase` معلقة حتى استلام تأكيد قاطع بنجاح الترقية في موديول البيانات، وعندها فقط تتحول إلى `Completed` ويُحرر الحجز. |
| **`BR-08`** | **صون الاعتماد السابق عند تحديث الهوية (AD-013 / Option A)** | إذا كان المستخدم يمتلك اعتماداً رسمياً سابقاً (`VerificationStatus == 'Approved'`)، تظل بياناته الرسمية القديمة سارية ومحمية طوال فترة المراجعة وحتى لحظة الـ `COMMIT` للبيانات الجديدة؛ وإذا فشلت الترقية تبقى البيانات القديمة دون أدنى تغيير. |
| **`BR-09`** | **صون المسودة الواحدة المستمرة (AD-028)** | بعد نجاح الترقية، يُعاد ضبط المسودة المستمرة للمستخدم في `user_profile_drafts` إلى حالة العمل الأساسية (`Draft`) لتمكينه من تعديل بياناته مستقبلاً دون إنشاء مسودة جديدة ودون حذف السجل. |
| **`BR-10`** | **منع تكرار القرار والترقية (Idempotency Enforcement)** | يمنع النظام قطعياً اتخاذ قرارين لنفس القضية أو تنفيذ الترقية مرتين لنفس اللقطة؛ وتُعالج الطلبات المتطابقة المكررة بإرجاع نتيجة القرار المسجل مسبقاً بأمان دون إعادة المعاملة. |
| **`BR-11`** | **تدرج أسباب وملاحظات المراجع** | يُلزم المراجع بتسجيل ملاحظات الاعتماد (`ReviewerNotes`) ويتم ربط هوية المشرف وتوقيت القرار بنظام UTC بشكل لا يقبل التعديل. |
| **`BR-12`** | **اشتراط نجاح الترقية لإطلاق الإشعار** | يُمنع موديول الاتصالات (`Communication`) منعاً باتاً من إرسال أي إشعار اعتماد للمستخدم قبل صدور تأكيد نجاح الترقية الذرية؛ ويجب أن ينص الإشعار صراحة على اعتماد الهوية فقط. |
| **`BR-13`** | **حظر التراجع اليدوي العشوائي بعد الاعتماد** | بمجرد اكتمال الترقية وتحول الحالة إلى `Completed`، لا يمكن إلغاء الاعتماد من قبل المراجع العادي، وأي تعديل أو تعليق لاحق يتطلب مساراً استثنائياً مستقلاً (`SC-ADM-06`). |
| **`BR-14`** | **زيادة رقم الإصدار المعتمد (VerifiedVersion Bump)** | عند كل عملية ترقية هوية ناجحة، يجب زيادة حقل `user_profiles.verified_version` بمقدار (+1) وحفظ `approved_at_utc = UtcNow`. |
| **`BR-15`** | **تحديث حالات وثائق الملف الشخصي** | عند الترقية، تتحول حالة سجلات المستندات الرسمية المقابلة في `profile_documents` إلى `Approved` لتطابق اعتماد اللقطة. |

---

## 7. مقارنة حالتي الاستخدام (Initial Verification vs Verified Update)

تطبيقاً للقرارات المعمارية المعتمدة `AD-013` و `AD-027` و `AD-028`:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  الحالة الأولى: التسجيل الأولي (Initial Registration)                                 │
│  - الوضع السابق: لا توجد بيانات هوية رسمية معتمدة (VerificationStatus: Unverified).    │
│  - أثناء المراجعة: الحساب غير موثق ولا يمتلك أي حقوق تشغيلية.                         │
│  - عند نجاح الترقية: إنشاء السجل التخصصي الرسمي لأول مرة، VerifiedVersion = 1.         │
│  - عند الفشل: يظل الحساب غير موثق (Unverified)، ولا يظهر للمستخدم أنه اعتمد.          │
└────────────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────────────────┐
│  الحالة الثانية: تحديث هوية مستخدم معتمد سلفاً (Verified Identity Update - Option A)    │
│  - الوضع السابق: المستخدم موثق رسمياً سابقاً (VerificationStatus: Approved, Version: K).│
│  - أثناء المراجعة: تظل البيانات الرسمية السابقة (K) سارية في السوق والمنظومة.          │
│  - عند نجاح الترقية: استبدال البيانات السابقة بالجديدة ذرياً، Version = K + 1.          │
│  - عند الفشل: تبقى البيانات الرسمية السابقة (K) معتمدة وسارية بنسبة 100% دون أي ضرر.  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 8. ضمانات الترقية الذرية للملف الشخصي (Atomic Profile Promotion Guarantees)

لضمان نزاهة البيانات المطلقة عبر الموديولات:
1. **وحدة المعاملة الواحدة (Single Transaction Boundary):**  
   تتم كتابة بيانات الهوية في `user_profiles` والسجل التخصصي المقابل (`DriverProfile`, `CommercialProfile`, إلخ) وتحديث حالات الوثائق في `profile_documents` وترقية `VerificationRequest` داخل **معاملة قاعدة بيانات محلية واحدة (PostgreSQL Local Transaction)** تحت مستوى عزل مشدد (`Read Committed` مع قفل صفي متفائل أو `Serializable`).
2. **عدم التجزئة (Atomicity):**  
   في حال حدوث أي استثناء أو انقطاع في الاتصال أثناء ترقية أي حقل، يتم التراجع الفوري الكامل (`ROLLBACK`) ولا يُحفظ أي جزء من البيانات.
3. **ثبات اللقطة والمسودة (Immutability & Persistence):**  
   - تبقى لقطة التوثيق `VerificationSnapshot` الأصلية ثابتة تماماً في قاعدة البيانات كسجل تاريخي لا يُحذف ولا يُعدل.
   - تظل مسودة المستخدم `UserProfileDraft` محفوظة في جدولها الخاص بالقيد الفريد (`UNIQUE user_profile_id`) وتتحول حالتها التشغيلية إلى `Draft` مع تحديث `last_activity_at_utc`.

---

## 9. سلوك الفشل المعتمد واستراتيجية التعافي (Approved Failure Behavior & Recovery)

اعتمد المستخدم صراحة القواعد الصارمة التالية عند حدوث فشل تقني أثناء محاولة الترقية:

```mermaid
flowchart TD
    A[المراجع يطلب اعتماد الهوية] --> B[تسجيل القرار في الإدارة: PendingPromotion]
    B --> C[محاولة تنفيذ الترقية الذرية في UserManagement]
    C -->|نجاح المعاملة| D[تحديث السجل الرسمي إلى Approved]
    D --> E[تحديث القضية الإدارية إلى Completed]
    D --> F[إرسال إشعار اعتماد الهوية للمستخدم]
    
    C -->|فشل تقني أو خطأ قاعدة بيانات| G[تراجع المعاملة الذرية ROLLBACK]
    G --> H[حظر تحويل VerificationRequest إلى Approved]
    G --> I[بقاء البيانات الرسمية السابقة دون أي تغيير]
    G --> J[تسجيل القرار الإداري بحالة: PromotionFailed]
    J --> K[جدولة إعادة المحاولة الآمنة برمجياً Idempotent Retry]
    K --> L{هل نجحت إعادة المحاولة؟}
    L -->|نعم| D
    L -->|استمرار الفشل بعد أقصى محاولات| M[إظهار الحالة في لوحة المشرفين كـ Stuck / PromotionError]
    M --> N[تدخل الدعم التقني دون فقدان أي بيانات سابقة]
```

### تفصيل إجراءات التعافي المقررة:
1. **انعدام الأثر الخارجي:** لا يُخطر المستخدم بالاعتماد، ولا تتغير واجهات الموبايل أو الويب إلى حالة "معتمد".
2. **صون السجلات السابقة:** لا تُمس البيانات السابقة المعتمدة للحساب القديم.
3. **تسجيل الحالة الإدارية التشغيلية:** تُحفظ حالة المعالجة في الإدارة كـ `PromotionFailed` مع تدوين كود الخطأ وتفاصيل الاستثناء وتاريخ المحاولة.
4. **إعادة المحاولة الذاتية والآمنة (`Idempotent Retry Worker`):**  
   يقوم عامل خلفي متخصص بفحص القرارات المعلقة في `administration.verification_decisions` التي تقف في حالة `PendingPromotion` أو `PromotionFailed` وإعادة إرسال أمر الترقية إلى `UserManagement` بنفس المعرفات (`IdempotencyKey = caseId`).
5. **التعافي بعد انقطاع الخدمة أو إعادة التشغيل (`Crash Recovery`):**  
   عند إعادة تشغيل خوادم الباك إند فجأة أثناء المعاملة، يتولى المحرك مطابقة حالة `VerificationDecision` مع `VerificationRequest`:
   - إذا تبيّن أن الترقية اكتملت في `UserManagement` قبل التوقف، يتم تحديث حالة القضية الإدارية إلى `Completed` تلقائياً.
   - إذا تبيّن أن الترقية لم تكتمل وتراجعت المعاملة، يُعاد تشغيل الترقية بأمان.

---

## 10. التنافسية ومنع التكرار (Idempotency & Concurrency)

1. **مفتاح منع التكرار (`Idempotency Key`):**  
   يمثل معرّف القضية `CaseId` و `SnapshotId` مفتاحاً فريداً لعملية الاعتماد؛ ولا يمكن فيزيائياً في قاعدة البيانات تسجيل أكثر من قرار موافقة واحد لنفس `SnapshotId`.
2. **التحقق من حالة الطلب قبل الترقية:**  
   يتحقق استعلام الترقية في `UserManagement` من شرط:  
   `WHERE id = @requestId AND request_status IN ('Submitted', 'UnderReview')`.  
   إذا كان الطلب قد تحول بالفعل إلى `Approved` (بفعل استدعاء مكرر متزامن)، يتم تأكيد النجاح فوراً دون إعادة المعاملة (`Idempotent Success`).
3. **قفل الحجز وسريانه لحظة القرار:**  
   يتم فحص انتهاء صلاحية الحجز في نفس استعلام اتخاذ القرار داخل معاملة الإدارة؛ ويُرفض أي طلب يصل بعد انتهاء الـ 30 دقيقة برمز **`409 Conflict`**.

---

## 11. تحليل ومفاضلة القرار المعماري المفتوح AD-030 (AD-030 Analysis — Kept Open)

> [!NOTE]
> **القرار `AD-030` يظل مفتوحاً للدراسة الهندسية ولن يُعتمد بشكل نهائي في هذه الوثيقة.**  
> يُلخص هذا القسم الخيارين المطروحين لتنسيق قرار الاعتماد الإداري والترقية الذرية بين موديول `Administration` وموديول `UserManagement`:

### 11.1. مقارنة الخيارات الهندسية

| وجه المقارنة | الخيار A: الاستدعاء البرمجي المباشر مع معاملة مشتركة<br/>(`Direct In-Process Call + Shared Transaction`) | الخيار B: نمط صندوق الإرسال التكاملي والاتساق النهائي<br/>(`Transactional Outbox + Eventual Consistency`) |
| :--- | :--- | :--- |
| **آلية العمل** | تستدعي خدمة الإدارة دالة ترقية الملف الشخصي في `UserManagement` مباشرة داخل نفس الـ Process والـ HTTP Request، مع فتح معاملة قاعدة بيانات مشتركة تضم الموديولين. | تُسجل الإدارة قرار الاعتماد وحادثة التكامل في جدول `admin_outbox` ذرياً داخل سكيما الإدارة؛ ويقوم Worker بنقل الحدث إلى `UserManagement` لتنفيذ الترقية بصورة غير متزامنة. |
| **الذرية الصارمة (Atomicity)** | **فائقة وفورية:** تنجح العمليتان معاً أو تفشلان معاً في أجزاء من الثانية دون أي حالات وسطية معلقة. | **مجتزأة زمنياً:** تسجيل القرار ينجح أولاً، والترقية تكتمل لاحقاً بفارق زمني بسيط (Eventual Consistency). |
| **حدود الموديولات والعزل (Modularity)** | **أضعف في العزل:** يتطلب مشاركة اتصال قاعدة البيانات (`DbConnection`) أو معاملة موزعة (`Distributed/Shared Transaction`) مما يخلق اقتراناً تقنياً بين الـ DbContexts. | **مثالية في العزل:** استقلالية تامة لكل موديول في اتصاله وقاعدة بياناته؛ والتكامل محكوم بالكامل عبر عقود ورسائل `BuildingBlocks`. |
| **التعافي من الفشل (Failure Recovery)** | بسيط ومباشر: حدوث خطأ يؤدي إلى `Rollback` فوري وإعلام المشرف على الشاشة. | يتطلب إدارة طوابير إعادة المحاولة (`Retry Queues`) ومعالجة الرسائل التالفة (`Dead Letter Queue`) وحالات التعليق. |
| **تجربة المشرف (UX)** | **فورية ومباشرة:** يرى المشرف نتيجة الاعتماد والترقية فور الضغط على الزر (خلال 200-500ms). | **شبه فورية أو غير متزامنة:** تظهر للمشرف رسالة "تم إرسال الاعتماد للترقية" وتتطلب Polling أو WebSockets لتأكيد الاكتمال. |
| **التعقيد التشغيلي (Complexity)** | منخفض، كود أقل، لا يتطلب خلفيات وسيطة لنقل الرسائل في المرحلة الحالية للمونوليث النمطي. | أعلى، يتطلب صيانة جداول Outbox، وعمال مراقبة دورية، ومراقبة فجوات التزامن. |

### 11.2. التوصية الهندسية (Engineering Recommendation - Non-Binding):
- في بنية **المونوليث النمطي (Modular Monolith)** الحالية لمنصة حمولة حيث تشترك الموديولات في نفس خادم PostgreSQL:
  - **يُوصى مبدئياً بالخيار (A المُعدّل):** تنفيذ استدعاء مباشر عبر الواجهات التجريدية المعزولة (`BuildingBlocks`)؛ حيث تسجل الإدارة قرارها وتطلب الترقية من `UserManagement` التي تنفذ معاملتها الذرية الصارمة وترد بالنتيجة فوراً داخل نفس طلب المشرف، مع إبقاء حدود الكود نظيفة وخالية من الاستعلامات المباشرة بين الموديولات.
  - **الحالة:** `Open / Deferred for User Approval` (يظل القرار `AD-030` مفتوحاً رسمياً).

---

## 12. نموذج البيانات المقترح (Conceptual Data Models)

### 12.1. كيان قرار التوثيق في الإدارة (`VerificationDecision`)
```csharp
public class VerificationDecision
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid VerificationRequestId { get; set; }
    public Guid SnapshotId { get; set; }
    public Guid ReviewerId { get; set; }
    public DecisionType Decision { get; set; } // IdentityApproved, Rejected
    public DecisionProcessingStatus ProcessingStatus { get; set; } // PendingPromotion, Completed, PromotionFailed
    public string? ReviewerNotes { get; set; }
    public DateTimeOffset DecidedAtUtc { get; set; }
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public int RetryCount { get; set; }
    public string? LastFailureError { get; set; }
}
```

### 12.2. الحالات التشغيلية لمعالجة القرار (`DecisionProcessingStatus`)
1. **`PendingPromotion`:** تم اعتماد القرار إدارياً، وبدأت معاملة الترقية في موديول البيانات.
2. **`Completed`:** اكتملت الترقية الذرية بنجاح بنسبة 100% وأُغلقت القضية.
3. **`PromotionFailed`:** تعثرت الترقية بسبب عائق تقني؛ القرار قيد إعادة المحاولة التلقائية.

---

## 13. عقود واجهات API المفاهيمية المقترحة (Conceptual API Contracts)

### 13.1. اعتماد التحقق من الهوية (Approve Identity API - Administration)
- **الطلب:** `POST /api/administration/verification-cases/{caseId}/approve-identity`
- **الترويسات (Headers):**
  - `Authorization: Bearer <AdminToken>`
  - `X-Claim-Id: a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d`
- **جسم الطلب (Body):**
```json
{
  "snapshotId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
  "notes": "تم التحقق الكامل من مطابقة بيانات الهوية والوثائق الثبوتية للشروط النظامية."
}
```
- **الاستجابة الناجحة (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "verificationRequestId": "e4f5a6b7-8c9d-0e1f-2a3b-4c5d6e7f8a9b",
    "accountType": "Driver",
    "decision": "IdentityApproved",
    "caseStatus": "Completed",
    "verifiedVersion": 1,
    "decidedAtUtc": "2026-11-24T11:00:00Z",
    "scope": "IdentityVerificationOnly"
  },
  "message": "تم اعتماد التحقق من الهوية وترقية السجلات الرسمية بنجاح."
}
```

### 13.2. استجابة فشل الترقية المؤقتة (`502 Bad Gateway` / `500`):
```json
{
  "success": false,
  "error": {
    "code": "PROMOTION_EXECUTION_FAILED",
    "message": "تم تسجيل قرار الاعتماد ولكن تعثرت الترقية الفورية في قاعدة البيانات. الحالة قيد المعالجة الآمنة وإعادة المحاولة التلقائية."
  }
}
```

---

## 14. سجل التدقيق الإداري والخصوصية (Audit Events & Logging)

تسجل المنصة في `admin_audit_logs` الحركات التالية دون تضمين بيانات حساسة:

| اسم الحدث (`EventName`) | البيانات الموثقة رقابياً | الغرض والمغزى الأمني |
| :--- | :--- | :--- |
| **`IdentityVerificationApproved`** | `CaseId`, `RequestId`, `SnapshotId`, `ReviewerId`, `TimestampUtc` | توثيق صدور قرار الاعتماد الإداري رسمياً. |
| **`AtomicProfilePromotionSucceeded`** | `UserProfileId`, `AccountType`, `NewVerifiedVersion`, `TimestampUtc` | إثبات نجاح ترقية البيانات في موديول UserManagement. |
| **`AtomicProfilePromotionFailed`** | `CaseId`, `RequestId`, `ErrorCode`, `RetryAttempt`, `TimestampUtc` | رصد فشل الترقية وأسبابه لتفعيل الصيانة وإعادة المحاولة. |
| **`IdentityApprovalNotificationDispatched`** | `UserId`, `Channel` (SMS/Push), `TimestampUtc` | توثيق إرسال إشعار اعتماد الهوية للعميل. |

---

## 15. مصفوفة معايير القبول المعتمدة لسيناريو SC-ADM-04 (Acceptance Criteria Matrix)

| المعيار | المرجع والقاعدة | السيناريو والحالة | الشروط المسبقة | السلوك الوظيفي المتوقع (Expected Behavior) | التحقق ونزاهة البيانات (Data Integrity) | نوع الاختبار | الأولوية |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`AC-ADM04-01`** | SC-ADM-04, BR-01 | اقتصار الاعتماد على الهوية الثبوتية فقط دون الاعتماد الكلي | استدعاء نقطة اعتماد الهوية بنجاح | ترقية بيانات الهوية وتغيير `VerificationStatus = 'Approved'` دون منح صلاحيات تشغيلية كلية أو اعتماد مركبات. | عدم إنشاء أي حالات وهمية مثل `AccountFullyApproved`. | Architecture / Scope | Critical |
| **`AC-ADM04-02`** | SC-ADM-04, BR-02 | اشتراط وجود حجز فعال وسارٍ لاتخاذ قرار الاعتماد | محاولة اعتماد هوية بعد انقضاء مهلة الـ 30 دقيقة | رفض الطلب فوراً برمز `409 Conflict` ومنع إصدار أي قرار بالاعتماد. | حماية قفل التزامن ومنع القرارات الفاقدة للحجز الشرعي. | Security / Concurrency | Critical |
| **`AC-ADM04-03`** | SC-ADM-04, BR-03 | التحقق من قبول كافة الوثائق الإلزامية قبل الموافقة | محاولة اعتماد هوية وقضيتها تحتوي وثيقة بحالة `Rejected` أو `Pending` | رفض الطلب برمز `422 Unprocessable Entity` مع بيان النواقص التوثيقية. | حظر اعتماد الهويات غير مستوفية الشروط التوثيقية. | Validation / Domain | Critical |
| **`AC-ADM04-04`** | SC-ADM-04, BR-04 | مطابقة اللقطة المعتمدة للقطة التي خضعت للتدقيق | إرسال `snapshotId` لا تتطابق مع لقطة القضية المفحوصة | رفض الطلب برمز `400 Bad Request` ومنع التلاعب باللقطات. | ضمان ترقية نفس النسخة المفحوصة دون غيرها. | Integrity / Security | Critical |
| **`AC-ADM04-05`** | SC-ADM-04, BR-05 | الترقية الذرية الشاملة لبيانات الهوية والوثائق (All-or-Nothing) | حدوث خطأ تقني في منتصف معاملة الترقية في قاعدة البيانات | تراجع المعاملة بالكامل (`ROLLBACK`) وعدم تحديث أي جدول في السجلات الرسمية. | الذرية التامة وعدم ترك بيانات مجتزأة أو مشوهة. | Concurrency / DB | Critical |
| **`AC-ADM04-06`** | SC-ADM-04, BR-06 | حظر تحويل VerificationRequest إلى Approved قبل نجاح الترقية | تعثر معاملة الترقية في UserManagement | بقاء حالة `VerificationRequest` كما هي (`Submitted` أو `UnderReview`) وعدم تحويلها لـ `Approved`. | عدم إعلان الاعتماد قبل ثبوت الترقية الفعلية. | State / Integrity | Critical |
| **`AC-ADM04-07`** | SC-ADM-04, BR-07 | تحويل حالة القضية الإدارية إلى Completed بعد نجاح الترقية | استلام تأكيد نجاح الترقية من موديول البيانات | تحديث `VerificationCase.CaseStatus = 'Completed'` وإغلاق القضية وتحرير الحجز. | استكمال دورة الحياة الإدارية وانتقال الحالة بصورة سليمة. | State / Lifecycle | High |
| **`AC-ADM04-08`** | SC-ADM-04, BR-08, AD-013 | صون الاعتماد السابق عند تحديث هوية مستخدم معتمد | تقديم مستخدم معتمد لطلب تحديث هوية وتعثر الترقية | بقاء البيانات الرسمية المعتمدة القديمة سارية وصالحة بنسبة 100% دون أي تأثر بالفشل. | الامتثال الصارم لـ AD-013 (Option A). | Business / Policy | Critical |
| **`AC-ADM04-09`** | SC-ADM-04, BR-08, AD-013 | الاستبدال الذري للبيانات القديمة بالجديدة عند نجاح التحديث | نجاح ترقية طلب تحديث هوية لمستخدم معتمد | استبدال البيانات القديمة بالجديدة وزيادة رقم الإصدار `VerifiedVersion = K + 1`. | صون تسلسل الإصدارات وتحديث السجل الرسمي بنجاح. | Domain / DB | High |
| **`AC-ADM04-10`** | SC-ADM-04, BR-09, AD-028 | صون المسودة الواحدة المستمرة وإعادة ضبطها دون حذف | اكتمال الترقية الرسمية بنجاح | بقاء سجل المسودة في `user_profile_drafts` وإعادة حالتها إلى `Draft` مع تحديث التوقيت. | الامتثال التام لـ AD-028 وتجنب إنشاء مسودات مكررة. | Architecture / Lifecycle | Critical |
| **`AC-ADM04-11`** | SC-ADM-04, BR-10 | منع تكرار تنفيذ الاعتماد أو الترقية (Idempotency) | إرسال طلب اعتماد الهوية مرتين متتاليتين لنفس القضية | معالجة الطلب الثاني بأمان وإرجاع نتيجة القرار الأول دون تكرار الترقية في قاعدة البيانات. | حماية النظام من النقرات المزدوجة وتكرار الحزم الشبكية. | Robustness / Idempotency | Critical |
| **`AC-ADM04-12`** | SC-ADM-04, BR-11 | توثيق بيانات المراجع والملاحظات والوقت بدقة | تنفيذ عملية الاعتماد بنجاح | تسجيل `ReviewerId`, `DecidedAtUtc`, والملاحظات في سجل القرار الإداري وسجل التدقيق. | إمكانية المساءلة والتحقق الرقابي المستقبلي. | Audit / Traceability | High |
| **`AC-ADM04-13`** | SC-ADM-04, BR-12 | إطلاق إشعار اعتماد الهوية فقط بعد اكتمال الترقية | اكتمال الترقية بنجاح وإغلاق القضية | إرسال إشعار للمستخدم ينص بوضوح على "اعتماد الهوية الثبوتية بنجاح" دون الإيحاء باعتماد الحساب كلياً. | تجربة مستخدم واضحة وعدم التضليل التشغيلي. | Integration / Comm | High |
| **`AC-ADM04-14`** | SC-ADM-04 | تسجيل حالة الفشل وجدولة إعادة المحاولة الآمنة | فشل ترقية السجل الرسمي بسبب عطل مؤقت في الشبكة | تسجيل حالة القرار كـ `PromotionFailed` وتفعيل عامل إعادة المحاولة التلقائي. | استقرار المنظومة والتعافي الذاتي من الأعطال المؤقتة. | Resilience / Worker | Critical |
| **`AC-ADM04-15`** | SC-ADM-04 | دعم الترقية لكافة فئات الحسابات الخمسة المعتمدة | تنفيذ اعتماد الهوية لحساب فرد، منشأة، سائق، مكتب، أو شركة | ترقية الملف التخصصي المناظر حصراً بنمط (1:1 Direct Mapping) وفق `AD-027`. | شمولية الترقية لجميع أنواع الحسابات دون وسائط ملغاة. | Functional / Domain | Critical |
| **`AC-ADM04-16`** | SC-ADM-04 | ثبات وحصانة لقطة التوثيق التاريخية من التعديل | اكتمال الترقية الرسمية | بقاء `VerificationSnapshot` ومستنداتها ثابتة ومجمدة في قاعدة البيانات دون أي تعديل. | صون السجل التاريخي للقطات التوثيق. | Architecture / Immutability | Critical |
| **`AC-ADM04-17`** | SC-ADM-04 | ترقية حالات وثائق الملف الشخصي إلى Approved | اكتمال الترقية بنجاح | تحديث حالات السجلات المقابلة في `profile_documents` إلى `Approved`. | اتساق حالات الوثائق في قاعدة البيانات. | Domain / State | High |
| **`AC-ADM04-18`** | SC-ADM-04 | حظر وصول المستخدمين غير المصرح لهم لواجهة الاعتماد | استدعاء نقطة الاعتماد بتوكن مستخدم عادي أو مجهول | رفض الطلب فوراً برمز `401 Unauthorized` أو `403 Forbidden`. | إحكام أمن بوابات الحوكمة الإدارية. | Security / RBAC | Critical |
| **`AC-ADM04-19`** | SC-ADM-04 | التعافي الآمن بعد إعادة تشغيل النظام المفاجئة | انقطاع الكهرباء أو إعادة تشغيل الخادم أثناء الترقية | استعادة حالة العملية عند بدء التشغيل وإكمال الترقية دون ترك سجلات معلقة أو مفقودة. | صون النزاهة في حالات الكوارث والانقطاعات. | Resilience / Crash | Critical |
| **`AC-ADM04-20`** | SC-ADM-04 | عزل ملكية البيانات بين Administration و UserManagement | تنفيذ دورة الاعتماد بالكامل | عدم تخزين أي بيانات شخصية رسمية داخل جداول الإدارة، وحصرها في UserManagement. | الامتثال الصارم لـ AD-014. | Architecture / Boundary | Critical |

---

## 16. سيناريوهات الاختبار وحالات الفشل المتوقعة (Test & Failure Scenarios)

1. **اختبار الترقية الذرية الناجحة للتسجيل الأولي (`Initial Promotion Test`):**  
   حساب سائق جديد بحالة `Unverified` ولديه لقطة موثقة ومستندات مقبولة -> استدعاء اعتماد الهوية -> التحقق من تحول `VerificationStatus` إلى `Approved` و `VerifiedVersion = 1` و `RequestStatus = Approved` و `CaseStatus = Completed`.
2. **اختبار الحفاظ على البيانات السابقة عند فشل التحديث (`Update Failure Isolation Test`):**  
   مستخدم معتمد سلفاً (`Approved, Version = 2`) قدم تحديثاً لهويته، وتمت محاكاة خطأ استثناء قاعدة بيانات أثناء الترقية -> التحقق من أن بياناته الرسمية لا تزال `Version = 2` وحالته `Approved`، ولم تتأثر مسودته أو هويته المعتمدة السابقة بأي ضرر.
3. **اختبار محاولة الاعتماد بحجز منتهٍ (`Expired Claim Rejection Test`):**  
   محاكاة انقضاء مهلة الـ 30 دقيقة للحجز ثم إرسال طلب اعتماد الهوية -> التحقق من إرجاع `409 Conflict` وعدم تنفيذ أي ترقية في قاعدة البيانات.
4. **اختبار منع التكرار للطلبات المتزامنة (`Concurrency Double-Click Test`):**  
   إرسال طلبي اعتماد متزامنين لنفس القضية في نفس الملي ثانية -> التحقق من نجاح معاملة واحدة وتجاوب الطلب الثاني بأمان دون تكرار زيادة `VerifiedVersion`.
5. **اختبار تعافي العامل الخلفي بعد الفشل المؤقت (`Worker Retry Recovery Test`):**  
   تسجيل قرار بحالة `PromotionFailed`، ثم تشغيل `PromotionRetryWorker` -> التحقق من التقاط القضية بنجاح، وإتمام الترقية الذرية، وتحويل الحالة إلى `Completed`.

---

## 17. الأسئلة المفتوحة (Open Questions)

1. **حسم القرار المعماري `AD-030`:**  
   المفاضلة بين الاعتماد البرمجي المباشر داخل نفس العملية (In-Process Call مع إدارة حدود المعاملة) مقابل نمط صندوق الإرسال غير المتزامن (Transactional Outbox)؛ وسيتم البت فيه بقرار مستقل بعد مراجعة المستخدم.
2. **حدود إعادة المحاولة القصوى (`Max Retry Policy`):**  
   تحديد العدد الأقصى لإعادة المحاولات التلقائية عند فشل الترقية (مثلاً: 5 محاولات عبر Exponential Backoff) قبل وسم القضية رسمياً كـ `ManualInterventionRequired` في لوحة المشرفين.

---

## 18. مراجعة الاتساق المعماري والتكاملي (Architectural Alignment)

1. **الاتساق التام مع `SC-ADM-01` و `SC-ADM-02` و `SC-ADM-03`:**  
   يمثل هذا السيناريو تتويجاً منطقياً لسلسلة المراجعة؛ فلا اعتماد بدون طابور (`SC-ADM-01`)، وقفل تزامني (`SC-ADM-02`)، وتدقيق حبيبي مكتمل للوثائق (`SC-ADM-03`).
2. **الاتساق الصارم مع `AD-013` (فصل المسودة عن الملف الرسمي):**  
   تطبيق نمط الترقية الذرية (Option A) للحفاظ التام على حقوق المستخدم المعتمد سلفاً.
3. **الاتساق مع `AD-014` (فصل الرقابة عن ملكية البيانات):**  
   الإدارة تملك القرار وسجل التدقيق، و`UserManagement` تملك البيانات الرسمية وتنفيذ الترقية.
4. **الاتساق مع `AD-027` و `AD-028`:**  
   الترقية تطبق مباشرة على الأنواع الخمسة دون وسائط، وتصون المسودة الواحدة المستمرة للمستخدم طوال دورة حياته.

---
*تم إعداد وتوثيق السيناريو SC-ADM-04 بالكامل كوثيقة معمارية مرجعية معتمدة، وفقاً لكافة القواعد والقرارات المعمارية المعتمدة لمنصة حمولة.*

