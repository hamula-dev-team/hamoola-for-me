# Hamoola — Unified Profile & Vehicle Verification Lifecycle & Review History
## الدليل المعماري الموحد لدورة حياة توثيق السائقين والمركبات وسجل المراجعات الإدارية

**التاريخ:** 23 نوفمبر 2026  
**الحالة:** وثيقة معمارية معتمدة ومحدثة (Approved Architecture Specification)  
**المرجع:** القرارات المعمارية AD-013 وAD-014 وAD-015  
**الموديولات المعنية:** `Identity` ، `UserManagement` ، `TransportResources` ، `Administration` ، `Trips` ، `Communication` ، `BuildingBlocks`

---

## فهرس المحتويات
1. [المقدمة والمبادئ المعمارية الحاكمة والقرارات المعتمدة](#1-المقدمة-والمبادئ-المعمارية-الحاكمة-والقرارات-المعتمدة)
2. [المخطط المعماري الشامل والمسارات المزدوجة المستقلة (Dual Verification Pipelines)](#2-المخطط-المعماري-الشامل-والمسارات-المزدوجة-المستقلة)
3. [نمذجة الدومين الشاملة وعلاقات الكيانات (Domain Modeling & ERD)](#3-نمذجة-الدومين-الشاملة-وعلاقات-الكيانات)
4. [آلات الحالات ومصفوفة أهلية ممارسة النقل التشغيلية (State Machines & Transport Eligibility Matrix)](#4-آلات-الحالات-ومصفوفة-أهلية-ممارسة-النقل-التشغيلية)
5. [مصفوفة حدود الموديولات والعقود التكاملية (Module Boundaries & Decoupled Contracts)](#5-مصفوفة-حدود-الموديولات-والعقود-التكاملية)
6. [التحليل التفصيلي للسيناريوهات التشغيلية وإعادة المراجعة (Operational Scenarios Walkthrough)](#6-التحليل-التفصيلي-للسيناريوهات-التشغيلية-وإعادة-المراجعة)
7. [معمارية سجل المراجعات وتدقيق الوثائق المستقل (Unified Review History & Document-Level Audit)](#7-معمارية-سجل-المراجعات-وتدقيق-الوثائق-المستقل)
8. [عقود واجهات التطبيقات البرمجية الموزعة (Distributed API Contracts & DTOs)](#8-عقود-واجهات-التطبيقات-البرمجية-الموزعة)
9. [تصميم قاعدة البيانات PostgreSQL متعددة المخططات (Multi-Schema Database Design)](#9-تصميم-قاعدة-البيانات-postgresql-متعددة-المخططات)
10. [خارطة طريق تجزئة الميزات وتوزيع المسؤوليات (Feature Roadmap Breakdown)](#10-خارطة-طريق-تجزئة-الميزات-وتوزيع-المسؤوليات)
11. [سجل القرارات المعتمدة والقرارات المتبقية (Architectural Decisions Log)](#11-سجل-القرارات-المعتمدة-والقرارات-المتبقية)

---

## 1. المقدمة والمبادئ المعمارية الحاكمة والقرارات المعتمدة

تهدف هذه الوثيقة إلى تقديم المعمارية الموحدة والشاملة لمنظومة التوثيق والتدقيق الإداري وسجل المراجعات التاريخي في منصة حمولة، متضمنةً الفصل الهيكلي الصارم بين **توثيق الأفراد/المنشآت (User & Driver Verification)** و **توثيق أصول المركبات (Vehicle Asset Verification)**.

### الركائز والقرارات المعمارية المعتمدة:

1. **AD-013 (الفصل التام بين المسودة والملف الرسمي):**
   - يمتلك كل ملف شخصي مسودة تحريرية مستقلة (`UserProfileDraft`).
   - لا يُعدل الملف الرسمي المعتمد مطلقا أثناء قيام المستخدم أو السائق بتعديل بياناته أو رفع وثائق جديدة.
   - لا يتم نقل البيانات إلى السجلات الرسمية إلا بعد صدور موافقة إدارية نهائية عبر ترقية ذرية (Atomic Promotion).

2. **اعتماد سياسة الحساب المعتمد أثناء التحديث (Approved Profile Edit Policy - Option A):**
   - يستمر الحساب المعتمد (`Approved`) في ممارسة عملياته التشغيلية والتجارية كاملة وفق بياناته الرسمية السارية أثناء وجود مسودة تحديث قيد المراجعة الإدارية.
   - لا تؤثر المسودة الجديدة أو رفضها الإداري على سريان الاعتماد السابق.
   - لا تُستخدم بيانات التحديث الجديدة تشغيلياً أو رسمياً إلا بعد اعتمادها الإداري الصريح.
   - تملك الإدارة صلاحية تجميد الحساب (`Suspend`) بقرار إداري مستقل ومسبب عند ثبوت مخالفة أو خطر نظامي، ولا يكون مجرد تقديم مسودة تحديث أو رفضها سبباً تلقائياً للتجميد.

3. **AD-014 (فصل الرقابة الإدارية عن ملكية البيانات):**
   - موديول `UserManagement` يملك بيانات المستخدمين والملفات الشخصية ومسودات السائقين ولقطاتهم.
   - موديول `TransportResources` يملك أصول المركبات، رخص السير (الاستمارة)، الفحص الدوري، وثائق التأمين، وحالات ربط السائق بالمركبة.
   - موديول `Administration` يملك حصراً طوابير المراجعة، تسجيل قرارات المدققين، وتاريخ المراجعات، ولا يملك جداول السائقين أو المركبات.
   - يتم تبادل البيانات والقرارات عبر عقود مجردة (Decoupled Contracts) وأحداث تكامل (Integration Events) في `BuildingBlocks` مدعومة بنمط الـ Transactional Outbox.

4. **AD-015 (الفصل الصارم لتوثيق السائق عن توثيق المركبة):**
   - توثيق السائق (`Driver Verification`) عملية دومين مستقلة يملكها `UserManagement`.
   - توثيق المركبة (`Vehicle Verification`) عملية دومين مستقلة يملكها `TransportResources`.
   - لكل منهما مسوداته، ولقطاته المجمدة (Snapshots)، وسجل مراجعاته، وقراراته الإدارية المستقلة في `Administration`.

5. **قاعدة الأهلية الثلاثية لممارسة النقل (Triple-Lock Transport Rule):**
   - لا يُسمح لأي سائق بممارسة أي عملية نقل على مركبة إلا بتحقق ثلاثة شروط مجتمعة:
     1. السائق معتمد رسمياً (`DriverApproved`).
     2. المركبة معتمدة رسمياً (`VehicleApproved`).
     3. وجود ارتباط نشط وصالح وموثق بين السائق والمركبة (`ValidActiveAssignment`).
   - اعتماد السائق لا يعني تلقائياً اعتماد مركبته، واعتماد المركبة لا يعني تلقائياً اعتماد سائقها.

---

## 2. المخطط المعماري الشامل والمسارات المزدوجة المستقلة

يوضح المخطط التالي استقلالية مسار السائق ومسار المركبة وتكاملهما الإداري، ونقطة التقائهما في موديول الرحلات (`Trips`):

```mermaid
flowchart TD
    %% Styling
    classDef idStyle fill:#e3f2fd,stroke:#1565c0,stroke-width:2px;
    classDef umStyle fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    classDef trStyle fill:#e0f2f1,stroke:#00695c,stroke-width:2px;
    classDef adminStyle fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef tripsStyle fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px;
    classDef gateStyle fill:#ffebee,stroke:#c62828,stroke-width:2px;

    subgraph ModIdentity ["1. الهوية Identity"]
        A[تسجيل الحساب وتأكيد الهاتف OTP]:::idStyle
    end

    subgraph ModUserManagement ["2. موديول السائقين UserManagement"]
        A --> B[مسودة السائق Driver Draft]:::umStyle
        B --> C[رفع الهوية والرخصة والبيانات المهنية]:::umStyle
        C -->|Submit Driver| D[لقطة السائق Driver Snapshot]:::umStyle
        D -->|Event: DriverSubmitted| Q1[طابور فحص السائقين]:::adminStyle
    end

    subgraph ModTransportResources ["3. موديول المركبات TransportResources"]
        V1[تسجيل أصل المركبة مسودة Vehicle Draft]:::trStyle
        V1 --> V2[رفع الاستمارة والتأمين والفحص والتفويض]:::trStyle
        V2 -->|Submit Vehicle| V3[لقطة المركبة Vehicle Snapshot]:::trStyle
        V3 -->|Event: VehicleSubmitted| Q2[طابور فحص المركبات]:::adminStyle
    end

    subgraph ModAdministration ["4. موديول الإدارة والرقابة Administration"]
        Q1 --> R1[فحص وثائق السائق وثيقة بوثيقة]:::adminStyle
        R1 --> D1{قرار السائق}:::adminStyle
        D1 -- قبول --> AD1[اعتماد السائق Driver Approved]:::adminStyle
        D1 -- رفض --> RD1[رفض السائق مع الملاحظات]:::adminStyle

        Q2 --> R2[فحص وثائق المركبة وثيقة بوثيقة]:::adminStyle
        R2 --> D2{قرار المركبة}:::adminStyle
        D2 -- قبول --> AV2[اعتماد المركبة Vehicle Approved]:::adminStyle
        D2 -- رفض --> RV2[رفض المركبة مع الملاحظات]:::adminStyle

        AD1 -->|Event: DriverApproved| P1[ترقية ملف السائق الرسمي]:::umStyle
        RD1 -->|Event: DriverRejected| F1[فتح مسودة السائق ActionRequired]:::umStyle

        AV2 -->|Event: VehicleApproved| P2[ترقية أصل المركبة الرسمي]:::trStyle
        RV2 -->|Event: VehicleRejected| F2[فتح مسودة المركبة ActionRequired]:::trStyle
    end

    subgraph ModAssignment ["5. ربط السائق بالمركبة Driver-Vehicle Assignment"]
        P1 -.-> ASSIGN[إنشاء وثيقة تفويض أو ربط سارية]:::trStyle
        P2 -.-> ASSIGN
        ASSIGN --> ACTIVE_LINK[ربط نشط وصالح Active Link]:::trStyle
    end

    subgraph ModTrips ["6. موديول الرحلات والنقل Trips"]
        REQ[طلب شحنة أو رحلة نقل جديدة]:::tripsStyle --> GATE{بوابة الأهلية الثلاثية<br/>Triple-Lock Check}:::gateStyle
        P1 --> GATE
        P2 --> GATE
        ACTIVE_LINK --> GATE
        
        GATE -- "سائق معتمد + مركبة معتمدة + ربط ساري" --> ALLOW[السماح بالرحلة وتخصيص الشحنة]:::tripsStyle
        GATE -- "نقص أي شرط من الثلاثة" --> BLOCK[منع السائق والمركبة من العمل]:::gateStyle
    end
```

---

## 3. نمذجة الدومين الشاملة وعلاقات الكيانات

تمت نمذجة الكيانات في نطاقات دومين واضحة ومنفصلة فيزيائياً وعقدياً:

```mermaid
erDiagram
    %% UserManagement Domain
    UserProfile ||--o| UserProfileDraft : "has editable draft"
    UserProfile ||--o| DriverProfile : "specialized as driver"
    DriverProfile ||--o{ DriverVerificationSnapshot : "generates immutable snapshots"

    %% TransportResources Domain
    Vehicle ||--o| VehicleDraft : "has editable draft"
    Vehicle ||--o{ VehicleVerificationSnapshot : "generates immutable snapshots"
    Vehicle ||--o{ VehicleDocument : "owns official documents"
    Vehicle ||--o{ DriverVehicleAssignment : "assigned to drivers"

    %% Administration Domain
    VerificationCase ||--o{ VerificationCycle : "manages review attempts"
    VerificationCycle ||--o{ DocumentReviewRecord : "contains granular item decisions"

    UserProfile {
        uuid Id PK
        uuid IdentityUserId UK
        string FullName
        int AccountType
        int VerificationStatus
        datetime ApprovedAt
    }

    UserProfileDraft {
        uuid Id PK
        uuid UserProfileId FK
        int DraftStatus
        jsonb IdentityData
        jsonb DriverData
        jsonb DocumentsPayload
        int EditVersion
    }

    DriverProfile {
        uuid Id PK
        uuid UserProfileId FK
        string DriverLicenseNumber
        datetime LicenseExpiryDate
        int DriverVerificationStatus
    }

    DriverVerificationSnapshot {
        uuid Id PK
        uuid DriverProfileId FK
        string FullName
        jsonb DriverDataJson
        jsonb DocumentsJson
        string SnapshotSha256
        datetime CapturedAt
    }

    Vehicle {
        uuid Id PK
        string PlateNumber
        string VinNumber
        int VehicleType
        int OwnershipType
        uuid OwnerId
        int VerificationStatus
        int OperationalStatus
    }

    VehicleDraft {
        uuid Id PK
        uuid VehicleId FK
        int DraftStatus
        jsonb TechnicalData
        jsonb RegistrationData
        jsonb DocumentsPayload
        int EditVersion
    }

    VehicleVerificationSnapshot {
        uuid Id PK
        uuid VehicleId FK
        string PlateNumber
        jsonb VehicleDataJson
        jsonb DocumentsJson
        string SnapshotSha256
        datetime CapturedAt
    }

    DriverVehicleAssignment {
        uuid Id PK
        uuid DriverId FK
        uuid VehicleId FK
        int AssignmentStatus
        datetime StartDate
        datetime EndDate
        string DelegationDocUrl
        bool IsPrimary
    }

    VerificationCase {
        uuid Id PK
        int TargetType
        uuid TargetEntityId
        int CaseStatus
        int CurrentCycleNumber
    }

    VerificationCycle {
        uuid Id PK
        uuid CaseId FK
        int CycleNumber
        uuid SnapshotId
        uuid AssignedAdminId
        int CycleStatus
        string OverallNotes
        datetime SubmittedAt
        datetime ReviewedAt
    }

    DocumentReviewRecord {
        uuid Id PK
        uuid VerificationCycleId FK
        string DocumentType
        string DocumentFileUrl
        int ReviewStatus
        string RejectionReason
        string AdminComment
    }
```

---

## 4. آلات الحالات ومصفوفة أهلية ممارسة النقل التشغيلية

### 4.1. آلة حالات السائق (`DriverVerificationStatus`)
1. **Unverified:** السائق مسجل حديثاً ولم يقدم وثائقه.
2. **PendingApproval:** تم إرسال مسودة السائق وهي مجمدة قيد الفحص الإداري.
3. **Approved:** الهوية ورخصة القيادة معتمدة رسمياً. (إذا قام السائق بتعديل مسودته لاحقاً، **يبقى حسابه الرسمي Approved** وتستمر صلاحياته السابقة).
4. **Suspended:** تم تجميد السائق بقرار إداري مسبب مستقل.

### 4.2. آلة حالات المركبة (`VehicleVerificationStatus` & `OperationalStatus`)
1. **Unverified:** المركبة مسجلة كمسودة ولم تُرسل للاعتماد.
2. **PendingApproval:** مسودة المركبة ووثائقها قيد الفحص الإداري.
3. **Approved:** وثائق المركبة (الاستمارة، الفحص، التأمين) معتمدة رسمياً ومطابقة للمواصفات.
4. **ExpiredDocuments:** انتهاء صلاحية الفحص أو التأمين أو الاستمارة ينقل المركبة تلقائياً إلى حالة غير صالحة للنقل.
5. **Suspended:** إيقاف المركبة إدارياً أو بلاغ أمني.

### 4.3. آلة حالات ربط السائق بالمركبة (`AssignmentStatus`)
1. **PendingApproval:** طلب تفويض أو ربط ينتظر موافقة المالك أو التحقق الإداري.
2. **Active:** تفويض سارٍ والربط معتمد وصالح.
3. **Expired:** انتهاء فترة التفويض أو العقد.
4. **Revoked:** إلغاء التفويض من قبل مالك المركبة أو السائق أو الإدارة.

---

### 4.4. مصفوفة الأهلية الثلاثية لممارسة عمليات النقل (Transport Eligibility Matrix)

تتحقق خدمة `Trips` من الجدول التالي قبل إتاحة استقبال طلبات الشحن أو الانطلاق في رحلة:

| السائق (`Driver`) | المركبة (`Vehicle`) | حالة الربط (`Assignment`) | وثائق المركبة | القرار التشغيلي في موديول Trips | السبب والأثر الإجرائي |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Approved** | **Approved** | **Active** | سارية | **مسموح بالنقل (ALLOWED)** | الشروط الثلاثة مكتملة بالكامل مع وثائق سارية. |
| **Approved** | **Approved** | **Active** | منتهية (فحص/تأمين) | **ممنوع (BLOCKED)** | تجميد تشغيل المركبة لانتهاء وثيقتها رغم اعتماد السائق وصحة الربط. |
| **Approved** | **Rejected** | None / Active | مرفوضة | **ممنوع (BLOCKED)** | لا يمكن استخدام هذه المركبة، ولكن السائق يستطيع قيادة مركبة أخرى معتمدة. |
| **Approved** | **Pending** | Pending / Active | قيد المراجعة | **ممنوع (BLOCKED)** | لا يُسمح بالنقل حتى صدور قرار اعتماد وثائق المركبة. |
| **Rejected** | **Approved** | Active | سارية | **ممنوع (BLOCKED)** | لا يُسمح للسائق بالقيادة، ولكن يمكن لمالك المركبة تخصيصها لسائق آخر معتمد. |
| **Pending** | **Approved** | Active | سارية | **ممنوع (BLOCKED)** | السائق قيد المراجعة، تُحظر القيادة حتى اعتماد هويته ورخصته. |
| **Approved** | **Approved** | **Expired / Revoked** | سارية | **ممنوع (BLOCKED)** | المركبة والسائق معتمدان، لكن لا يوجد تفويض قانوني سارٍ يربطهما. |
| **Approved** | **Approved** | **None** | سارية | **ممنوع (BLOCKED)** | السائق غير مرتبط بأي مركبة، يقتصر نشاطه على تصفح التطبيق حتى ربط مركبة. |
| **Suspended** | **Approved** | Active | سارية | **ممنوع (BLOCKED)** | السائق موقوف إدارياً بقرار مستقل، تُحظر جميع عملياته. |

> [!IMPORTANT]
> **قاعدة الاستقلال القطعي:** اعتماد السائق لا يعني إطلاقاً اعتماد مركبته، واعتماد المركبة لا يعني إطلاقاً اعتماد سائقها. كل منهما يملك مساراً ووثائق وشهادات صلاحية منفصلة تماماً.

---

## 5. مصفوفة حدود الموديولات والعقود التكاملية

| الموديول | نطاق المسؤولية الحصري (Scope & Ownership) | ما لا يملكه الموديول (Strict Non-Responsibilities) |
| :--- | :--- | :--- |
| **Identity** | إدارة الحساب، أرقام الهواتف، التوثيق الثنائي OTP، الجلسات ورموز JWT. | لا يملك بيانات الملف الشخصي، ولا التراخيص، ولا المركبات. |
| **UserManagement** | إدارة الملفات الشخصية للأفراد والتجار ومكاتب النقل والسائقين، مسودات السائقين، لقطات السائقين، رخص القيادة. | **لا يملك أي بيانات أو وثائق تخص أصول المركبات**، ولا يدير طابور المراجعة الإداري. |
| **TransportResources** | ملكية أصول المركبات، أنواعها، لوحاتها، رخص السير (الاستمارة)، الفحص الدوري، التأمين، مسودات المركبات، لقطات المركبات، وعلاقات تفويض وربط السائقين بالمركبات. | لا يملك ملفات السائقين الشخصية أو رخص قيادتهم، ولا يملك طابور الفحص الإداري. |
| **Administration** | إدارة طوابير الفحص والتدقيق (Verification Queues)، قفل الطلبات، تسجيل قرارات المراجعين، تدقيق الوثائق وثيقة بوثيقة، تاريخ المراجعات. | **لا يملك بيانات السائقين أو المركبات الأصلية**، ويتعامل فقط مع لقطات مجمدة (Snapshots) معزولة. |
| **Trips** | إدارة الشحنات والرحلات، وإجراء التحقق الأمني والإجرائي قبل الرحلة عبر **بوابة الأهلية الثلاثية**. | لا يقوم بمراجعة الوثائق أو التوثيق، بل يستعلم فقط عن حالة الاعتماد النهائي وسريان الربط. |
| **Communication** | إرسال الإشعارات والرسائل النصية والتنبيهات الموجهة للسائقين والمالكين والمشرفين. | لا يتدخل في منطق الأعمال أو اتخاذ القرارات. |

### 5.1. واجهات العقود المجردة في `BuildingBlocks`

```csharp
namespace Hamoola.BuildingBlocks.Contracts.TransportResources;

// عقد استعلام موديول الرحلات عن أهلية السائق والمركبة
public interface ITransportEligibilityQueries
{
    Task<TransportEligibilityResultDto> CheckEligibilityAsync(Guid driverId, Guid vehicleId, CancellationToken ct = default);
}

public record TransportEligibilityResultDto(
    bool IsAllowedToTransport,
    bool IsDriverApproved,
    bool IsVehicleApproved,
    bool HasActiveAssignment,
    string? BlockReason
);
```

```csharp
namespace Hamoola.BuildingBlocks.Contracts.Events;

// أحداث توثيق السائق المستقلة
public record DriverVerificationSubmittedIntegrationEvent(
    Guid EventId,
    Guid DriverId,
    Guid SnapshotId,
    int CycleNumber,
    DateTime SubmittedAtUtc
) : IIntegrationEvent;

public record DriverVerificationDecisionIntegrationEvent(
    Guid EventId,
    Guid DriverId,
    Guid SnapshotId,
    Guid CycleId,
    int Decision, // 1 = Approved, 2 = Rejected
    Guid ReviewerAdminId,
    string? OverallNotes,
    List<DocumentDecisionVo> DocumentDecisions,
    DateTime ReviewedAtUtc
) : IIntegrationEvent;

// أحداث توثيق المركبة المستقلة
public record VehicleVerificationSubmittedIntegrationEvent(
    Guid EventId,
    Guid VehicleId,
    Guid SnapshotId,
    string PlateNumber,
    int CycleNumber,
    DateTime SubmittedAtUtc
) : IIntegrationEvent;

public record VehicleVerificationDecisionIntegrationEvent(
    Guid EventId,
    Guid VehicleId,
    Guid SnapshotId,
    Guid CycleId,
    int Decision, // 1 = Approved, 2 = Rejected
    Guid ReviewerAdminId,
    string? OverallNotes,
    List<DocumentDecisionVo> DocumentDecisions,
    DateTime ReviewedAtUtc
) : IIntegrationEvent;

// أحداث تفويض وربط السائق بالمركبة
public record DriverVehicleAssignedIntegrationEvent(
    Guid EventId,
    Guid AssignmentId,
    Guid DriverId,
    Guid VehicleId,
    DateTime StartDateUtc,
    DateTime? EndDateUtc
) : IIntegrationEvent;
```

---

## 6. التحليل التفصيلي للسيناريوهات التشغيلية وإعادة المراجعة

### السيناريو 1: رفض وثيقة السائق مع بقاء المركبة معتمدة
* **الحالة:** سائق قدم هويته ورخصة قيادته ومركبته للمراجعة.
* **إجراء الإدارة:**
  - مراجعة المركبة: الاستمارة والفحص والتأمين سليمة ومطابقة -> صدور قرار `Vehicle Approved`.
  - مراجعة السائق: صورة رخصة القيادة غير واضحة -> صدور قرار `Driver Rejected` (السبب: `BlurryUnreadable`).
* **الأثر التشغيلي:**
  - أصل المركبة في `TransportResources` يصبح **معتمداً رسمياً (`Approved`)**.
  - ملف السائق في `UserManagement` يظل غير معتمد وتعود مسودته لحالة `ActionRequired`.
  - موديول `Trips`: يُحظر على السائق قيادة المركبة حتى تصحيح رخصته واعتمادها.
  - يستطيع مالك المركبة تفويض سائق آخر معتمد لقيادتها فوراً دون انتظار تصحيح السائق الأول.

### السيناريو 2: رفض وثيقة المركبة مع بقاء السائق معتمداً
* **الحالة:** سائق معتمد رسمياً (`Driver Approved`) قام بشراء شاحنة جديدة وقدم أوراقها للمراجعة، فتبين أن وثيقة التأمين منتهية الصلاحية.
* **إجراء الإدارة:** رفض وثيقة تأمين المركبة (`Vehicle Rejected`).
* **الأثر التشغيلي:**
  - يظل السائق **معتمداً رسمياً 100% في `UserManagement`** ولا يتأثر اعتماده إطلاقاً.
  - مسودة المركبة فقط في `TransportResources` تعود إلى `ActionRequired`.
  - موديول `Trips`: يُمنع السائق من قيادة هذه المركبة المعينة، ولكنه يظل مؤهلاً تماماً لقيادة أي مركبة أخرى معتمدة يملك تفويضاً عليها.

### السيناريو 3: تحديث وثيقة المركبة دون إعادة مراجعة السائق
* **الحالة:** انتهى الفحص الدوري السنوي لشاحنة معتمدة، فقام مالكها بإجراء الفحص ورفع وثيقة الفحص الجديدة في مسودة المركبة وأرسلها.
* **إجراء الإدارة:** يظهر الطلب في **طابور مراجعة المركبات حصراً**.
* **سلوك النظام:**
  - المراجع الإداري يفحص وثيقة الفحص الدوري الجديدة فقط.
  - لا يتم فتح أو فحص ملف السائق أو رخصته، ولا يُشغل السائق أو إدارته بهذا التحديث.
  - عند موافقة المشرف على الفحص، تُحدث وثيقة المركبة وتستعيد صلاحيتها التشغيلية فوراً.

### السيناريو 4: تحديث بيانات السائق دون إعادة مراجعة المركبة
* **الحالة:** قام سائق معتمد بتجديد رخصة قيادته لدى إدارة المرور، ففتح مسودة ملفه الشخصي في `UserManagement` ورفع صورة الرخصة المجددة.
* **إجراء الإدارة:** يظهر الطلب في **طابور مراجعة السائقين حصراً**.
* **سلوك النظام:**
  - يستمر السائق في القيادة برخصته السابقة حتى تاريخ انتهائها الفعلي (تطبيقاً لقرار Option A).
  - لا يتم المساس ببيانات المركبة أو إعادة فحصها إطلاقاً.
  - يفحص المشرف الرخصة الجديدة ويعتمدها، فتتم ترقيتها إلى ملف السائق الرسمي بسلاسة.

### السيناريو 5: تغيير السائق المرتبط بمركبة معتمدة
* **الحالة:** شركة نقل تمتلك شاحنة معتمدة، وقررت نقل السائق (أ) إلى خط آخر وتعيين السائق المعتمد (ب) لقيادة الشاحنة.
* **إجراء النظام في `TransportResources`:**
  - إلغاء الربط السابق (`Revoke Assignment`) للسائق (أ).
  - إنشاء ربط جديد (`Create Assignment`) للسائق (ب) وتحديد مدة وتفويض القيادة.
* **الأثر:**
  - لا يتطلب ذلك أي إعادة فحص إداري لوثائق المركبة (المركبة معتمدة مسبقاً، والسائق ب معتمد مسبقاً).
  - بمجرد اكتمال الربط النشط، تسمح بوابة `Trips` فوراً للسائق (ب) ببدء الرحلات على هذه المركبة.

### السيناريو 6: ربط سائق معتمد بمركبة أخرى معتمدة
* **الحالة:** سائق مستقل معتمد يملك سيارة نقل خفيف معتمدة، تعاقد مع مكتب نقل لقيادة شاحنة ثقيلة معتمدة تابعة للمكتب.
* **إجراء النظام:** يتم تسجيل تفويض قيادة بين السائق والشاحنة الثقيلة في `TransportResources`.
* **الأثر:** يصبح السائق مؤهلاً لقيادة كلتا المركبتين وفق التكليفات والرحلات، دون الحاجة لأي مراجعة توثيق جديدة.

### السيناريو 7: انتهاء صلاحية وثيقة المركبة بعد اعتمادها
* **الحالة:** مركبة معتمدة وسائقها معتمد، ولكن انتهت صلاحية التأمين في 2026-11-23.
* **سلوك النظام الآلي:**
  - خدمة الفحص المجدول (`DocumentExpiryWorker`) في `TransportResources` ترصد انتهاء التأمين.
  - تتحول حالة المركبة إلى `ExpiredDocuments`.
  - بوابة `Trips` تقوم فوراً بـ **حظر (BLOCK)** أي رحلات جديدة على هذه المركبة، مع إرسال إشعار للمالك لتجديد التأمين.
  - يظل ملف السائق الشخصي معتمداً وغير متأثر.

---

## 7. معمارية سجل المراجعات وتدقيق الوثائق المستقل

لتحقيق الفصل التام، تدير المنظومة سجلي مراجعات مستقلين تماماً في موديول `Administration`:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   Administration Module (Review Queues)                │
├───────────────────────────────────┬────────────────────────────────────┤
│   1. Driver Verification Queue    │    2. Vehicle Verification Queue   │
├───────────────────────────────────┼────────────────────────────────────┤
│ - CaseType: Driver                │ - CaseType: Vehicle                │
│ - TargetId: DriverProfileId       │ - TargetId: VehicleId              │
│ - Snapshot: DriverSnapshotJson    │ - Snapshot: VehicleSnapshotJson    │
│ - Documents:                      │ - Documents:                       │
│    * National Identity            │    * Vehicle Registration (Istimara)│
│    * Driver License               │    * Periodic Inspection (Fahas)   │
│    * Criminal Record Certificate  │    * Comprehensive Insurance       │
│    * Professional Card            │    * Operation Card (Naql)         │
│ - Cycles: Cycle 1, 2, 3...        │ - Cycles: Cycle 1, 2, 3...         │
└───────────────────────────────────┴────────────────────────────────────┘
```

### معايير عدم التكرار غير الضروري في المراجعات اللاحقة:
1. **تثبيت الوثائق المقبولة:** إذا كانت الدورة الأولى قد انتهت بقبول الهوية الوطنية ورفض الرخصة، فإن الدورة الثانية تُبرز للمشرف أن الهوية مقبولة سلفاً مع قفلها، ويُطلب منه فحص الوثيقة المستهدفة بالتعديل فقط.
2. **سجل المقارنة البصري (Side-by-Side Diff):** توفير إمكانية مقارنة الوثيقة المرفوضة سابقاً مع الوثيقة الجديدة المرفوعة لتسريع التحقق والتأكد من تلافي سبب الرفض السابق.
3. **الحفاظ على تاريخ كل دورة:** كل قرار يرتبط بلقطة رقمية محددة برقم هاش SHA-256، ولا تُحذف أي دورة سابقة.

---

## 8. عقود واجهات التطبيقات البرمجية الموزعة (API Contracts & DTOs)

### 8.1. واجهات السائقين في `UserManagement` (`/api/user-management/`)
* `GET /api/user-management/driver-profile/me/draft` : قراءة مسودة السائق ووثائقه الحالية.
* `PUT /api/user-management/driver-profile/me/draft` : حفظ وتعديل بيانات السائق ورفع رخصته.
* `POST /api/user-management/driver-profile/me/draft/submit` : تجميد المسودة وإنشاء اللقطة وإرسالها لطابور السائقين.

### 8.2. واجهات المركبات في `TransportResources` (`/api/transport-resources/`)
* `GET /api/transport-resources/vehicles/my-vehicles` : استعراض مركبات المستخدم/المكتب مع حالتها التشغيلية.
* `POST /api/transport-resources/vehicles` : تسجيل مركبة جديدة وإنشاء مسودتها الأولى.
* `GET /api/transport-resources/vehicles/{id}/draft` : قراءة مسودة المركبة ووثائقها (استمارة، تأمين، فحص).
* `PUT /api/transport-resources/vehicles/{id}/draft` : تعديل مسودة المركبة ورفع الوثائق المجددة.
* `POST /api/transport-resources/vehicles/{id}/draft/submit` : إرسال مسودة المركبة لطابور فحص المركبات.
* `POST /api/transport-resources/vehicles/{id}/assign-driver` : تكليف سائق معتمد بقيادة المركبة ورفع التفويض.

### 8.3. واجهات المراجعة الإدارية في `Administration` (`/api/administration/`)

#### أ. طابور مراجعة السائقين
* `GET /api/administration/verifications/drivers/queue`
* `POST /api/administration/verifications/drivers/{cycleId}/claim`
* `POST /api/administration/verifications/drivers/{cycleId}/decision` (قبول/رفض بيانات ورخص السائق)

#### ب. طابور مراجعة المركبات
* `GET /api/administration/verifications/vehicles/queue`
* `POST /api/administration/verifications/vehicles/{cycleId}/claim`
* `POST /api/administration/verifications/vehicles/{cycleId}/decision` (قبول/رفض استمارة وتأمين وفحص المركبة)

---

## 9. تصميم قاعدة البيانات PostgreSQL متعددة المخططات

```sql
-- ============================================================================
-- Schema: user_management (Driver & Profiles Data)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_management.driver_profile_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_profile_id UUID NOT NULL REFERENCES user_management.driver_profiles(id) ON DELETE CASCADE,
    draft_status INT NOT NULL DEFAULT 1, -- 1: Editing, 2: ReadyToSubmit, 3: SubmittedLocked, 4: ActionRequired
    driver_license_number VARCHAR(50) NULL,
    license_expiry_date DATE NULL,
    documents_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
    rejection_feedback_summary TEXT NULL,
    edit_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    xmin XID
);

CREATE TABLE IF NOT EXISTS user_management.driver_verification_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_profile_id UUID NOT NULL,
    full_name VARCHAR(250) NOT NULL,
    driver_data_json JSONB NOT NULL,
    documents_json JSONB NOT NULL,
    snapshot_sha256 VARCHAR(64) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Schema: transport_resources (Vehicles, Documents & Assignments)
-- ============================================================================

CREATE TABLE IF NOT EXISTS transport_resources.vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plate_number VARCHAR(20) NOT NULL UNIQUE,
    vin_number VARCHAR(50) NOT NULL UNIQUE,
    vehicle_type INT NOT NULL,
    ownership_type INT NOT NULL, -- 1: IndividualOwned, 2: CompanyOwned, 3: Leased
    owner_id UUID NOT NULL,
    verification_status INT NOT NULL DEFAULT 1, -- 1: Unverified, 2: PendingApproval, 3: Approved, 4: Rejected, 5: ExpiredDocuments
    operational_status INT NOT NULL DEFAULT 1, -- 1: Available, 2: InTrip, 3: Maintenance, 4: Decommissioned
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    xmin XID
);

CREATE TABLE IF NOT EXISTS transport_resources.vehicle_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES transport_resources.vehicles(id) ON DELETE CASCADE,
    draft_status INT NOT NULL DEFAULT 1, -- 1: Editing, 2: ReadyToSubmit, 3: SubmittedLocked, 4: ActionRequired
    plate_number VARCHAR(20) NOT NULL,
    vin_number VARCHAR(50) NOT NULL,
    vehicle_specs JSONB NULL,
    documents_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
    rejection_feedback_summary TEXT NULL,
    edit_version INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    xmin XID
);

CREATE TABLE IF NOT EXISTS transport_resources.vehicle_verification_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES transport_resources.vehicles(id) ON DELETE RESTRICT,
    plate_number VARCHAR(20) NOT NULL,
    vehicle_data_json JSONB NOT NULL,
    documents_json JSONB NOT NULL,
    snapshot_sha256 VARCHAR(64) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transport_resources.driver_vehicle_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL,
    vehicle_id UUID NOT NULL REFERENCES transport_resources.vehicles(id) ON DELETE CASCADE,
    assignment_status INT NOT NULL DEFAULT 1, -- 1: PendingApproval, 2: Active, 3: Expired, 4: Revoked
    start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_date TIMESTAMPTZ NULL,
    delegation_doc_url TEXT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_driver_vehicle 
ON transport_resources.driver_vehicle_assignments(driver_id, vehicle_id, assignment_status);

-- ============================================================================
-- Schema: administration (Unified Verification Cases & Granular Cycles)
-- ============================================================================

CREATE TABLE IF NOT EXISTS administration.verification_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type INT NOT NULL, -- 1: DriverProfile, 2: VehicleAsset, 3: CommercialProfile
    target_id UUID NOT NULL,
    case_status INT NOT NULL DEFAULT 1, -- 1: Open, 2: InReview, 3: Approved, 4: RejectedWaitingAction, 5: Closed
    current_cycle_number INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_cases_target 
ON administration.verification_cases(target_type, target_id);

CREATE TABLE IF NOT EXISTS administration.verification_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES administration.verification_cases(id) ON DELETE CASCADE,
    cycle_number INT NOT NULL,
    snapshot_id UUID NOT NULL,
    assigned_admin_id UUID NULL,
    cycle_status INT NOT NULL DEFAULT 1, -- 1: Submitted, 2: UnderReview, 3: Approved, 4: Rejected, 5: Superceded
    overall_notes TEXT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ NULL,
    xmin XID
);

CREATE TABLE IF NOT EXISTS administration.document_review_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    verification_cycle_id UUID NOT NULL REFERENCES administration.verification_cycles(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL,
    document_file_url TEXT NOT NULL,
    review_status INT NOT NULL DEFAULT 1, -- 1: Pending, 2: Accepted, 3: Rejected
    rejection_reason VARCHAR(100) NULL,
    admin_comment TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 10. خارطة طريق تجزئة الميزات وتوزيع المسؤوليات

وفقاً لمبدأ تسليم الميزات المنضبط (Feature-by-Feature Delivery)، تم تحديد نطاق كل ميزة ومسؤوليتها بدقة متناهية عبر الموديولات:

```mermaid
flowchart TD
    subgraph TrackA ["المسار الأول: توثيق الملفات الشخصية والسائقين (UserManagement & Administration)"]
        F11["Feature 1.1: Draft Profile Management<br/>(UserManagement Only)"] --> F12["Feature 1.2: Profile & Driver Snapshot Engine<br/>(UserManagement & BuildingBlocks)"]
        F12 --> F13["Feature 1.3: Admin Profile & Driver Review Queue<br/>(Administration Only)"]
        F13 --> F14["Feature 1.4: Atomic Promotion & Outbox Integration<br/>(UserManagement & Administration)"]
    end

    subgraph TrackB ["المسار الثاني: توثيق أصول المركبات والربط (TransportResources & Trips)"]
        F21["Feature 2.1: Vehicle Resource & Draft Engine<br/>(TransportResources Only)"] --> F22["Feature 2.2: Vehicle Snapshot & Submission<br/>(TransportResources & BuildingBlocks)"]
        F22 --> F23["Feature 2.3: Admin Vehicle Review Queue<br/>(Administration Only)"]
        F23 --> F24["Feature 2.4: Vehicle Atomic Promotion & Driver Assignment<br/>(TransportResources & Trips Pre-Flight)"]
    end

    TrackA -.->|Driver Approved| F24
    TrackB -.->|Vehicle Approved| F24
```

### التوزيع الدقيق لمسؤوليات Features 1.1 إلى 1.4:

1. **Feature 1.1: Draft Profile Management (نطاق: `UserManagement` فقط)**
   - إنشاء كيان `UserProfileDraft` وجداوله وواجهاته.
   - دعم أنواع الحسابات: الفرد، التجاري، السائق، المكتب.
   - **حدود صارمة:** لا تتضمن Feature 1.1 أي معالجة لإدارة أو مراجعة أصول المركبات، ولا تكسر واجهات الـ API الحالية لتطبيق Flutter.

2. **Feature 1.2: Snapshot & Submission Engine (نطاق: `UserManagement` و `BuildingBlocks`)**
   - محرك التحقق من الشروط الدنيا للملف الشخصي والسائق.
   - توليد `ProfileVerificationSnapshot` وحساب الهاش SHA-256 وقفل المسودة `SubmittedLocked`.
   - إطلاق أحداث التكامل لطابور الإدارة.

3. **Feature 1.3: Admin Review Queue & History (نطاق: `Administration`)**
   - بناء طابور مراجعة الملفات الشخصية والسائقين.
   - دعم فحص وثائق السائق وثيقة بوثيقة، وقفل الطلبات للمشرفين، وتسجيل أسباب الرفض.

4. **Feature 1.4: Atomic Promotion & Sync (نطاق: `UserManagement` و `Administration` و `Outbox`)**
   - نمط Transactional Outbox لضمان اتساق القرارات الإدارية.
   - معالجة القبول وترقية لقطة السائق إلى السجلات الرسمية.
   - معالجة الرفض وفتح مسودة السائق بحالة `ActionRequired`.

5. **المسار اللاحق (Features 2.1 - 2.4): توثيق المركبات والربط والأهلية التشغيلية:**
   - يُنفذ بالكامل داخل موديول `TransportResources` وبالتكامل مع `Administration` و `Trips` لبوابة الأهلية الثلاثية.

---

## 11. سجل القرارات المعتمدة والقرارات المتبقية

| القرار المعماري | الحالة | الاختيار المعتمد والتوجيه |
| :--- | :--- | :--- |
| **سلوك الحساب المعتمد أثناء التحديث** | **معتمد رسميّاً (Adopted)** | **الخيار (أ):** استمرار عمل الحساب المعتمد وفق بياناته الرسمية دون أي انقطاع، وعدم تأثير المسودة الجديدة أو رفضها على اعتماده السابق. التعليق يكون بقرار إداري مستقل ومسبب فقط. |
| **فصل توثيق السائق عن المركبة** | **معتمد رسميّاً (Adopted)** | **الفصل الصارم:** السائق يتبع `UserManagement`، والمركبة تتبع `TransportResources`، ولكل منهما مسار وتوثيق ومسودة ولقطة وقرار مستقل. |
| **قاعدة السماح بممارسة النقل** | **معتمد رسميّاً (Adopted)** | **الأهلية الثلاثية (Triple-Lock):** سائق معتمد + مركبة معتمدة + ربط وتفويض نشط وصالح. تخلف أي شرط يمنع النقل في `Trips`. |
| **إعادة المراجعة المستهدفة** | **معتمد رسميّاً (Adopted)** | إعادة فحص الوثائق المعدلة فقط، والاحتفاظ بجميع النسخ والدورات السابقة والقرارات التاريخية دون حذف أو تعديل. |

### القرارات التشغيلية المتبقية المطلوب تأكيدها مستقبلاً:
1. **الحد الأقصى لفترة سريان تفويض القيادة بين السائق والمركبة:** هل يُلزم النظام بمدة انتهاء محددة (مثلاً سنة واحدة كحد أقصى) لتجديد التفويض، أم يظل سارياً حتى إلغائه الصريح من المالك؟
2. **فترة الإنذار قبل انتهاء وثائق المركبة (Fahas/Insurance):** متى يبدأ النظام بإشعار المالك باقتراب انتهاء الفحص الدوري أو التأمين (مثلاً قبل 30 يوماً)، وهل تُمنح فترة سماح تشغيلية قبل الحظر التلقائي في موديول الرحلات؟

---
**تم تحديث الوثيقة بالكامل وهي جاهزة لمراجعتك واعتمادك للانتقال للخطوات التالية.**
