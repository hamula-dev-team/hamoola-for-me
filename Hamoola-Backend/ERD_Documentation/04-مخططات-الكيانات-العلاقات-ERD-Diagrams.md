# 04 — مخططات الكيانات والعلاقات البرمجية والتفاعلية (ERD Diagrams)

**تاريخ الاعتماد:** 2026-11-17  
**الإصدار:** Version 1.0 (معتمد وفق Chen Conceptual Stage 6 Corrected)  
**الحالة:** معتمد رسمياً (`Approved`)  
**المشروع:** منصة حمولة للخدمات اللوجستية (Hamoola Logistics Platform)

---

## 📌 1. المخطط العام الشامل للنظام (Macro ERD Overview)

يوضح المخطط التالي الهيكل العام للكيانات المحورية في منصة حمولة، وكيف تتدفق البيانات من المستخدمين والبروفايلات، عبر الحمولات وطلبات النقل، إلى العروض والاتفاقيات، ثم الرحلات الميدانية، والمحافظ المالية:

```mermaid
erDiagram
    User ||--|| UserProfile : "يمتلك ملف شخصي"
    User ||--o| ServiceRequesterProfile : "ينشئ بروفايل تاجر"
    User ||--o| DriverProfile : "ينشئ بروفايل سائق"
    User ||--o| TransportOfficeProfile : "يدير بروفايل مكتب"
    User ||--|| Wallet : "يمتلك محفظة"
    
    ServiceRequesterProfile ||--o{ Cargo : "يمتلك بضائع"
    Cargo ||--|| TransportRequest : "يشحن عبر طلب"
    
    TransportRequest ||--o{ RequestPublication : "ينشر عبر"
    TransportRequest ||--o{ Offer : "يستقبل عروض"
    DriverProfile ||--o{ Offer : "يقدم عرض"
    TransportOfficeProfile ||--o{ Offer : "يقدم عرض"
    
    TransportRequest ||--|| Agreement : "يبرم اتفاق"
    Offer ||--o| Agreement : "يعتمد في اتفاق"
    
    Agreement ||--|| Trip : "يطلق رحلة"
    DriverProfile ||--o{ Trip : "يقود الرحلة"
    Vehicle ||--o{ Trip : "تستخدم في الرحلة"
    DriverProfile ||--o{ Vehicle : "يمتلك مركبات"
    
    Trip ||--|| TripExecution : "يوثق تنفيذ POD"
    Agreement ||--o{ WalletTransaction : "يسوى مالياً"
    Wallet ||--o{ WalletTransaction : "يسجل حركات"
```

---

## 🏛️ 2. مخطط Domain 1: Accounts & Identity (الحسابات، الهوية، والصلاحيات)

```mermaid
erDiagram
    User ||--|| UserProfile : "Has"
    User ||--o| ServiceRequesterProfile : "Acts as Requester"
    User ||--o| DriverProfile : "Acts as Driver"
    User ||--o| TransportOfficeProfile : "Manages Office"
    User ||--o{ VerificationRequest : "Submits"
    
    UserProfile }o--|| Address : "Resides at"
    TransportOfficeProfile }o--|| Address : "Located at"
    
    ServiceRequesterProfile }o--|| BusinessType : "Classified as"
    TransportOfficeProfile }o--|| BusinessType : "Operates as"
    
    VerificationRequest ||--o{ VerificationDocument : "Contains"
    DocumentType ||--o{ VerificationDocument : "Specifies"
    
    DriverProfile ||--|| DriverLicense : "Holds"
    LicenseType ||--o{ DriverLicense : "Classifies"
    
    User }o--|| Role : "Assigned"
    Role }o--o{ Permission : "Grants"

    User {
        uuid UserId PK
        string PhoneNumber
        string PasswordHash
        string UserType
        string AccountType
        string AccountStatus
        boolean PhoneVerified
        datetime CreatedAt
    }

    UserProfile {
        uuid UserProfileId PK
        uuid UserId FK
        string FullName
        date DateOfBirth
        string Gender
        string ProfileImage
        uuid AddressId FK
    }

    DriverProfile {
        uuid DriverProfileId PK
        uuid UserId FK
        decimal Latitude
        decimal Longitude
        string AvailabilityStatus
    }

    TransportOfficeProfile {
        uuid TransportOfficeProfileId PK
        uuid UserId FK
        string OfficeName
        uuid BusinessTypeId FK
        uuid AddressId FK
    }

    VerificationRequest {
        uuid VerificationRequestId PK
        uuid UserId FK
        string SelfieImage
        string Status
        string RejectionReason
        uuid ReviewedBy FK
        datetime SubmittedAt
        datetime ReviewedAt
    }

    VerificationDocument {
        uuid VerificationDocumentId PK
        uuid VerificationRequestId FK
        uuid DocumentTypeId FK
        string DocumentNumber
        string FrontImage
        string BackImage
        string VerificationStatus
    }
```

---

## 🚛 3. مخطط Domain 2: Service Providers & Vehicles (المركبات والوثائق)

```mermaid
erDiagram
    DriverProfile ||--o{ Vehicle : "Operates"
    VehicleType ||--o{ Vehicle : "Categorizes"
    BodyType ||--o{ Vehicle : "Fitted on"
    MeasurementUnit ||--o{ Vehicle : "Measures Capacity"
    
    Vehicle ||--o{ VehicleDocument : "Has"
    VehicleDocumentType ||--o{ VehicleDocument : "Defines Doc Type"

    Vehicle {
        uuid VehicleId PK
        uuid DriverProfileId FK
        uuid VehicleTypeId FK
        uuid BodyTypeId FK
        string PlateNumber
        string Make
        string Model
        int ManufactureYear
        string Color
        decimal Capacity
        uuid MeasurementUnitId FK
        string VehicleStatus
        string VerificationStatus
    }

    VehicleDocument {
        uuid VehicleDocumentId PK
        uuid VehicleId FK
        uuid VehicleDocumentTypeId FK
        string DocumentNumber
        date ExpiryDate
        string FrontImage
        string BackImage
        string VerificationStatus
    }

    VehicleType {
        uuid VehicleTypeId PK
        string TypeName
        string Description
    }

    BodyType {
        uuid BodyTypeId PK
        string BodyTypeName
        string Description
    }

    MeasurementUnit {
        uuid MeasurementUnitId PK
        string UnitName
        string UnitSymbol
        string MeasurementUnitType
    }
```

---

## 📦 4. مخطط Domain 3: Cargo & Transport Requests (الحمولات والطلبات)

```mermaid
erDiagram
    ServiceRequesterProfile ||--o{ Cargo : "Owns"
    CargoType ||--o{ Cargo : "Classifies"
    MeasurementUnit ||--o{ Cargo : "Weighs"
    
    Cargo ||--|| TransportRequest : "Ships"
    Address ||--o{ TransportRequest : "Pickup Address"
    Address ||--o{ TransportRequest : "Delivery Address"
    VehicleType ||--o{ TransportRequest : "Requires Vehicle"
    BodyType ||--o{ TransportRequest : "Requires Body"
    
    TransportRequest ||--o{ RequestPublication : "Published as"
    TransportRequest ||--o{ RequestStatusHistory : "Logs Status"
    
    RequestPublication }o--o| DriverProfile : "Directed to Driver"
    RequestPublication }o--o| TransportOfficeProfile : "Directed to Office"

    Cargo {
        uuid CargoId PK
        uuid ServiceRequesterProfileId FK
        string CargoName
        uuid CargoTypeId FK
        decimal Weight
        uuid MeasurementUnitId FK
        decimal Quantity
        string CargoStatus
    }

    TransportRequest {
        uuid TransportRequestId PK
        uuid CargoId FK
        uuid PickupAddressId FK
        uuid DeliveryAddressId FK
        datetime RequestedPickupDateTime
        uuid VehicleTypeId FK
        decimal ProposedFare
        string RequestStatus
    }

    RequestPublication {
        uuid RequestPublicationId PK
        uuid TransportRequestId FK
        string PublicationType
        uuid TargetDriverId FK
        uuid TargetOfficeId FK
        datetime PublishedAt
        datetime ExpiresAt
        string PublicationStatus
    }
```

---

## 🤝 5. مخطط Domain 4: Offers & Agreements (العروض والاتفاقيات)

```mermaid
erDiagram
    TransportRequest ||--o{ Offer : "Receives"
    RequestPublication ||--o{ Offer : "Elicits"
    DriverProfile ||--o{ Offer : "Submits"
    TransportOfficeProfile ||--o{ Offer : "Submits"
    Offer ||--o{ Offer : "ParentOffer (Negotiation Thread)"
    
    TransportRequest ||--|| Agreement : "Finalizes"
    Offer ||--o| Agreement : "Accepted in"

    Offer {
        uuid OfferId PK
        uuid TransportRequestId FK
        uuid RequestPublicationId FK
        uuid DriverProfileId FK
        uuid TransportOfficeProfileId FK
        uuid ParentOfferId FK
        decimal OfferedFare
        string OfferNote
        string OfferStatus
        datetime ExpiresAt
    }

    Agreement {
        uuid AgreementId PK
        uuid TransportRequestId FK
        uuid OfferId FK
        decimal AgreedFare
        boolean RequesterConfirmed
        boolean ProviderConfirmed
        string AgreementStatus
        datetime AgreedAt
    }
```

---

## 🛣️ 6. مخطط Domain 5: Trip & Execution (الرحلة الميدانية والتنفيذ)

```mermaid
erDiagram
    Agreement ||--|| Trip : "Triggers"
    DriverProfile ||--o{ Trip : "Conducts"
    Vehicle ||--o{ Trip : "Used in"
    
    Trip ||--|| TripExecution : "Executed as (POD)"
    Trip ||--o{ TripStatusHistory : "Audits Status"
    Trip ||--o{ TripLocation : "Tracked at"
    Trip ||--o{ TripIssue : "Incurs"
    Trip ||--o{ Rating : "Receives"

    Trip {
        uuid TripId PK
        uuid AgreementId FK
        uuid DriverProfileId FK
        uuid VehicleId FK
        string TripStatus
        datetime ActualPickupDateTime
        datetime ActualDeliveryDateTime
        datetime ClosedAt
    }

    TripExecution {
        uuid TripExecutionId PK
        uuid TripId FK
        datetime LoadingCompletedAt
        string LoadingProofImage
        datetime DeliveryCompletedAt
        string DeliveryProofImage
        string ReceiverName
        string ReceiverPhone
    }

    TripIssue {
        uuid TripIssueId PK
        uuid TripId FK
        string IssueType
        string Description
        uuid ReportedBy FK
        string Status
        string ResolutionNote
    }

    Rating {
        uuid RatingId PK
        uuid TripId FK
        uuid RatedBy FK
        uuid RatedUserId FK
        int RatingValue
        string Comment
        string RatingStatus
    }
```

---

## 📢 7. مخطط Domain 7: Communication & Notifications (التواصل والإشعارات)

```mermaid
erDiagram
    User ||--o{ CommunicationLog : "Initiates"
    User ||--o{ CommunicationLog : "Contacted"
    TransportRequest ||--o{ CommunicationLog : "Refers to Request"
    Trip ||--o{ CommunicationLog : "Refers to Trip"
    
    User ||--o{ Notification : "Receives"

    CommunicationLog {
        uuid CommunicationLogId PK
        uuid TransportRequestId FK
        uuid TripId FK
        uuid InitiatedBy FK
        uuid ContactedUserId FK
        string CommunicationType
        string CommunicationPurpose
        datetime CreatedAt
    }

    Notification {
        uuid NotificationId PK
        uuid UserId FK
        string NotificationType
        string NotificationChannel
        string Title
        string Message
        string RelatedEntityType
        uuid RelatedEntityId
        boolean IsRead
        datetime CreatedAt
    }
```

---

## 💰 8. مخطط Domain 8: Platform Management & Financials (الإدارة والمحافظ المالية)

```mermaid
erDiagram
    User ||--|| PlatformManager : "Operates as"
    PlatformManager ||--o{ AdminActionLog : "Audited in"
    PlatformManager ||--o{ SystemSetting : "Configures"
    
    User ||--|| Wallet : "Owns"
    Wallet ||--o{ WalletTransaction : "Records"
    Agreement ||--o{ WalletTransaction : "Settles via Escrow"
    Wallet ||--o{ RechargeRequest : "Recharged via"
    Wallet ||--o{ WithdrawalRequest : "Withdrawn via"

    PlatformManager {
        uuid PlatformManagerId PK
        uuid UserId FK
        string ManagerName
        string ManagerStatus
    }

    AdminActionLog {
        uuid AdminActionLogId PK
        uuid PlatformManagerId FK
        string ActionType
        string TargetEntityType
        uuid TargetEntityId
        string ActionDescription
        string IPAddress
        datetime CreatedAt
    }

    SystemSetting {
        uuid SystemSettingId PK
        string SettingName
        string SettingValue
        string SettingType
        string Status
        uuid UpdatedBy FK
    }

    Wallet {
        uuid WalletId PK
        uuid UserId FK
        string WalletStatus
        datetime CreatedAt
    }

    WalletTransaction {
        uuid WalletTransactionId PK
        uuid WalletId FK
        uuid AgreementId FK
        string TransactionType
        decimal Amount
        string TransactionStatus
        string ReferenceNumber
        datetime ProcessedAt
    }

    RechargeRequest {
        uuid RechargeRequestId PK
        uuid WalletId FK
        decimal Amount
        string PaymentMethod
        string ReferenceNumber
        string ProofImage
        string Status
    }

    WithdrawalRequest {
        uuid WithdrawalRequestId PK
        uuid WalletId FK
        decimal Amount
        string PaymentMethod
        string AccountDetails
        string Status
    }
```

---

## 🖥️ 9. دليل استعراض مخطط Draw.io التفاعلي المعتمد (Chen ERD Stage 6)

تم إرفاق المخطط المفاهيمي الكامل المعتمد في مجلد الرسومات المخصص:
- **المسار الكامل:** [ERD_Conceptual_Chen_Stage6_Corrected.drawio.html](file:///D:/HamoolaProject/ERD_Documentation/diagrams/ERD_Conceptual_Chen_Stage6_Corrected.drawio.html)

### مواصفات المخطط المرفق:
- **الترميز القياسي (Chen Notation):**
  - **الكيانات (Entities):** مستطيلات ذات حدود دائرية (Rounded Rectangles) باللون الأبيض والأسود.
  - **العلاقات (Relationships):** أشكال معينة (Rhombus) توضح اسم العلاقة مع درجات التعدد بالأرقام والحروف (`1`, `N`, `M`, `0..1`).
  - **الخصائص (Attributes):** أشكال بيضاوية (Ellipses) ترتبط بالكيان المعني، مع **تسطير المفاتيح الأساسية (PK)** بخط تحتي واضح (`<u>AttributeId</u>`).

### تعليمات التشغيل والتصفح:
1. افتح الملف في أي متصفح حديث (Chrome / Edge / Firefox) — لا يتطلب تثبيت أي برامج إضافية.
2. استخدم عجلة الفأرة (Mouse Scroll) مع زر `Ctrl` للتكبير والتصغير.
3. اضغط مع الاستمرار على الزر الأيمن للفأرة للتحريك في اللوحة اللانهائية.
4. يمكن الضغط على زر التحرير في الزاوية لنقل المخطط إلى محرر Draw.io السحابي.
