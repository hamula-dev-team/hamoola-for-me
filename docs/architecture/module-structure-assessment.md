# تقرير التقييم والمراجعة المعمارية الشاملة لهيكلية موديولات منصة حمولة
## Comprehensive Architectural Module Structure & Capability Assessment

**المشروع:** منصة حمولة للخدمات اللوجستية والنقل (Hamoola Platform)  
**تاريخ التقرير:** 23 نوفمبر 2026  
**الدور المعماري:** استشاري وشريك معماري مستقل (Architecture Partner - `arch-partner`)  
**الحالة:** دراسة معمارية ومقترح رسمي للنقاش والاعتماد (`Proposed - Under Discussion`) — لا توجد أي تغييرات برمجية مطبقة.  
**المستند المستهدف:** `docs/architecture/module-structure-assessment.md`

---

## A. Executive Summary (الملخص التنفيذي)

تتبنى منصة **حمولة (Hamoola)** نمط المونويلث المجزأ المعياري (**Modular Monolith**) باستخدام بيئة عمل `.NET 10`، وقاعدة بيانات `PostgreSQL`، مع عزل النطاقات وفق مبادئ `Clean Architecture` و `Domain-Driven Design (DDD)`.

### 1. ملخص الوضع الراهن الفعلي في المستودع:
- **الموديولات المنفذة برمجياً ومختبرة بالكامل (Active & Fully Implemented):**
  - `Hamoola.Identity` (المصادقة، الجلسات، الأمان، استعادة الحسابات) — schema: `identity`.
  - `Hamoola.UserManagement` (الملفات الشخصية، إجراءات التسجيل، وثائق التحقق) — schema: `user_management`.
  - كلاهما يعمل بتكامل كامل عبر PostgreSQL (منفذ 5434) مع اجتياز 263/263 اختباراً.
- **موديول الإدارة (Partially Implemented / Archived):**
  - `Hamoola.Administration` يمتلك Domain و Application كاملين، وطبقة الـ Persistence تم إنجازها وأرشفتها بأمان من قبل Agent Orion بانتظار استكمال موديولها.
- **موديولات هيكلية فارغة في الكود (Skeletons in Solution):**
  - `Communication`، `Finance`، `OffersAgreements`، `TransportRequests`، `Trips`.
- **موديول غائب برمجياً عن الحل (`Hamoola.slnx`):**
  - `TransportResources` (الشاحنات، المقطورات، التجهيزات) ذُكر في وثائق الـ ERD والتحليل، ولكنه غير موجود كـ C# Project حتى الآن.
- **موديول الدعم والنزاعات (`Hamoola.Support`):**
  - موثق في الـ Database Design والـ Prototypes وله schema محجوزة (`support`)، ولكنه غير موجود كـ C# Project في الحل.

### 2. أهم الاستنتاجات المعمارية:
1. **خطر الانقسام المفرط (Over-Modularization Risk):** إنشاء موديول مستقل لكل قدرة تقنية (مثل: Notifications, Documents, Pricing, Audit, Tracking) سيحول المونويلث المجزأ إلى "Microservices distributed monolith" مما يرفع تعقيد العقود البينية وحالات الفشل المتتالية وتكلفة الصيانة بلا مبرر تجاري في هذه المرحلة.
2. **التمييز الصارم بين "موديول أعمال تجاري (Business Module)" و"خدمة بنية تحتية مشتركة (Cross-Cutting Infrastructure Service)":**
   - قدرات مثل: `Notifications`، `Document & Media Storage`، `Background Scheduling`، و `External Gateways Integration` هي **خدمات بنية تحتية وتقنية مشتركة**، وتضمينها كـ Business Modules خطأ معماري فادح.
3. **تحديد الهيكلية المثالية للمنصة بـ 10 موديولات أعمال رئيسية + نواة بنية تحتية موحدة (`BuildingBlocks`):**
   - تصحيح وإضافة `TransportResources` و `Support` رسمياً إلى الحل.
   - إعادة موضعة القدرات الـ 13 المطروحة في طلب المراجعة بدقة هندسية عالية داخل الموديولات الطبيعية الحاضنة لها مع عزل الجداول والـ Schemas.

---

## B. Current Architecture (الهيكلية الحالية والحدود الفعلية)

### 1. خريطة الموديولات الحالية في الكود والحل (`Hamoola.slnx`):

```
HamoolaProject
├── Hamoola.API (Host & Gateway)
├── Hamoola.BuildingBlocks (Contracts, Resources, Common Responses)
└── Modules/
    ├── Identity [مكتمل ومختبر 100%]
    ├── UserManagement [مكتمل ومختبر 100%]
    ├── Administration [مكتمل Domain/App + أرشيف Persistence]
    ├── TransportRequests [هيكل C# فارغ]
    ├── OffersAgreements [هيكل C# فارغ]
    ├── Trips [هيكل C# فارغ]
    ├── Finance [هيكل C# فارغ]
    ├── Communication [هيكل C# فارغ]
    ├── (TransportResources) [غائب تماماً عن ملف الحل C#]
    └── (Support) [غائب تماماً عن ملف الحل C#، وموجود في Database Design]
```

### 2. حدود المسؤوليات المعتمدة حالياً:
- **`Identity`:** المصادقة، التوكنات، إدارة كلمات المرور، جلسات الدخول، وإتاحة عقود الـ Provisioning.
- **`UserManagement`:** استكمال البيانات التشغيلية لطالبي الخدمة، السائقين، ومكاتب النقل، وفحص وثائق التحقق عبر مراجعين (`VerificationCases`).
- **`Administration`:** ضبط إعدادات النظام، ومراجعة سجلات التدقيق الإداري `AdminAuditLog`، وإسناد الأدوار الإدارية.
- **`BuildingBlocks`:** مشروع محايد يضم واجهات العقود البينية (`Contracts`) ونماذج الاستجابة الموحدة دون أي قواعد أعمال (Business Logic).

---

## C. Missing & Ambiguous Capabilities (تحليل القدرات الناقصة والغامضة)

قمنا بفحص شامل للقدرات الـ 13 المذكورة في طلب المراجعة، ومقارنتها بالواقع المعماري:

### 1. Notifications (الإشعارات)
- **الموقف المعماري:** ليست موديول أعمال مستقل.
- **التحليل:** الإشعار ليس له دورة حياة تجارية مستقلة، بل هو أثر جانبي (Side Effect) لأحداث أعمال تحدث في موديولات أخرى (مثل: قبول عرض، بدء رحلة، خصم رصيد).
- **التوصية:**
  - **كمحرك تقني (Engine/Dispatcher):** يُنفذ كخدمة بنية تحتية داخل `BuildingBlocks` أو موديول `Communication` لإدارة قنوات الإرسال (FCM, SMS, SignalR).
  - **كمحتوى وتفضيلات وقوالب:** تدار داخل موديول `Communication` (`schema: communication`) وتخدم كافة الموديولات عبر Integration Events.

### 2. Tracking & Geolocation (التتبع والمواقع الجغرافية)
- **الموقف المعماري:** **ليس** موديولاً مستقلاً، بل ينقسم بين مرحلتين تشغيليتين:
  1. **جاهزية السائق الميداني (Driver Availability & Discovery):** تتبع موقع السائق في وضع الانتظار (Idle / Available) يُسجل في ملفه التشغيلي داخل `UserManagement` أو `TransportResources` لعرضه على الخريطة لطالبي النقل.
  2. **تتبع الرحلة النشطة (Active Trip Telemetry):** تسجيل نقاط المسار، المحطات، ونقاط التفتيش، وتوثيق الحوادث الميدانية، والتعامل مع انقطاع الإنترنت (Store-and-Forward) هو **مسؤولية حصرية لموديول `Trips`**.
- **المبرر:** فصل التتبع في موديول مستقل أثناء الرحلة سينشئ تبعية اقتران حرجة (Tight Coupling) مع كل حركة للشاحنة وتأخير تسليم الـ POD.

### 3. Documents & Media (إدارة الوثائق والوسائط)
- **الموقف المعماري:** خدمة بنية تحتية مشتركة للتخزين (Infrastructure Storage Service) + بيانات وصفية مدمجة بالكيانات (Domain Entity Metadata).
- **التحليل:** لا حاجة لموديول أعمال يُدعى "Documents". ما يحتاجه النظام هو:
  - خدمة تخزين مجردة `IFileStorageService` في `BuildingBlocks` مع تطبيقات متعددة (Local Disk, S3/MinIO, Azure Blob).
  - كل موديول يحتفظ بروابط ووثائق مجاله الخاص:
    - `UserManagement`: وثائق الهوية الوطنية، السجل التجاري، ورخصة القيادة.
    - `TransportResources`: استمارة المركبة، الفحص الدوري، ووثيقة التأمين.
    - `Trips`: صور البضاعة عند الشحن وإثبات التسليم POD وتوقيع المستلم.
    - `Finance`: صور إشعارات وحوالات الإيداع البنكي (Bank Slips).

### 4. Ratings & Reviews (التقييمات والمراجعات)
- **الموقف المعماري:** Feature داخل موديول `Trips` (أو موديول مشتق لاحقاً).
- **التحليل:** التقييم في منصات النقل والشحن B2B ليس تقييماً مفتوحاً كما في منصات التواصل؛ إنه **تقييم مشروط بإتمام رحلة بنجاح** (Closed Transactional Review).
- **التوصية:** إلحاق كيان `TripReview` بموديول `Trips`، وبث حدث تكاملي `ReviewSubmittedEvent` لتحديث التقييم التراكمي في بروفايل السائق أو التاجر في `UserManagement`.

### 5. Pricing & Tariffs (التسعير وقواعد التعرفة)
- **الموقف المعماري:** مكون داخل `OffersAgreements` و `TransportRequests` (كمحرك احتساب استرشادي).
- **التحليل:** طبيعة المنصة في مرحلة MVP تعتمد على **التفاوض الحر وعروض الأسعار** (Negotiation-based marketplace)، وليس تسعيراً جبرياً ثابتاً كالتاكسي.
- **التوصية:** وضع قواعد الاحتساب الاسترشادي والتسعير المقترح داخل `OffersAgreements`، مع إمكانية تحويله لموديول مستقل مستقبلاً عند إطلاق التعرفة الثابتة للطرود أو النقل التشاركي.

### 6. Search & Discovery (البحث والاستكشاف والمطابقة)
- **الموقف المعماري:** Feature داخل موديول `TransportRequests` (للبحث عن الطلبات) وموديول `TransportResources` (للبحث عن الشاحنات المتوفرة)، أو استعلامات مركبة (CQRS Read-Models) على مستوى الـ API Gateway.

### 7. Audit & Activity (سجل العمليات والتدقيق)
- **الموقف المعماري:** مستويان مفصولان بدقة:
  1. **التدقيق الإداري والرقابي (`AdminAuditLog`):** داخل موديول `Administration` لرصد قرارات المديرين وتغيير الإعدادات وتوثيق الحسابات.
  2. **التدقيق التشغيلي والمحاسبي الميداني:** كل موديول يحتفظ بسجله التاريخي الذي لا يقبل التعديل (Append-Only):
     - `Finance`: دفتر الأستاذ للقيد المزدوج (`finance_ledger_entries`).
     - `Trips`: سجل أحداث وتتبع الرحلة (`trip_events_log`).
     - `Identity`: سجل محاولات الدخول والجلسات (`identity_sessions`).

### 8. Integration & External Services (بوابات الخدمات الخارجية)
- **الموقف المعماري:** **طبقة بنية تحتية بحتة (Infrastructure Adapters)**، وليست موديول أعمال.
- **التوزيع:**
  - بوابات الدفع والبنوك (الكريمي، التضامن): داخل `Hamoola.Finance.Infrastructure/ExternalGateways/`.
  - بوابات الرسائل القصيرة (SMS) و Push: داخل `Hamoola.Communication.Infrastructure/Gateways/`.
  - بوابات الخرائط وتحديد المسارات (OSM / Google Maps): داخل `Hamoola.Trips.Infrastructure/Maps/`.

### 9. Reporting & Analytics (التقارير والمؤشرات)
- **الموقف المعماري:** طبقة قراءة وتحليل غير متزامنة (Cross-Cutting CQRS Read Layer / Data Mart)، وليست موديول أعمال يمتلك معاملات ذرية (Transactional Business Module).
- **التوصية في مرحلة MVP:** كل موديول يوفر استعلامات لوحة التحكم الخاصة به (Admin Endpoints)، ومع نمو البيانات تُنشأ قاعدة بيانات تحليلية منفصلة (Read Replica / Data Warehouse).

### 10. Scheduling & Background Processing (المهام المجدولة والعمليات المؤجلة)
- **الموقف المعماري:** **مكون بنية تحتية مشترك (Shared Infrastructure Pattern)**.
- **التطبيق المعتمد:**
  - تنفيذ مهام الخلفية الدورية عبر `IHostedService` / `BackgroundService` في .NET أو مكتبات معتمدة مثل `Quartz.NET` أو `Hangfire`.
  - استخدام نمط **Transactional Outbox** لتشغيل معالجة الأحداث وإعادة المحاولة التلقائية عند الفشل داخل كل موديول.

### 11. Disputes & Claims (النزاعات ومطالبات التعويض)
- **الموقف المعماري:** جوهر موديول `Support` (`Hamoola.Support`).
- **المبرر:** النزاع اللوجستي في حمولة ليس مجرد تذكرة "دعم فني عادي"، بل هو مسار تحكيمي قضائي يرتبط مباشرة باحتجاز مبالغ الضمان المالي في `Finance` وإصدار قرارات خصم أو تعويض أو إعادة توجيه للشحنة.

### 12. Fleet & Maintenance (إدارة الأسطول والصيانة)
- **الموقف المعماري:** يقع داخل نطاق موديول موارد النقل (`TransportResources`).
- **التحليل:** في المرحلة الحالية، إنشاء موديول مستقل باسم Fleet & Maintenance يمثل تعقيداً مبكراً (Over-engineering)؛ إدارة الشاحنات المتعددة، وربط السائق بالمركبة، وتوثيق سجلات الصيانة أو الأعطال هو جزء عضوي من إدارة المركبة نفسها داخل `TransportResources`.

### 13. Transport Office Operations (عمليات مكاتب وشركات النقل)
- **الموقف المعماري:** شخصية ونمط تشغيلي عابر للموديولات (Cross-Cutting Persona/Role)، وليس موديولاً معزولاً.
- **التوزيع العملي:**
  - **الهوية والملف التعريفي:** حساب تجاري `Commercial` وملف `TransportOfficeProfile` داخل `UserManagement`.
  - **إدارة الأسطول الخاص أو السائقين المنتسبين:** داخل `TransportResources`.
  - **استعراض وتعيين الطلبات والعروض:** داخل `TransportRequests` و `OffersAgreements`.
  - **متابعة الرحلات الخاصة بمركبات المكتب:** داخل `Trips`.
  - **المحفظة المالية والعمولات والتسويات:** داخل `Finance`.

---

## D. Proposed Module Structure (الهيكلية المعمارية المقترحة للمنصة)

بناءً على التقييم الدقيق، نقترح اعتماد **10 موديولات أعمال رئيسية محددة النطاق بدقة**، مع هيكل بنية تحتية موحد:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                HAMOOLA MODULAR MONOLITH                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 1. CORE & IDENTITY DOMAIN                                                             │
│    ├── Hamoola.Identity           (المصادقة، الجلسات، التوكنات، الأمان)               │
│    └── Hamoola.UserManagement     (الملفات الشخصية، التوثيق، مكاتب النقل، الوثائق)   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 2. TRANSPORT & COMMERCIAL DOMAIN                                                       │
│    ├── Hamoola.TransportResources (المركبات، التجهيزات، الأسطول، الفحص، الرخص) [يُنشأ]│
│    ├── Hamoola.TransportRequests  (الحمولات، طلبات النقل، والنشر الجغرافي)             │
│    └── Hamoola.OffersAgreements   (التفاوض الشجري، عروض الأسعار، وإبرام الاتفاقيات)    │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 3. OPERATIONAL & FULFILLMENT DOMAIN                                                    │
│    ├── Hamoola.Trips              (التنفيذ الميداني، التتبع GPS، المحطات، POD، التقييم) │
│    ├── Hamoola.Finance            (المحافظ، القيد المزدوج، الضمان Escrow، التسويات)  │
│    ├── Hamoola.Communication      (المحادثات اللوجستية، محرك الإشعارات، SMS)           │
│    └── Hamoola.Support            (تذاكر الدعم، إدارة النزاعات، التحكيم، التعويض)[يُنشأ]│
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 4. GOVERNANCE & PLATFORM DOMAIN                                                        │
│    └── Hamoola.Administration     (إعدادات النظام، التدقيق الإداري، إدارة الصلاحيات)   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 5. SHARED FOUNDATION & INFRASTRUCTURE                                                  │
│    ├── Hamoola.BuildingBlocks     (العقود البينية، التعريب، نماذج الاستجابة الموحدة)   │
│    └── Hamoola.API                (بوابة المونويلث، التجميع، المصادقة المركزية)       │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## E. Module Responsibility Matrix (مصفوفة مسؤوليات الموديولات)

| الموديول | الـ Schema | ما يملكه حصرياً (Responsibilities & Data) | ما يقع خارج مسؤوليته (Out of Scope) | الموديولات المرتبطة | أهم عقود وأحداث التكامل |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Identity`** | `identity` | المستخدمون، تجزئات كلمات المرور، جلسات الدخول، توكنات التحديث، سجلات OTP المؤقتة. | أي بيانات ملفات شخصية أو تجارية أو أرقام وثائق. | `UserManagement`, `Administration` | `IIdentityAccountProvisioning`, `IIdentityRegistrationOtp`, `UserRegisteredEvent` |
| **`UserManagement`** | `user_management` | البروفايلات الشخصية والتجارية (تجار، سائقون، مكاتب)، حالات تدقيق التوثيق (`VerificationCases`). | بيانات الدخول وكلمات المرور (تابعة لـ Identity)، بيانات شاحنات السائق. | `Identity`, `TransportResources`, `Administration` | `ProfileApprovedEvent`, `DriverLocationUpdatedEvent`, `IUserProfileQueries` |
| **`TransportResources`** | `transport_resources` | الشاحنات، المقطورات، أنواع وهياكل المركبات، استمارات ورخص الفحص، سجل جاهزية وصيانة الأسطول. | الحسابات الشخصية للسائق، تتبع الرحلة المباشر، عروض النقل. | `UserManagement`, `TransportRequests`, `Trips` | `VehicleVerifiedEvent`, `VehicleStatusChangedEvent`, `IVehicleEligibilityQueries` |
| **`TransportRequests`** | `transport_requests` | أصول الحمولات (`Cargo`)، مواصفات طلب النقل الجغرافي (`TransportRequest`)، جلسات النشر والاستهداف. | تقديم عروض الأسعار والتفاوض، تنفيذ الرحلة، المبالغ المالية. | `TransportResources`, `OffersAgreements` | `RequestPublishedEvent`, `RequestClosedEvent`, `ITransportRequestQueries` |
| **`OffersAgreements`** | `offers_agreements` | عروض الأسعار، سلسلة التفاوض الشجري (Counter-Offers)، وإبرام الاتفاقيات الملزمة (`Agreements`). | حجز الضمان المالي الفعلي، تنفيذ الرحلة الميدانية، تفاصيل المركبة. | `TransportRequests`, `Finance`, `Trips` | `AgreementAcceptedIntegrationEvent`, `AgreementCancelledEvent` |
| **`Trips`** | `trips` | دورة حياة الرحلة الميدانية، نقاط المسار، التتبع الجغرافي المتقطع، نقاط التفتيش، بروتوكول POD، التقييمات. | التفاوض على الأجرة، تحرير الأموال، إصدار تذاكر النزاع القضائية. | `OffersAgreements`, `Finance`, `Communication`, `Support` | `TripStartedEvent`, `TripDeliveredEvent`, `TripCompletedIntegrationEvent` |
| **`Finance`** | `finance` | المحافظ الرقمية، حسابات الضمان (`Escrow`)، قيود الأستاذ المزدوجة، إيداعات وسحوبات البنوك، العمولات. | تفاصيل البضاعة المنقولة، التحكيم في صحة التسليم، إرسال رسائل SMS. | `OffersAgreements`, `Trips`, `Support` | `EscrowHeldIntegrationEvent`, `EscrowReleasedEvent`, `SettlementCompletedEvent` |
| **`Communication`** | `communication` | جلسات المحادثة اللوجستية الفورية المرتبطة بالرحلة، محرك بث الإشعارات (FCM)، وسجلات تدقيق الرسائل وSMS. | توليد رموز OTP، محتوى تذاكر الدعم والنزاع، بيانات الرحلة التنفيذية. | `Identity`, `Trips`, `Support`, `Finance` | `SendNotificationCommand`, `SendSmsOtpCommand`, `ChatMessageSentEvent` |
| **`Support`** | `support` | تذاكر الدعم الفني، قضايا النزاعات التشغيلية والمالية، مطالبات التعويض، وتطبيق مسارات التصعيد الإداري. | الصرف المالي المباشر (تطلب من Finance)، فحص الـ GPS (تستعلم من Trips). | `Trips`, `Finance`, `Communication`, `Administration` | `DisputeOpenedEvent`, `DisputeResolvedEvent`, `FreezeEscrowCommand` |
| **`Administration`** | `administration` | سجلات التدقيق الإداري العام (`AdminAuditLog`)، إعدادات المنصة، ومراقبة الحالة التشغيلية. | التدقيق المحاسبي المالي (تابع لـ Finance)، إدارة بيانات الشاحنات والطلبات. | كافة الموديولات (للتدقيق والإعدادات) | `SystemConfigChangedEvent`, `AdminAuditRecordedEvent` |

---

## F. Dependency & Communication Map (خريطة التبعيات والتواصل البيني)

```mermaid
flowchart TD
    subgraph Core ["1. النواة والهوية"]
        IDN["Identity (الهوية)"]
        USR["UserManagement (المستخدمون)"]
    end

    subgraph Transport ["2. نطاق النقل والتعاقد"]
        RES["TransportResources (الموارد والشاحنات)"]
        REQ["TransportRequests (الحمولات والطلبات)"]
        OA["OffersAgreements (العروض والاتفاقيات)"]
    end

    subgraph Operations ["3. النطاق التشغيلي"]
        TRP["Trips (الرحلات والتتبع)"]
        FIN["Finance (المالية والضمان)"]
        COM["Communication (المحادثات والإشعارات)"]
        SUP["Support (الدعم والنزاعات)"]
    end

    subgraph Governance ["4. الإدارة"]
        ADM["Administration (الإدارة والتدقيق)"]
    end

    %% العلاقات الأساسية
    USR -.->|Account Provisioning| IDN
    RES -.->|Owner Verification| USR
    REQ -.->|Shipper Verification| USR
    OA -.->|Reference Request| REQ
    OA -.->|Check Vehicle/Driver| RES
    
    %% تدفق التعاقد والتشغيل
    OA ==>|1. Agreement Accepted| FIN
    FIN ==>|2. Escrow Held| TRP
    FIN ==>|2. Escrow Held| COM
    TRP ==>|3. Trip Completed| FIN
    TRP -.->|Notify Status| COM
    
    %% النزاعات والدعم
    SUP -.->|Arbitrate Case| TRP
    SUP ==>|Freeze/Adjust Escrow| FIN
    SUP -.->|Notify Parties| COM

    %% الإدارة
    ADM -.->|Manage Settings & Audits| Core
    ADM -.->|Monitor| Operations
    ADM -.->|Monitor| Transport
```

### القواعد المعمارية الصارمة للتواصل البيني:
1. **منع التبعيات الدائرية نهائياً (No Circular Dependencies):** لا يجوز لأي موديول أن يعتمد بشكل مباشر على تجميعة (Assembly) موديول آخر.
2. **التكامل عبر العقود المشتركة (Contracts in BuildingBlocks):** الاستعلامات المتزامنة القليلة الضرورية تتم حصراً عبر واجهات `Interfaces` معرّفة في `BuildingBlocks`.
3. **التكامل غير التزامني عبر الأحداث (Event-Driven via Outbox):** نقل البيانات وتغيير الحالات عبر الموديولات يتم حصراً عبر أحداث تكامل (`IntegrationEvents`) مخزنة في جداول `outbox_messages` لضمان الاتساق النهائي (Eventual Consistency) والموثوقية بنسبة 100%.

---

## G. Database Ownership & Schema Strategy (استراتيجية ملكية قواعد البيانات)

تعتمد المنصة قاعدة بيانات PostgreSQL واحدة مع **10 مخططات (Schemas) معزولة تماماً** تحقق السيادة الكاملة للبيانات:

| الموديول | الـ Schema المخصصة | سياق البيانات (DbContext) | جدول الهجرات المستقل |
| :--- | :--- | :--- | :--- |
| **`Identity`** | `identity` | `ApplicationIdentityDbContext` | `identity.__EFMigrationsHistory` |
| **`UserManagement`** | `user_management` | `UserManagementDbContext` | `user_management.__EFMigrationsHistory` |
| **`Administration`** | `administration` | `AdministrationDbContext` | `administration.__EFMigrationsHistory` |
| **`TransportResources`** | `transport_resources` | `TransportResourcesDbContext` | `transport_resources.__EFMigrationsHistory` |
| **`TransportRequests`** | `transport_requests` | `TransportRequestsDbContext` | `transport_requests.__EFMigrationsHistory` |
| **`OffersAgreements`** | `offers_agreements` | `OffersAgreementsDbContext` | `offers_agreements.__EFMigrationsHistory` |
| **`Trips`** | `trips` | `TripsDbContext` | `trips.__EFMigrationsHistory` |
| **`Finance`** | `finance` | `FinanceDbContext` | `finance.__EFMigrationsHistory` |
| **`Communication`** | `communication` | `CommunicationDbContext` | `communication.__EFMigrationsHistory` |
| **`Support`** | `support` | `SupportDbContext` | `support.__EFMigrationsHistory` |

### القواعد الذهبية لملكية البيانات في حمولة:
1. **حظر المفاتيح الأجنبية الفيزيائية العابرة للمخططات (Zero Cross-Schema Foreign Keys):** الربط بين كيانات موديول وآخر يتم دائماً بالمعرف المنطقي المجرد (`Guid/UUID`).
2. **استقلالية الهجرات (Isolated Migrations):** كل موديول مسؤول عن توليد وتطبيق هجراته دون التأثير على الموديولات الأخرى.
3. **حماية التزامن المتفائل (Optimistic Concurrency):** تطبيق عمود `xmin` أو `row_version` على كافة الجداول الحرجة لمنع تعارضات التعديل المتزامن.

---

## H. Risks & Trade-offs (المخاطر والمفاضلات المعمارية)

| الخيار المعماري | المزايا | المخاطر والعيوب | الموقف والتوصية |
| :--- | :--- | :--- | :--- |
| **إنشاء موديولات صغيرة لكل قدرة (Notifications, Documents, Tracking, Fleet)** | عزل كبير جداً للوظائف الفردية. | انفجار في عدد الموديولات، تعقيد غير مبرر في العقود، صعوبة إدارة المعاملات، وزيادة الحمل الإداري على الفريق. | **مرفوض معمارياً:** دمج هذه القدرات كـ Features داخل موديولاتها الطبيعية. |
| **دمج كل خدمات النقل في موديول عملاق واحد (`TransportModule`)** | بساطة مبدئية، سهولة الاستعلامات عبر الجداول. | ظهور مونويلث متشابك (Big Ball of Mud)، انتهاك مبدأ المسؤولية الواحدة، وصعوبة العمل المتوازي لفرق التطوير. | **مرفوض معمارياً:** الإبقاء على التقسيم الثلاثي الذكي (`Resources`, `Requests`, `OffersAgreements`). |
| **اعتماد 10 موديولات أعمال + BuildingBlocks محايد (المقترح المعتمد)** | توازن مثالي بين عزل النطاقات (Domain Boundaries) وسهولة الصيانة والبناء، مع الحفاظ على مرونة التحول لميكروسيرفس مستقبلاً إن تطلب الأمر. | يتطلب التزاماً صارماً بنمط Outbox وإدارة الأحداث البينية وتفادي استدعاءات الاستعلام المباشرة المفرطة. | **هو الخيار الأمثل والموصى به هندسياً لمنصة حمولة.** |

---

## I. Recommended Roadmap (خارطة الطريق المعمارية المقترحة)

لضمان بناء النظام بتسلسل منطقي ومنع التضارب:

```mermaid
graph LR
    P1["المرحلة 1: النواة (منجزة 100%)<br>Identity + UserManagement"]
    P2["المرحلة 2: نطاق النقل<br>TransportResources + Requests + Offers"]
    P3["المرحلة 3: النطاق التشغيلي<br>Trips + Finance"]
    P4["المرحلة 4: التواصل والدعم<br>Communication + Support"]
    P5["المرحلة 5: الإدارة والرقابة<br>Administration + Analytics"]

    P1 --> P2
    P2 --> P3
    P3 --> P4
    P4 --> P5
```

1. **المرحلة 1 (منجزة بالكامل ومختبرة):** الهوية وإدارة المستخدمين (`Identity` و `UserManagement`).
2. **المرحلة 2 (الأساس التجاري واللوجستي):**
   - إنشاء مشروع `Hamoola.TransportResources` لتمثيل الشاحنات ومواصفاتها.
   - تفعيل كيانات `TransportRequests` (الحمولات وطلبات النقل).
   - تفعيل كيانات `OffersAgreements` (عروض الأسعار والتفاوض والاتفاقيات).
3. **المرحلة 3 (القلب التشغيلي والمالي):**
   - بناء موديول `Trips` (التنفيذ الميداني وتوثيق POD والتتبع المتقطع).
   - بناء موديول `Finance` (المحافظ، الضمان المالي Escrow، وقيود الأستاذ المزدوجة).
4. **المرحلة 4 (التكامل والدعم والتواصل):**
   - بناء موديول `Communication` (المحادثات السياقية، وخدمة الإشعارات عبر FCM وSMS).
   - إنشاء مشروع `Hamoola.Support` (تذاكر الدعم، إدارة النزاعات والتحكيم).
5. **المرحلة 5 (الحوكمة والتقارير):**
   - استكمال طبقة الـ Persistence لموديول `Administration` (المحفوظة في الأرشيف).
   - بناء شاشات ولوحات التحكم التحليلية الشاملة.

---

## J. Open Architectural Decisions (القرارات المعمارية المفتوحة للاعتماد)

قبل الشروع في أي كتابة كود أو تنفيذ فعلي، هذه هي القرارات الرئيسية التي تحتاج إلى مناقشة وحسم:

1. **اعتماد إضافة موديولي `TransportResources` و `Support` رسمياً إلى الحل البرمجي (`Hamoola.slnx`):**
   - لتطابق الهيكلية البرمجية ميثاق قاعدة البيانات المعتمد (`Database-Design.md`) ووثائق الوكلاء المعماريين.
2. **موقع رخصة قيادة السائق (`DriverLicense`):**
   - هل تتبع موديول `UserManagement` (كوثيقة هوية شخصية وتأهيل مهني للسائق) أم موديول `TransportResources` (كمورد تشغيلي لقيادة شاحنة معينة)؟  
   *(توصية الشريك المعماري: بقاؤها في `UserManagement` مع ملف السائق، واستعلام `TransportResources` عن صلاحيتها).*
3. **تتبع الموقع الجغرافي اللحظي للسائق أثناء وضع الانتظار (Idle / Available):**
   - هل يُدار تحديث الإحداثيات العام داخل `UserManagement` (في جدول `DriverProfiles`)، بينما تقتصر إحداثيات ومسارات الرحلة على موديول `Trips`؟  
   *(توصية الشريك المعماري: نعم، هذا الفصل يضمن خفة موديول الرحلات وعدم تلويثه بمواقع السائقين غير النشطين).*
4. **طبيعة استضافة محرك الإشعارات (Notifications Engine):**
   - اعتماده كخدمة تقنية وإجرائية داخل موديول `Communication` تخدم كافة الموديولات عبر Integration Events بدلاً من تشتيتها أو إنشاء موديول مستقل لها.

