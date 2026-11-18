# 02 — مواصفات نطاقات البيانات والكيانات (Data Domains & Entity Specifications)

**تاريخ الاعتماد:** 2026-11-17  
**الإصدار:** Version 1.0 (معتمد وفق Chen Conceptual Stage 6 Corrected)  
**الحالة:** معتمد رسمياً (`Approved`)  
**المشروع:** منصة حمولة للخدمات اللوجستية والنقل (Hamoola Logistics Platform)

---

## 📑 فهرس النطاقات (Domains Index)

1. [Domain 1: Accounts & Identity (الحسابات، الهوية، والصلاحيات)](#domain-1-accounts--identity)
2. [Domain 2: Service Providers & Vehicles (مقدمو الخدمة، المركبات، والوثائق)](#domain-2-service-providers--vehicles)
3. [Domain 3: Cargo & Transport Requests (الحمولات، طلبات النقل، والنشر)](#domain-3-cargo--transport-requests)
4. [Domain 4: Offers & Agreements (عروض الأسعار والاتفاقيات)](#domain-4-offers--agreements)
5. [Domain 5: Trip & Execution (الرحلات، التنفيذ، المشكلات، والتقييمات)](#domain-5-trip--execution)
6. [Domain 7: Communication & Notifications (سجلات التواصل والإشعارات)](#domain-7-communication--notifications)
7. [Domain 8: Platform Management & Financials (الإدارة، التدقيق، الإعدادات، والمحافظ المالية)](#domain-8-platform-management--financials)

---

## <a name="domain-1-accounts--identity"></a>🏛️ Domain 1: Accounts & Identity (الحسابات، الهوية، والصلاحيات)

يغطي هذا النطاق دورة حياة المستخدمين من لحظة التسجيل الأولى، إدارة الاعتمادات وتوثيق رقم الهاتف، فصل الحسابات الشخصية عن التجارية، التحقق من الوثائق الرسمية، رخص القيادة، وإدارة الصلاحيات والأدوار.

---

### 1.1 `User` (المستخدم)
- **الوصف:** الكيان الأساسي لإدارة الحسابات الرقمية للمستخدمين في المنصة. يحتوي فقط على بيانات الدخول والاعتماد دون الخوض في تفاصيل الملفات التشغيلية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `UserId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للمستخدم. |
| `PhoneNumber` | `string(15)` / `VARCHAR(15)` | **Unique**, Index | نعم | رقم الهاتف الدولي المستخدم في الدخول واستلام OTP. |
| `PasswordHash` | `string(255)` / `VARCHAR(255)` | - | نعم | كلمة المرور المشفرة باستخدام خوارزميات التشفير الآمنة (Argon2id / BCrypt). |
| `UserType` | `enum` / `VARCHAR(30)` | - | نعم | نوع المستخدم التشغيلي: <br>• `ServiceRequester` (طالب خدمة/تاجر)<br>• `Driver` (سائق)<br>• `TransportOffice` (مكتب نقل). |
| `AccountType` | `enum` / `VARCHAR(20)` | - | نعم | طبيعة الحساب القانونية:<br>• `Personal` (حساب شخصي للأفراد)<br>• `Commercial` (حساب تجاري للمنشآت). |
| `AccountStatus` | `enum` / `VARCHAR(30)` | Index | نعم | حالة الحساب التشغيلية:<br>• `PendingVerification` (قيد استكمال الملف)<br>• `InReview` (قيد المراجعة الإدارية)<br>• `Active` (نشط ومعتمد)<br>• `Suspended` (موقوف إدارياً)<br>• `Banned` (محظور نهائياً). |
| `PhoneVerified` | `bool` / `BOOLEAN` | Default: `false` | نعم | مؤشر نجاح التحقق من رقم الهاتف عبر OTP. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | تاريخ ووقت إنشاء الحساب بالنظام. |

- **قواعد العمل (Business Rules):**
  1. لا يمكن للمستخدم تسجيل الدخول واستخدام الوظائف المتقدمة دون `PhoneVerified = true`.
  2. مستخدمو المكاتب (`TransportOffice`) نوع حسابهم إلزامي `Commercial`.
  3. السائقون (`Driver`) نوع حسابهم إلزامي `Personal`.
  4. مدير المنصة (`PlatformManager`) ليس قيمة في `UserType` بل هو دور إداري مرتبط بصلاحيات مستقلة.

---

### 1.2 `UserProfile` (الملف الشخصي للمستخدم الفرد)
- **الوصف:** يمثل البيانات الشخصية والمدنية للأفراد الطبيعيين (التجار الأفراد، السائقين، ومسؤولي مكاتب النقل). لا يُستخدم للكيانات المؤسسية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `UserProfileId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للملف الشخصي. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | معرف المستخدم المرتبط بالملف (علاقة 1:1). |
| `FullName` | `string(100)` / `VARCHAR(100)` | - | نعم | الاسم الكامل الرباعي كما يظهر في بطاقة الهوية الوطنية. |
| `DateOfBirth` | `DateOnly` / `DATE` | - | نعم | تاريخ الميلاد للتحقق من بلوغ السن القانوني (18+ سنة). |
| `Gender` | `enum` / `VARCHAR(10)` | - | نعم | جنس المستخدم (`Male` ذكر، `Female` أنثى). |
| `ProfileImage` | `string(500)` / `VARCHAR(500)` | - | لا | مسار/رابط تخزين الصورة الشخصية للمستخدم. |
| `AddressId` | `Guid` / `UUID` | **FK** -> `Address.AddressId` | لا | المعرف الأجنبي لمقر إقامة المستخدم. |

---

### 1.3 `ServiceRequesterProfile` (بروفايل طالب خدمة النقل / التاجر)
- **الوصف:** يمثل البيانات والصفات الخاصة بطالبي خدمات النقل، سواء كانوا تجاراً أفراداً أو شركات ومؤسسات تجارية وصناعية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `ServiceRequesterProfileId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لبروفايل طالب الخدمة. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | معرف المستخدم المرتبط (علاقة 1:1). |
| `BusinessName` | `string(150)` / `VARCHAR(150)` | - | لا | اسم المنشأة أو الاسم التجاري المعتمد (إلزامي إذا كان الحساب Commercial). |
| `BusinessTypeId` | `Guid` / `UUID` | **FK** -> `BusinessType.BusinessTypeId` | لا | نوع النشاط التجاري (إلزامي للحسابات التجارية). |

- **قواعد العمل:**
  - إذا كان `User.AccountType = Personal`، تترك الحقول التجارية فارغة (`NULL`).
  - بيانات السجل التجاري لا تخزن هنا كحقول نصية منعاً للتكرار، بل تُرفع كوثيقة رسمية في `VerificationDocument`.

---

### 1.4 `DriverProfile` (بروفايل السائق التشغيلي)
- **الوصف:** الملف التشغيلي والميداني لمقدم الخدمة (السائق)، يشمل الموقع اللحظي وحالة الجاهزية والمسار المتاح لنقل الحمولات.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `DriverProfileId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لبروفايل السائق. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | معرف المستخدم المرتبط (علاقة 1:1). |
| `Latitude` | `decimal(10,7)` / `NUMERIC(10,7)` | - | لا | خط العرض للموقع التشغيلي الحالي للسائق. |
| `Longitude` | `decimal(10,7)` / `NUMERIC(10,7)` | - | لا | خط الطول للموقع التشغيلي الحالي للسائق. |
| `AvailabilityStatus` | `enum` / `VARCHAR(20)` | Default: `Available` | نعم | حالة الجاهزية للعمل: <br>• `Available` (متاح لاستقبال الطلبات)<br>• `Busy` (مشغول برحلة نشطة)<br>• `Offline` (غير متاح حالياً). |

---

### 1.5 `TransportOfficeProfile` (بروفايل مكتب النقل)
- **الوصف:** يمثل الكيانات الاعتبارية والمنشآت اللوجستية المرخصة ومكاتب النقل المشرفة على أساطيل النقل.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `TransportOfficeProfileId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لبروفايل مكتب النقل. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | معرف المستخدم المسؤول عن إدارة حساب المكتب (علاقة 1:1). |
| `OfficeName` | `string(150)` / `VARCHAR(150)` | - | نعم | الاسم الرسمي المعتمد لمكتب أو شركة النقل. |
| `BusinessTypeId` | `Guid` / `UUID` | **FK** -> `BusinessType.BusinessTypeId` | نعم | نوع النشاط التجاري اللوجستي. |
| `AddressId` | `Guid` / `UUID` | **FK** -> `Address.AddressId` | نعم | العنوان المعتمد لمقر المكتب أو الفرع الرئيسي. |

---

### 1.6 `Address` (العنوان الجغرافي الموحد)
- **الوصف:** الكيان المكاني المعتمد في المنصة لتمثيل العناوين بدقة إدارية وجغرافية، ويستخدم لسكن الأفراد، مقرات المكاتب، ومواقع التحميل والتسليم.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `AddressId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للعنوان. |
| `Governorate` | `string(50)` / `VARCHAR(50)` | Index | نعم | المحافظة (مثال: صنعاء، عدن، الحديدة، حضرموت، إلخ). |
| `District` | `string(50)` / `VARCHAR(50)` | - | نعم | المديرية. |
| `Area` | `string(100)` / `VARCHAR(100)` | - | نعم | المنطقة أو الحي أو الميناء. |
| `DetailedAddress` | `string(255)` / `VARCHAR(255)` | - | لا | تفاصيل الشارع، المعالم القريبة، أو رقم المبنى/المستودع. |
| `Latitude` | `decimal(10,7)` / `NUMERIC(10,7)` | - | لا | إحداثيات خط العرض للموقع على الخريطة. |
| `Longitude` | `decimal(10,7)` / `NUMERIC(10,7)` | - | لا | إحداثيات خط الطول للموقع على الخريطة. |

---

### 1.7 `BusinessType` (نوع النشاط التجاري)
- **الوصف:** تصنيف الأنشطة التجارية والصناعية للمنشآت المستفيدة من المنصة لضبط الحسابات التجارية ومكاتب النقل.
- **جدول الخصائص:** `BusinessTypeId` (PK), `TypeName` (اسم النشاط), `Description` (الوصف), `Status` (`Active`/`Inactive`), `CreatedAt`, `UpdatedAt`.
- **القيم المرجعية المعتمدة:**
  1. `WholesaleTrader` (تاجر جملة).
  2. `RetailTrader` (تاجر تجزئة).
  3. `TradingCompany` (شركة تجارية/استيراد وتصدير).
  4. `IndustrialFacility` (مصنع / منشأة صناعية).
  5. `ContractingCompany` (مؤسسة مقاولات وتوريدات).
  6. `AgriculturalProducer` (مزرعة / مجمع زراعي).
  7. `SupplierDistributor` (موزع ومورد رئيسي).
  8. `LogisticsTransport` (مكتب/شركة نقل بضائع).

---

### 1.8 `VerificationRequest` (طلب التحقق والتوثيق)
- **الوصف:** المعاملة الإدارية التي يرفعها المستخدم لطلب التحقق من هويته واعتماد حسابه للعمل في المنصة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `VerificationRequestId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لطلب التوثيق. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم صاحب الطلب. |
| `SelfieImage` | `string(500)` / `VARCHAR(500)` | - | نعم | مسار الصورة الشخصية الحية للمستخدم ممسكاً ببطاقة هويته الشخصية لمطابقة الملامح. |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة الطلب: `Pending`, `InReview`, `Approved`, `Rejected`. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب الرفض الإداري المفصل في حال عدم استيفاء المتطلبات. |
| `ReviewedBy` | `Guid` / `UUID` | **FK** -> `PlatformManager.PlatformManagerId` | لا | مدير المنصة الذي تولى فحص المعاملة. |
| `SubmittedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ تقديم الطلب للمراجعة. |
| `ReviewedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت اتخاذ القرار الإداري. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | تاريخ إنشاء الطلب. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تحديث. |

---

### 1.9 `VerificationDocument` (وثيقة التوثيق المرفوعة)
- **الوصف:** المستندات الرسمية المرفقة بطلب التوثيق (البطاقة الشخصية، السجل التجاري، التفويض، إلخ).
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `VerificationDocumentId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للوثيقة المرفوعة. |
| `VerificationRequestId` | `Guid` / `UUID` | **FK** -> `VerificationRequest` | نعم | طلب التوثيق التابعة له هذه الوثيقة. |
| `DocumentTypeId` | `Guid` / `UUID` | **FK** -> `DocumentType` | نعم | نوع الوثيقة الرسمية. |
| `DocumentNumber` | `string(50)` / `VARCHAR(50)` | - | نعم | الرقم الرسمي المسجل في الوثيقة (رقم الهوية / رقم السجل). |
| `IssueDate` | `DateOnly` / `DATE` | - | لا | تاريخ إصدار الوثيقة. |
| `ExpiryDate` | `DateOnly` / `DATE` | - | لا | تاريخ انتهاء صلاحية الوثيقة. |
| `FrontImage` | `string(500)` / `VARCHAR(500)` | - | نعم | صورة الوجه الأمامي للوثيقة. |
| `BackImage` | `string(500)` / `VARCHAR(500)` | - | لا | صورة الوجه الخلفي للوثيقة. |
| `VerificationStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة الوثيقة: `Pending`, `Approved`, `Rejected`. |
| `VerifiedBy` | `Guid` / `UUID` | **FK** -> `PlatformManager` | لا | مدير المنصة الذي فحص هذه الوثيقة المحددة. |
| `VerifiedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت فحص الوثيقة. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب رفض الوثيقة إذا كانت غير مطابقة. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ الرفع. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

---

### 1.10 `DocumentType` (نوع وثيقة التوثيق)
- **الوصف:** قاموس أنواع الوثائق المعتمدة في النظام وتحديد المتطلبات الإلزامية لكل دور.
- **الخصائص:** `DocumentTypeId` (PK), `TypeName` (اسم الوثيقة), `Description`, `ApplicableUserType` (`ServiceRequester`, `Driver`, `TransportOffice`, `All`), `IsRequired` (bool), `Status` (`Active`/`Inactive`), `CreatedAt`, `UpdatedAt`.
- **أمثلة الأنواع:**
  - `NationalID` (بطاقة الهوية الوطنية).
  - `Passport` (جواز السفر).
  - `CommercialRegistration` (السجل التجاري).
  - `TaxCard` (البطاقة الضريبية).
  - `OfficeAuthorization` (تفويض رسمي لإدارة المكتب).

---

### 1.11 `DriverLicense` (رخصة القيادة)
- **الوصف:** توثيق رخصة قيادة السائق واعتماد فئتها وصلاحيتها لنقل الأحمال الثقيلة والمتوسطة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `DriverLicenseId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للرخصة. |
| `DriverProfileId` | `Guid` / `UUID` | **FK** -> `DriverProfile`, Unique | نعم | السائق صاحب الرخصة (لكل سائق رخصة سارية واحدة). |
| `LicenseNumber` | `string(50)` / `VARCHAR(50)` | **Unique** | نعم | رقم رخصة القيادة الرسمي. |
| `LicenseTypeId` | `Guid` / `UUID` | **FK** -> `LicenseType` | نعم | فئة ونوع رخصة القيادة. |
| `IssueDate` | `DateOnly` / `DATE` | - | نعم | تاريخ إصدار الرخصة. |
| `ExpiryDate` | `DateOnly` / `DATE` | - | نعم | تاريخ انتهاء الرخصة (يجب أن تكون سارية). |
| `LicenseImage` | `string(500)` / `VARCHAR(500)` | - | نعم | صورة رخصة القيادة واضحة المعالم. |
| `VerificationStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة اعتماد الرخصة (`Pending`, `Approved`, `Rejected`). |
| `VerifiedBy` | `Guid` / `UUID` | **FK** -> `PlatformManager` | لا | مدير المنصة الذي اعتمد الرخصة. |
| `VerifiedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ الاعتماد. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب الرفض عند وجوده. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ التسجيل. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التحديث. |

---

### 1.12 `LicenseType` (فئة رخصة القيادة)
- **الوصف:** فئات رخص القيادة الصادرة من الإدارة العامة للمرور (عمومي درجة أولى - نقل ثقيل ومقطورات، عمومي درجة ثانية - نقل متوسط، خصوصي، إلخ).
- **الخصائص:** `LicenseTypeId` (PK), `TypeName`, `Description`, `Status`, `CreatedAt`, `UpdatedAt`.

---

### 1.13 `Role` (الدور الإداري/الوظيفي)
- **الوصف:** الأدوار المعيارية المحددة في النظام لتجميع الصلاحيات (مثل: مدير عام، مدقق توثيق، مشرف مالي، دعم فني).
- **الخصائص:** `RoleId` (PK), `RoleName` (Unique), `Description`, `Status`, `CreatedAt`, `UpdatedAt`.

---

### 1.14 `Permission` (الصلاحية الدقيقة)
- **الوصف:** الصلاحيات الذرية (Granular Permissions) في المنصة (مثل: `VerifyDocuments`, `ManageSettings`, `ApproveWithdrawals`, `HideRatings`).
- **الخصائص:** `PermissionId` (PK), `PermissionName` (Unique), `Description`.

---

## <a name="domain-2-service-providers--vehicles"></a>🚛 Domain 2: Service Providers & Vehicles (مقدمو الخدمة، المركبات، والوثائق)

يغطي هذا النطاق مواصفات الشاحنات والمقطورات، أنواع المركبات، وحدات القياس، والوثائق القانونية المرفقة بالمركبة (ملكية، تأمين، رخصة سير).

---

### 2.1 `Vehicle` (المركبة / الشاحنة)
- **الوصف:** الشاحنة أو وسيلة النقل المسجلة بواسطة السائق، والتي تُستخدم لتنفيذ رحلات النقل الميدانية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `VehicleId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للمركبة. |
| `DriverProfileId` | `Guid` / `UUID` | **FK** -> `DriverProfile` | نعم | السائق المشغل للمركبة (السائق يمكنه امتلاك عدة مركبات). |
| `VehicleTypeId` | `Guid` / `UUID` | **FK** -> `VehicleType` | نعم | نوع المركبة الأساسي. |
| `BodyTypeId` | `Guid` / `UUID` | **FK** -> `BodyType` | نعم | نوع هيكل المركبة أو المقطورة. |
| `PlateNumber` | `string(30)` / `VARCHAR(30)` | **Unique** | نعم | رقم لوحة المركبة مع رمز المحافظة وفئة اللوحة (نقل). |
| `Make` | `string(50)` / `VARCHAR(50)` | - | نعم | الشركة المصنعة للمركبة (مرسيدس، مان، ولو، إيسوزو، إلخ). |
| `Model` | `string(50)` / `VARCHAR(50)` | - | نعم | الطراز/الموديل (مثال: Actros, FMX, Forward). |
| `ManufactureYear` | `int` / `INTEGER` | - | نعم | سنة الصنع (سنة الموديل). |
| `Color` | `string(30)` / `VARCHAR(30)` | - | نعم | لون الكابينة أو المركبة الأساسي. |
| `Capacity` | `decimal(10,2)` / `NUMERIC(10,2)`| - | نعم | الحمولة القصوى للمركبة بالأرقام. |
| `MeasurementUnitId` | `Guid` / `UUID` | **FK** -> `MeasurementUnit` | نعم | وحدة قياس السعة التحميلية (طن، كجم). |
| `VehicleStatus` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | الحالة التشغيلية للمركبة:<br>• `Active` (نشطة وجاهزة)<br>• `Inactive` (غير نشطة/صيانة)<br>• `Suspended` (موقوفة إدارياً)<br>• `Retired` (خارج الخدمة نهائياً). |
| `VerificationStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة اعتماد المركبة إدارياً:<br>• `Pending` (قيد المراجعة)<br>• `Approved` (معتمدة)<br>• `Rejected` (مرفوضة). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إضافة المركبة. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل:**
  - لا يمكن تعيين مركبة في رحلة (`Trip`) إلا إذا كانت `VehicleStatus = Active` و `VerificationStatus = Approved`.
  - كل مركبة ترتبط بسائق واحد حالياً في النظام.

---

### 2.2 `VehicleType` (نوع المركبة)
- **الوصف:** تصنيف المركبات وفق الحجم والفئة اللوجستية العامة.
- **الخصائص:** `VehicleTypeId` (PK), `TypeName`, `Description`, `Status`, `CreatedAt`, `UpdatedAt`.
- **أمثلة الأنواع:** `Trailer` (تريلا/قاطرة ومقطورة), `MediumTruck` (دينا/نقل متوسط), `HeavyTruck` (لوري/شاحنة ثقيلة), `Pickup` (ونيت/شاص نقل خفيف), `Lowbed` (لوبد لنقل المعدات الثقيلة).

---

### 2.3 `BodyType` (نوع هيكل المركبة / المقطورة)
- **الوصف:** مواصفات الصندوق أو المقطورة الملائمة لنوعية البضائع.
- **الخصائص:** `BodyTypeId` (PK), `BodyTypeName`, `Description`, `Status`, `CreatedAt`, `UpdatedAt`.
- **أمثلة الهياكل:**
  - `Flatbed` (سطحة لنقل الحديد والرخام والحاويات).
  - `CurtainSide` (ستارة / جوانب).
  - `Refrigerated` (براد / ثلاجة لحفظ الخضار والأغذية والأدوية).
  - `BoxClosed` (صندوق مغلق محكم للبضائع العامة).
  - `Tanker` (صهريج / وايت لنقل السوائل والمشتقات).
  - `Tipper` (قلاب لنقل مواد البناء والرمال).

---

### 2.4 `VehicleDocument` (وثيقة المركبة الرسمية)
- **الوصف:** الوثائق والتراخيص القانونية المرفقة بالمركبة لإثبات ملكيتها وصلاحيتها للسير على الطرق.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `VehicleDocumentId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لوثيقة المركبة. |
| `VehicleId` | `Guid` / `UUID` | **FK** -> `Vehicle` | نعم | المركبة التابعة لها هذه الوثيقة. |
| `VehicleDocumentTypeId`| `Guid` / `UUID` | **FK** -> `VehicleDocumentType` | نعم | نوع وثيقة المركبة. |
| `DocumentNumber` | `string(50)` / `VARCHAR(50)` | - | نعم | الرقم التسلسلي للوثيقة (رقم الاستمارة/التأمين). |
| `IssueDate` | `DateOnly` / `DATE` | - | لا | تاريخ إصدار الوثيقة. |
| `ExpiryDate` | `DateOnly` / `DATE` | - | نعم | تاريخ انتهاء الوثيقة. |
| `FrontImage` | `string(500)` / `VARCHAR(500)` | - | نعم | صورة الوجه الأمامي لاستمارة أو وثيقة المركبة. |
| `BackImage` | `string(500)` / `VARCHAR(500)` | - | لا | صورة الوجه الخلفي. |
| `VerificationStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة اعتماد الوثيقة (`Pending`, `Approved`, `Rejected`). |
| `VerifiedBy` | `Guid` / `UUID` | **FK** -> `PlatformManager` | لا | مدير المنصة الذي دقق الوثيقة. |
| `VerifiedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التحقق. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب الرفض عند وجوده. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ الرفع. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التحديث. |

- **قاعدة العمل:** لكل مركبة وثيقة سارية واحدة فقط من كل نوع في آن واحد.

---

### 2.5 `VehicleDocumentType` (نوع وثيقة المركبة)
- **الوصف:** قائمة تصنيف وثائق الشاحنات المعتمدة رسمياً في المنصة.
- **الخصائص:** `VehicleDocumentTypeId` (PK), `TypeName`, `Description`, `IsRequired`, `Status`, `CreatedAt`, `UpdatedAt`.
- **الأنواع المعتمدة:**
  1. `VehicleRegistration` (استمارة / كرت ملكية المركبة).
  2. `VehicleOperatingCard` (كرت تشغيل المركبة للنقل البري).
  3. `VehicleInsurance` (وثيقة التأمين الإلزامي على المركبة).
  4. `PeriodicInspection` (شهادة الفحص الدوري للمركبة).

---

### 2.6 `MeasurementUnit` (وحدة القياس الموحدة)
- **الوصف:** الكيان المرجعي الموحد لجميع وحدات القياس المستخدمة في الحمولات والمركبات وطلبات النقل.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `MeasurementUnitId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لوحدة القياس. |
| `UnitName` | `string(50)` / `VARCHAR(50)` | - | نعم | اسم الوحدة (طن، كيلوجرام، كرتون، باليت، كيس، متر مكعب). |
| `UnitSymbol` | `string(10)` / `VARCHAR(10)` | - | نعم | الرمز الرياضي/التجاري للوحدة (طن، كجم، طبلية، m³). |
| `MeasurementUnitType` | `enum` / `VARCHAR(30)` | - | نعم | مجال استخدام الوحدة:<br>• `Weight` (للوزن: كجم، طن)<br>• `Capacity` (لسعة المركبات: طن، متر مكعب)<br>• `Quantity` (للأعداد والطرود: كرتون، كيس، برميل، حبة). |
| `Description` | `string(255)` / `VARCHAR(255)` | - | لا | وصف الوحدة واستخداماتها. |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | حالة الوحدة (`Active`/`Inactive`). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ الإنشاء. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التعديل. |

---

## <a name="domain-3-cargo--transport-requests"></a>📦 Domain 3: Cargo & Transport Requests (الحمولات، طلبات النقل، والنشر)

يمثل القلب اللوجستي لعمليات المنصة، حيث يفصل بوضوح بين البضاعة كمادة ملموسة، وبين طلب النقل كعملية تعاقدية قابلة لإعادة النشر والتفاوض.

---

### 3.1 `Cargo` (الحمولة / البضاعة)
- **الوصف:** البضائع أو المواد المطلوب نقلها، والمملوكة لحساب طالب خدمة النقل (تاجر).
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `CargoId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للحمولة. |
| `ServiceRequesterProfileId` | `Guid` / `UUID` | **FK** -> `ServiceRequesterProfile` | نعم | التاجر المالك للحمولة. |
| `CargoName` | `string(100)` / `VARCHAR(100)` | - | نعم | عنوان أو اسم مختصر للحمولة لسهولة الاستعراض. |
| `CargoTypeId` | `Guid` / `UUID` | **FK** -> `CargoType` | نعم | التصنيف النوعي للبضاعة. |
| `Description` | `string(1000)` / `VARCHAR(1000)` | - | لا | تفاصيل البضاعة ومواصفات التعبئة والتغليف. |
| `Weight` | `decimal(10,2)` / `NUMERIC(10,2)` | - | نعم | الوزن الإجمالي للبضاعة. |
| `MeasurementUnitId` | `Guid` / `UUID` | **FK** -> `MeasurementUnit` | نعم | وحدة قياس الوزن (طن، كجم). |
| `Quantity` | `decimal(10,2)` / `NUMERIC(10,2)` | - | لا | كمية الطرود أو الوحدات المنقولة. |
| `QuantityUnitId` | `Guid` / `UUID` | **FK** -> `MeasurementUnit` | لا | وحدة قياس الكمية (كرتون، كيس، باليت، إلخ). |
| `CargoImage` | `string(500)` / `VARCHAR(500)` | - | لا | صورة فوتوغرافية لمعاينة حالة الشحنة قبل النقل. |
| `CargoStatus` | `enum` / `VARCHAR(20)` | Default: `Draft` | نعم | حالة الحمولة في المنصة:<br>• `Draft` (مسودة قيد التجهيز)<br>• `Available` (جاهزة للطلب وغير مرتبطة)<br>• `Reserved` (محجوزة لطلب نقل نشط)<br>• `Cancelled` (ملغاة أو محذوفة من التاجر). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء سجل الحمولة. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تحديث. |

- **قواعد العمل:**
  - لا يمكن تعديل بيانات الحمولة إذا كانت حالتها `Reserved`.
  - لا يمكن حذف الحمولة إذا كانت مرتبطة بطلب نقل نشط.

---

### 3.2 `CargoType` (نوع الحمولة)
- **الوصف:** تصنيف أنواع البضائع اللوجستية وتحديد اشتراطات النقل المرتبطة بها.
- **الخصائص:** `CargoTypeId` (PK), `TypeName`, `Description`, `Status`, `CreatedAt`, `UpdatedAt`.
- **أمثلة الأنواع:**
  - `FoodSupplies` (مواد غذائية وتموينية).
  - `BuildingMaterials` (مواد بناء وحديد وأسمنت).
  - `AgriculturalCrops` (محاصيل وفواكه وخضروات).
  - `PetroleumProducts` (مشتقات نفطية وزيوت).
  - `CommercialGoods` (أجهزة إلكترونية وبضائع تجارية عامة).
  - `HeavyEquipment` (آليات ومعدات ثقيلة وقطع غيار).

---

### 3.3 `TransportRequest` (طلب النقل)
- **الوصف:** العملية اللوجستية التي يعلن فيها التاجر رغبته في نقل حمولة معينة من موقع تحميل إلى موقع تسليم بشروط ومواعيد وأجرة مقترحة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `TransportRequestId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لطلب النقل. |
| `CargoId` | `Guid` / `UUID` | **FK** -> `Cargo` | نعم | الحمولة المطلوب نقلها. |
| `PickupAddressId` | `Guid` / `UUID` | **FK** -> `Address` | نعم | العنوان الدقيق لموقع التحميل. |
| `DeliveryAddressId` | `Guid` / `UUID` | **FK** -> `Address` | نعم | العنوان الدقيق لموقع التسليم النهائي. |
| `RequestedPickupDateTime` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | التاريخ والوقت المطلوب لبدء تحميل الشحنة. |
| `RequestedDeliveryDateTime` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | التاريخ والوقت الأقصى المتوقع لتسليم الشحنة. |
| `VehicleTypeId` | `Guid` / `UUID` | **FK** -> `VehicleType` | نعم | نوع الشاحنة الإلزامي المطلوب لنقل الحمولة. |
| `BodyTypeId` | `Guid` / `UUID` | **FK** -> `BodyType` | لا | نوع الهيكل أو المقطورة المفضل (اختياري). |
| `RequiredCapacity` | `decimal(10,2)` / `NUMERIC(10,2)` | - | لا | السعة الدنيا المطلوبة في المركبة. |
| `MeasurementUnitId` | `Guid` / `UUID` | **FK** -> `MeasurementUnit` | لا | وحدة قياس السعة المطلوبة. |
| `ProposedFare` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | أجرة النقل المقترحة من التاجر بالعملة المعتمدة. |
| `RequestNote` | `string(1000)` / `VARCHAR(1000)` | - | لا | تعليمات خاصة بالطريق أو أوقات الدخول للمدن أو أرقام الاتصال بالمستودع. |
| `RequestStatus` | `enum` / `VARCHAR(30)` | Default: `Draft` | نعم | دورة حالة الطلب التشغيلية:<br>• `Draft` (مسودة)<br>• `Published` (منشور ومتاح للعروض)<br>• `Negotiating` (قيد التفاوض النشط)<br>• `Agreed` (تم الاتفاق وتحويله لرحلة)<br>• `Cancelled` (ملغى من التاجر)<br>• `Closed` (مغلق لانتهاء المدة دون تنفيذ). |
| `CancellationReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب إلغاء الطلب إذا أُلغي بعد النشر. |
| `CancelledAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت الإلغاء. |
| `CancelledBy` | `Guid` / `UUID` | **FK** -> `User.UserId` | لا | المستخدم الذي قام بعملية الإلغاء. |
| `ClosureReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب إغلاق الطلب دون تنفيذ. |
| `ClosedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت الإغلاق النهائي. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء الطلب. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل:**
  - لا يمكن تعديل الطلب أو حذفه إذا ارتبط باتفاق `Agreement` أو رحلة `Trip`.
  - عند نشر الطلب، تتغير حالة الحمولة المرتبطة تلقائياً إلى `Reserved`.

---

### 3.4 `RequestPublication` (عملية نشر طلب النقل)
- **الوصف:** يمثل كل محاولة نشر مستقلة لطلب النقل؛ مما يتيح إعادة نشر نفس الطلب عدة مرات بنطاقات استهداف مختلفة دون تكرار إنشاء الطلب.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `RequestPublicationId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لعملية النشر. |
| `TransportRequestId` | `Guid` / `UUID` | **FK** -> `TransportRequest` | نعم | طلب النقل المرتبط بالنشر. |
| `PublicationType` | `enum` / `VARCHAR(30)` | - | نعم | نطاق وطريقة الاستهداف المعتمدة:<br>• `SpecificDriver` (سائق محدد)<br>• `AllDrivers` (جميع السائقين المعتمدين)<br>• `SpecificOffice` (مكتب نقل محدد)<br>• `AllOffices` (جميع مكاتب النقل المسجلة). |
| `TargetDriverId` | `Guid` / `UUID` | **FK** -> `DriverProfile` | لا | السائق المستهدف بالاسم (إلزامي إذا كان الاستهداف SpecificDriver). |
| `TargetOfficeId` | `Guid` / `UUID` | **FK** -> `TransportOfficeProfile` | لا | مكتب النقل المستهدف بالاسم (إلزامي إذا كان الاستهداف SpecificOffice). |
| `PublishedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | تاريخ ووقت فتح النشر لمقدمي الخدمة. |
| `ExpiresAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ ووقت انتهاء صلاحية النشر المحدد من النظام تلقائياً. |
| `PublicationStatus` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | حالة النشر:<br>• `Active` (نشر نشط ومتاح للتقديم)<br>• `Expired` (انتهت فترته الزمنية دون اتفاق)<br>• `Cancelled` (أُلغي النشر لإعادة التوجيه). |

---

### 3.5 `RequestStatusHistory` (سجل تتبع حالات طلب النقل)
- **الوصف:** سجل تدقيق تاريخي غير قابل للتعديل يوثق كل انتقال في حالة طلب النقل لضمان الرقابة ومتابعة الأداء.
- **جدول الخصائص:** `RequestStatusHistoryId` (PK), `TransportRequestId` (FK), `PreviousStatus`, `NewStatus`, `ChangedBy` (FK -> `User`), `ChangedAt`, `ChangeReason`.

---

## <a name="domain-4-offers--agreements"></a>🤝 Domain 4: Offers & Agreements (عروض الأسعار والاتفاقيات)

يدير هذا النطاق عروض الأسعار المقدمة من السائقين ومكاتب النقل، التفاوض الشجري عبر العروض المقابلة، وتثبيت الاتفاق الملزم قانونياً وتشغيلياً.

---

### 4.1 `Offer` (عرض السعر / التفاوض)
- **الوصف:** عرض السعر المقدم لتنفيذ طلب النقل، ويشمل العروض الأولية والعروض المقابلة المتبادلة في سلسلة التفاوض.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `OfferId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للعرض. |
| `TransportRequestId` | `Guid` / `UUID` | **FK** -> `TransportRequest` | نعم | طلب النقل المرتبط بالعرض. |
| `RequestPublicationId` | `Guid` / `UUID` | **FK** -> `RequestPublication` | نعم | جلسة النشر التي قُدم العرض من خلالها. |
| `DriverProfileId` | `Guid` / `UUID` | **FK** -> `DriverProfile` | لا | السائق مقدم العرض (إما السائق أو المكتب). |
| `TransportOfficeProfileId`| `Guid` / `UUID` | **FK** -> `TransportOfficeProfile` | لا | مكتب النقل مقدم العرض (إما المكتب أو السائق). |
| `ParentOfferId` | `Guid` / `UUID` | **FK** -> `Offer.OfferId` | لا | العرض الأب الذي يمثل أصل التفاوض في العروض المقابلة (Threaded Negotiation). |
| `OfferedFare` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | الأجرة المقترحة في هذا العرض المحدد. |
| `OfferNote` | `string(500)` / `VARCHAR(500)` | - | لا | ملاحظات مقدم العرض (مثل: استعداد للتحميل الفوري، مقطورة مجهزة، إلخ). |
| `OfferStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة العرض:<br>• `Pending` (قيد النظر من الطرف الآخر)<br>• `Accepted` (تمت الموافقة عليه)<br>• `Rejected` (مرفوض)<br>• `Expired` (منتهي الصلاحية). |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب الرفض المسجل في حال رفض العرض. |
| `ExpiresAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ ووقت انتهاء صلاحية العرض المحددة نظامياً. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | تاريخ تقديم العرض. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل (Business Rules):**
  1. يجب تحديد إما `DriverProfileId` أو `TransportOfficeProfileId` حصرياً، ولا يجوز الجمع بينهما أو تركهما فارغين معاً.
  2. عند تقديم عرض مقابل، يتغير العرض السابق فوراً إلى `Rejected`، ويُنشأ سجل جديد في `Offer` مع تعيين `ParentOfferId = PreviousOfferId`.
  3. أول عرض يُقدم على طلب عام يترتب عليه إيقاف مؤقت لاستقبال عروض أخرى لإتاحة التفاوض المركز.

---

### 4.2 `Agreement` (الاتفاق النهائي الملزم)
- **الوصف:** العقد والاتفاق النهائي المتولد عن قبول عرض سعر معتمد وتأكيده رسمياً من قِبل التاجر ومقدم الخدمة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `AgreementId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للاتفاق. |
| `TransportRequestId` | `Guid` / `UUID` | **FK** -> `TransportRequest`, Unique | نعم | طلب النقل المنفذ (علاقة 1:1 صارمة). |
| `OfferId` | `Guid` / `UUID` | **FK** -> `Offer.OfferId`, Unique | نعم | العرض النهائي المعتمد المتفق عليه. |
| `AgreedFare` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | الأجرة النهائية المتفق عليها رسمياً. |
| `RequesterConfirmed` | `bool` / `BOOLEAN` | Default: `false` | نعم | تأكيد طالب الخدمة (التاجر) للشروط والاتفاق. |
| `ProviderConfirmed` | `bool` / `BOOLEAN` | Default: `false` | نعم | تأكيد مقدم الخدمة (السائق/المكتب) للشروط والاتفاق. |
| `AgreementStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة الاتفاق:<br>• `Pending` (بانتظار تأكيد الطرفين وسداد الضمان)<br>• `Confirmed` (مؤكد ومسدد وجاهز للرحلة)<br>• `Cancelled` (ملغى لعدم السداد أو نزاع مسبق). |
| `AgreedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ ووقت التوصل للاتفاق النهائي. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء السجل. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التحديث. |

- **قواعد العمل:**
  - لكل طلب نقل اتفاق واحد فقط (`Unique`).
  - لا ينتقل الاتفاق إلى `Confirmed` ولا تبدأ الرحلة الميدانية إلا بعد سداد أجرة النقل كاملة في المحفظة كضمان مالي.

---

## <a name="domain-5-trip--execution"></a>🛣️ Domain 5: Trip & Execution (الرحلات، التنفيذ، المشكلات، والتقييمات)

يغطي كافة العمليات الميدانية للرحلة، حركة الشاحنة، التتبع، إثباتات التحميل والتسليم (POD)، معالجة المشكلات الطارئة، وإغلاق الرحلة وتقييم الأطراف.

---

### 5.1 `Trip` (الرحلة الميدانية)
- **الوصف:** الكيان الميداني التشغيلي الممثل لعملية نقل البضاعة من موقع الشحن حتى التسليم.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `TripId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للرحلة. |
| `AgreementId` | `Guid` / `UUID` | **FK** -> `Agreement`, Unique | نعم | الاتفاق المنفذ (علاقة 1:1 مع الاتفاق المؤكد). |
| `DriverProfileId` | `Guid` / `UUID` | **FK** -> `DriverProfile` | نعم | السائق الفعلي المكلف بتنفيذ الرحلة. |
| `VehicleId` | `Guid` / `UUID` | **FK** -> `Vehicle` | نعم | الشاحنة المحددة لتنفيذ الرحلة. |
| `TripStatus` | `enum` / `VARCHAR(25)` | Default: `Scheduled` | نعم | حالات الرحلة التشغيلية:<br>• `Scheduled` (مجدولة ومؤكدة بانتظار التحرك)<br>• `Loading` (الشاحنة في موقع التحميل والتحميل جارٍ)<br>• `InTransit` (الشاحنة على الطريق متوجهة للتسليم)<br>• `Delivered` (تم تسليم البضاعة وتوثيق POD)<br>• `Closed` (مغلقة بعد اكتمال التسوية والتقييم)<br>• `Cancelled` (ملغاة لظروف طارئة موثقة). |
| `ActualPickupDateTime` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | التاريخ والوقت الفعلي لاكتمال تحميل البضاعة. |
| `ActualDeliveryDateTime`| `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | التاريخ والوقت الفعلي لتسليم البضاعة للمستلم. |
| `ClosedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ إغلاق الرحلة وتسويتها نهائياً. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء الرحلة. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل:**
  - السائق والمركبة يتم ربطهما فور إنشاء الرحلة، ويُمنع تغيير السائق بعد الإنشاء.
  - لا يمكن الانتقال إلى `Closed` إلا بعد استيفاء 3 شروط مجتمعة:
    1. أن تكون الحالة `Delivered`.
    2. اكتمال التقييم المتبادل أو انتهاء نافذته الزمنية.
    3. تنفيذ تسوية مستحقات مقدم الخدمة (`ProviderSettlement`) في المحفظة بحالة `Completed`.

---

### 5.2 `TripExecution` (سجل تفاصيل تنفيذ الرحلة وإثباتات التسليم POD)
- **الوصف:** الكيان المسؤول عن توثيق الأدلة الميدانية الرقمية للتحميل والتسليم (Proof of Delivery).
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف |
|---|---|---|:---:|---|
| `TripExecutionId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لسجل التنفيذ. |
| `TripId` | `Guid` / `UUID` | **FK** -> `Trip`, Unique | نعم | الرحلة التابع لها السجل (علاقة 1:1). |
| `LoadingStartedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت وصول الشاحنة وبدء التحميل. |
| `LoadingCompletedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت الانتهاء من رص وتغطية الحمولة. |
| `LoadingProofImage` | `string(500)` / `VARCHAR(500)` | - | لا | صورة إثبات اكتمال التحميل وربط الشحنة بالشاحنة. |
| `LoadingNote` | `string(500)` / `VARCHAR(500)` | - | لا | ملاحظات السائق أثناء التحميل (مثل: نقص طفيف، كراتين تالفة من المصنع). |
| `DeliveryStartedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | وقت الوصول إلى بوابة التسليم وبدء التنزيل. |
| `DeliveryCompletedAt`| `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | وقت اكتمال تفريغ واستلام الحمولة. |
| `DeliveryProofImage` | `string(500)` / `VARCHAR(500)` | - | لا | **صورة إثبات التسليم (POD):** بوليصة موقعة ومختومة أو صورة الشحنة بالمستودع. |
| `ReceiverName` | `string(100)` / `VARCHAR(100)` | - | لا | اسم الشخص المستلم الفعلي للبضاعة في الموقع. |
| `ReceiverPhone` | `string(20)` / `VARCHAR(20)` | - | لا | رقم هاتف الشخص المستلم. |
| `DeliveryNote` | `string(500)` / `VARCHAR(500)` | - | لا | ملاحظات عملية الاستلام والتفريغ. |
| `ExecutionNote` | `string(1000)` / `VARCHAR(1000)` | - | لا | تقرير عام حول ظروف الطريق وتحديات التنفيذ. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء سجل التنفيذ. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل:** إدخال `DeliveryProofImage` و `ReceiverName` إلزامي للانتقال إلى حالة `Delivered`.

---

### 5.3 `TripStatusHistory` (سجل حالات الرحلة)
- **الوصف:** التوثيق التاريخي الزمني لكافة مراحل الرحلة (Scheduled -> Loading -> InTransit -> Delivered -> Closed).
- **الخصائص:** `TripStatusHistoryId` (PK), `TripId` (FK), `PreviousStatus`, `NewStatus`, `ChangedBy` (FK -> `User`), `ChangedAt`, `ChangeReason`.

---

### 5.4 `TripLocation` (سجل تتبع مسار الرحلة)
- **الوصف:** إحداثيات الموقع الجغرافي اللحظي للشاحنة المسجلة أثناء مسار الرحلة لتوفير التتبع التاريخي واللحظي.
- **جدول الخصائص:** `TripLocationId` (PK), `TripId` (FK), `Latitude`, `Longitude`, `RecordedAt`.
- **قواعد العمل:**
  - التتبع اختياري ولا يعرقل استمرار الرحلة عند انقطاع الاتصال أو ضعف الإنترنت.
  - يستخرج آخر موقع لحظي من أحدث سجل تاريخي (OrderBy RecordedAt Desc).

---

### 5.5 `TripIssue` (البلاغات والمشكلات الطارئة أثناء الرحلة)
- **الوصف:** إدارة بلاغات الأعطال والمشكلات التي تواجه الشاحنة أو الشحنة لتمكين التدخل السريع من فريق إدارة المنصة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `TripIssueId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للبلاغ. |
| `TripId` | `Guid` / `UUID` | **FK** -> `Trip` | نعم | الرحلة التي وقعت فيها المشكلة. |
| `IssueType` | `enum` / `VARCHAR(30)` | - | نعم | نوع المشكلة اللوجستية:<br>• `VehicleIssue` (عطل ميكانيكي أو بنشر في الشاحنة)<br>• `CargoIssue` (تلف أو كسر أو انسكاب في البضاعة)<br>• `RouteIssue` (انقطاع الطريق، سيول، قطاع قبلي، إغلاق أمني)<br>• `DeliveryIssue` (رفض المستلم، إغلاق المستودع، اختلاف بضاعة)<br>• `Other` (أخرى). |
| `Description` | `string(1000)` / `VARCHAR(1000)` | - | نعم | شرح مفصل لطبيعة المشكلة والظروف الميدانية. |
| `ReportedBy` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم الذي أبلغ عن المشكلة (سائق أو تاجر). |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Open` | نعم | حالة معالجة البلاغ: `Open`, `InProgress`, `Resolved`, `Closed`. |
| `ResolutionNote` | `string(1000)` / `VARCHAR(1000)` | - | لا | الإجراء المتخذ لحل المشكلة وملاحظات التسوية (إلزامي عند الحل). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ تقديم البلاغ. |
| `ResolvedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت إنهاء المشكلة. |

---

### 5.6 `Rating` (التقييم المتبادل)
- **الوصف:** التقييم المتبادل بين التاجر ومقدم الخدمة بعد التسليم، لبناء سمعة رقمية وموثوقية عالية في السوق.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `RatingId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للتقييم. |
| `TripId` | `Guid` / `UUID` | **FK** -> `Trip` | نعم | الرحلة المقيمة. |
| `RatedBy` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم الذي قام بالتقييم. |
| `RatedUserId` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم الذي تم تقييم أدائه. |
| `RatingValue` | `int` / `INTEGER` | Check: 1 to 5 | نعم | درجة التقييم (من 1 إلى 5 نجوم). |
| `Comment` | `string(500)` / `VARCHAR(500)` | - | لا | تعليق وملاحظات نصية اختيارية. |
| `RatingStatus` | `enum` / `VARCHAR(20)` | Default: `Published` | نعم | حالة ظهور التقييم: `Published` (منشور), `Hidden` (مخفي إدارياً). |
| `HiddenReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب إخفاء التقييم بواسطة مدير المنصة إذا تضمن مخالفة للسياسات. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ التقييم. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ التعديل. |

- **قواعد العمل:**
  - قيد فريد: `Unique(TripId, RatedBy)` يمنع المستخدم من تقييم نفس الرحلة أكثر من مرة.
  - لا يمكن تقييم الرحلة إلا بعد وصولها إلى `Delivered`.
  - لا يحق للمستخدم تقييم نفسه (`Check: RatedBy != RatedUserId`).

---

## <a name="domain-7-communication--notifications"></a>📢 Domain 7: Communication & Notifications (سجلات التواصل والإشعارات)

يدير هذا النطاق سجلات الاتصال الخارجي المسموح بها، والإشعارات الفورية المنبثقة داخل التطبيق.

---

### 6.1 `CommunicationLog` (سجل التواصل الخارجي)
- **الوصف:** توثيق إجراء محاولات الاتصال والتنسيق الخارجي (مكالمة هاتفية، رسالة واتساب) بين أطراف النقل دون تخزين محتوى المكالمة أو الرسائل.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `CommunicationLogId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لسجل التواصل. |
| `TransportRequestId` | `Guid` / `UUID` | **FK** -> `TransportRequest` | لا | طلب النقل المرتبط بسياق التواصل. |
| `TripId` | `Guid` / `UUID` | **FK** -> `Trip` | لا | الرحلة المرتبطة بسياق التواصل. |
| `InitiatedBy` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم الذي نقر على زر الاتصال أو الواتساب. |
| `ContactedUserId` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم المستهدف بالتواصل. |
| `CommunicationType` | `enum` / `VARCHAR(20)` | - | نعم | قناة التواصل الميداني: <br>• `PhoneCall` (مكالمة هاتفية عبر GSM)<br>• `WhatsApp` (محادثة واتساب). |
| `CommunicationPurpose`| `enum` / `VARCHAR(30)` | - | نعم | الغرض التشغيلي للتواصل:<br>• `TransportCoordination` (تنسيق التحميل)<br>• `TripFollowUp` (متابعة مسار الرحلة)<br>• `DeliveryCoordination` (تنسيق الاستلام والتفريغ)<br>• `IssueResolution` (حل مشكلة طارئة)<br>• `Other` (أخرى). |
| `Notes` | `string(500)` / `VARCHAR(500)` | - | لا | ملاحظات نصية مختصرة ومجردة. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | وقت فتح قناة الاتصال. |

- **قواعد العمل:**
  - لا توجد أرقام اتصال متاحة بين الطرفين قبل `AgreementStatus = Confirmed` وسداد الضمان المالي.
  - لا يتم حفظ تسجيلات صوتية أو نصوص محادثات، فقط سجل الحدث التشغيلي.

---

### 6.2 `Notification` (الإشعارات النظامية الفورية)
- **الوصف:** الإشعارات والتنبيهات الموجهة للمستخدمين بشأن الأحداث التشغيلية والمالية والإدارية المهمة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `NotificationId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للإشعار. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId` | نعم | المستخدم المستلم للإشعار. |
| `NotificationType` | `enum` / `VARCHAR(30)` | - | نعم | تصنيف نوع الحدث:<br>• `Account` (توثيق الحساب، رفض، اعتماد)<br>• `TransportRequest` (طلب جديد، إلغاء)<br>• `Offer` (استلام عرض سعر جديد أو مقابل)<br>• `Agreement` (تأكيد الاتفاق النهائي)<br>• `Payment` (إيداع، تأكيد دفع، خصم)<br>• `Trip` (بدء الرحلة، وصول، تحميل، تسليم)<br>• `Rating` (إشعار تقييم جديد)<br>• `Issue` (فتح أو حل بلاغ)<br>• `Withdrawal` (اعتماد أو رفض سحب)<br>• `System` (إعلانات وصيانة النظام). |
| `NotificationChannel` | `enum` / `VARCHAR(20)` | - | نعم | القناة:<br>• `InApp` (تنبيه داخلي في التطبيق)<br>• `Push` (إشعار نظام الموبايل عبر FCM). |
| `Title` | `string(150)` / `VARCHAR(150)` | - | نعم | عنوان الإشعار المختصر. |
| `Message` | `string(500)` / `VARCHAR(500)` | - | نعم | نص الإشعار الكامل والتفصيلي. |
| `RelatedEntityType` | `string(50)` / `VARCHAR(50)` | - | لا | نوع الكيان المتربط (مثل: `Trip`, `Offer`, `VerificationRequest`). |
| `RelatedEntityId` | `Guid` / `UUID` | - | لا | معرف الكيان المرتبط لتمكين التوجيه التلقائي (Deep Linking) داخل التطبيق. |
| `IsRead` | `bool` / `BOOLEAN` | Default: `false` | نعم | مؤشر قراءة الإشعار. |
| `ReadAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ ووقت قراءة المستخدم للإشعار. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ الإرسال. |

---

## <a name="domain-8-platform-management--financials"></a>💰 Domain 8: Platform Management & Financials (الإدارة، التدقيق، الإعدادات، والمحافظ المالية)

يغطي الرقابة الإدارية الشاملة، سجل تدقيق العمليات الحساسة (Audit Log)، إعدادات النظام، والمحافظ الرقمية والوساطة المالية الضامنة (حجز الضمان، التسويات، الشحن، والسحب).

---

### 7.1 `PlatformManager` (مدير المنصة)
- **الوصف:** الكيان الممثل لحسابات الموظفين والمسؤولين الإداريين المخولين بمراجعة التوثيق وإدارة العمليات والمالية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `PlatformManagerId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لمدير المنصة. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | حساب الدخول المرتبط بالمدير (علاقة 1:1). |
| `ManagerName` | `string(100)` / `VARCHAR(100)` | - | نعم | الاسم الإداري للمسؤول. |
| `ManagerStatus` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | الحالة الوظيفية للمدير:<br>• `Active` (نشط ومفعل)<br>• `Inactive` (غير مفعل)<br>• `Suspended` (موقوف إدارياً). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ الإنشاء. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **قواعد العمل:** لا يمكن للمدير تنفيذ أي عملية إدارية أو مالية إذا كانت حالته `Inactive` أو `Suspended`.

---

### 7.2 `AdminActionLog` (سجل تدقيق العمليات الإدارية - Audit Log)
- **الوصف:** سجل رقابي صارم وغير قابل للحذف أو التعديل، يوثق كل إجراء إداري يتخذه مسؤولو المنصة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `AdminActionLogId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للعملية الإدارية. |
| `PlatformManagerId` | `Guid` / `UUID` | **FK** -> `PlatformManager` | نعم | المدير الإداري المنفذ للإجراء. |
| `ActionType` | `enum` / `VARCHAR(30)` | - | نعم | نوع الإجراء الإداري المتخذ:<br>• `Approve` (اعتماد توثيق / مركبة / سحب)<br>• `Reject` (رفض توثيق / رخصة / سحب)<br>• `Suspend` (إيقاف حساب أو مركبة)<br>• `Activate` (تنشيط حساب)<br>• `Hide` (إخفاء تقييم مخالف)<br>• `Update` (تعديل إعداد نظام)<br>• `AssignPermission` (منح صلاحية)<br>• `RevokePermission` (سحب صلاحية). |
| `TargetEntityType` | `string(50)` / `VARCHAR(50)` | - | نعم | نوع الكيان المستهدف (User, Vehicle, Rating, WithdrawalRequest, etc.). |
| `TargetEntityId` | `Guid` / `UUID` | - | لا | معرف السجل المستهدف بالإجراء الإداري. |
| `ActionDescription` | `string(1000)` / `VARCHAR(1000)` | - | لا | شرح ومبررات الإجراء المتخذ. |
| `IPAddress` | `string(45)` / `VARCHAR(45)` | - | لا | عنوان بروتوكول الإنترنت (IP v4/v6) للجهة المنفذة. |
| `UserAgent` | `string(255)` / `VARCHAR(255)` | - | لا | معلومات متصفح أو جهاز الإدارة المستخدم. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | Default: `NOW()` | نعم | تاريخ ووقت تسجيل العملية بدقة. |

- **قواعد العمل:** هذا الجدول محمي من أوامر الحذف أو التعديل (`Append-Only Table`).

---

### 7.3 `SystemSetting` (إعدادات النظام العامة)
- **الوصف:** معلمات وإعدادات النظام الديناميكية لضبط سياسات التشغيل والعمولات والمدد الزمنية دون الحاجة لإعادة نشر الكود.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `SystemSettingId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لإعداد النظام. |
| `SettingName` | `string(100)` / `VARCHAR(100)` | **Unique**, Index | نعم | الاسم الفريد للإعداد (مفتاح الإعداد بالإنجليزية). |
| `SettingValue` | `string(500)` / `VARCHAR(500)` | - | نعم | القيمة المخزنة نصياً لمرونة التمثيل. |
| `SettingType` | `enum` / `VARCHAR(20)` | - | نعم | نوع القيمة: `String`, `Integer`, `Boolean`, `Decimal`. |
| `Description` | `string(255)` / `VARCHAR(255)` | - | لا | توضيح الغرض التشغيلي من هذا الإعداد. |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | حالة الإعداد (`Active`/`Inactive`). |
| `UpdatedBy` | `Guid` / `UUID` | **FK** -> `PlatformManager` | لا | آخر مدير قام بتحديث الإعداد. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

- **أمثلة الإعدادات المعتمدة:**
  - `DefaultPublicationExpiryHours` = "48" (مدة صلاحية نشر طلب النقل).
  - `PlatformCommissionPercentage` = "5.0" (نسبة عمولة المنصة المقتطعة من أجر النقل).
  - `MaxActiveNegotiationsPerDriver` = "3" (الحد الأقصى للتفاوض النشط في وقت واحد).
  - `RequireProofOfDeliveryPhoto` = "true" (إلزامية صورة التسليم لإغلاق الرحلة).

---

### 7.4 `Wallet` (المحفظة الرقمية للمستخدم)
- **الوصف:** الحساب المالي الداخلي لكل مستخدم بالمنصة لإدارة الأرصدة، المدفوعات بالضمان، الشحن، والسحب.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `WalletId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للمحفظة. |
| `UserId` | `Guid` / `UUID` | **FK** -> `User.UserId`, Unique | نعم | المستخدم صاحب المحفظة (علاقة 1:1 صارمة). |
| `WalletStatus` | `enum` / `VARCHAR(20)` | Default: `Active` | نعم | حالة المحفظة:<br>• `Active` (نشطة ومفعلة للعمليات)<br>• `Frozen` (مجمدة بسبب نزاع أو اشتباه مالي)<br>• `Suspended` (موقوفة إدارياً). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء المحفظة. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تحديث. |

- **ملاحظة معمارية:** الرصيد الفعلي لا يُخزن كحقل قابل للتعديل المباشر، بل يُحسب ديناميكياً من مجموع حركات `WalletTransaction` لضمان النزاهة المحاسبية (Double-Entry Ledger Principle).

---

### 7.5 `WalletTransaction` (الحركة المالية / دفتر الأستاذ)
- **الوصف:** التوثيق المحاسبي الدقيق لكافة عمليات الخصم، الإيداع، حجز الضمان، وتحرير المستحقات في المحافظ.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `WalletTransactionId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد للحركة المالية. |
| `WalletId` | `Guid` / `UUID` | **FK** -> `Wallet` | نعم | المحفظة المعنية بالحركة. |
| `AgreementId` | `Guid` / `UUID` | **FK** -> `Agreement` | لا | الاتفاق المنفذ (في حال كانت الحركة دفعة رحلة أو تسوية). |
| `TransactionType` | `enum` / `VARCHAR(30)` | - | نعم | تصنيف العملية المالية:<br>• `Deposit` (إيداع رصيد بالمحفظة)<br>• `EscrowHold` (حجز ضمان أجر الرحلة من التاجر)<br>• `EscrowRelease` (تحرير أجر النقل لمقدم الخدمة بعد التسليم)<br>• `PlatformCommission` (اقتطاع عمولة المنصة)<br>• `Withdrawal` (سحب رصيد لحساب بنكي/صرافة)<br>• `Refund` (إرجاع مبلغ محجوز للتاجر عند الإلغاء). |
| `Amount` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | القيمة المالية للعملية بالريال اليمني/العملة المعتمدة. |
| `TransactionStatus` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة الحركة:<br>• `Pending` (معلقة)<br>• `Completed` (مكتملة ومؤكدة)<br>• `Failed` (فاشلة)<br>• `Reversed` (معكوسة). |
| `ReferenceNumber` | `string(100)` / `VARCHAR(100)` | **Unique** | لا | الرقم المرجعي البنكي أو رقم إشعار الحوالة الصادرة. |
| `Description` | `string(255)` / `VARCHAR(255)` | - | نعم | شرح العملية وسبب الخصم أو الإيداع. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ إنشاء الحركة. |
| `ProcessedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ المعالجة البنكية أو التسوية الفعلية. |

---

### 7.6 `RechargeRequest` (طلب شحن رصيد المحفظة)
- **الوصف:** طلب يقدمه التاجر أو المستخدم لإيداع مبالغ مالية في محفظته عبر التحويل البنكي أو شركات الصرافة المحلية.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `RechargeRequestId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لطلب الشحن. |
| `WalletId` | `Guid` / `UUID` | **FK** -> `Wallet` | نعم | المحفظة المراد تغذيتها بالرصيد. |
| `Amount` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | المبلغ المحول. |
| `PaymentMethod` | `string(50)` / `VARCHAR(50)` | - | نعم | طريقة الدفع المستخدمة (حوالة الكريمي، بنك التضامن، ون كاش، فلوسك، نقد، إلخ). |
| `ReferenceNumber` | `string(100)` / `VARCHAR(100)` | - | نعم | رقم الحوالة أو الإشعار البنكي. |
| `SenderName` | `string(100)` / `VARCHAR(100)` | - | نعم | اسم الشخص أو المنشأة المرسلة للحوالة. |
| `ProofImage` | `string(500)` / `VARCHAR(500)` | - | نعم | صورة سند الإيداع أو إشعار التحويل البنكي. |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة مراجعة الطلب: `Pending`, `Approved`, `Rejected`. |
| `ReviewedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ فحص الإشعار بواسطة المشرف المالي. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب رفض الطلب (سند مزور، رقم حوالة غير صحيح، إلخ). |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ تقديم الطلب. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |

---

### 7.7 `WithdrawalRequest` (طلب سحب رصيد من المحفظة)
- **الوصف:** طلب يقدمه مقدم الخدمة (سائق أو مكتب نقل) لسحب مستحقاته وأرباحه المكتملة إلى حسابه البنكي أو عبر شبكات الصرافة.
- **جدول الخصائص (Attributes):**

| الخاصية (Attribute) | نوع البيانات (.NET / PG) | القيد (Constraint) | إلزامي؟ | الوصف وقيم Enum |
|---|---|---|:---:|---|
| `WithdrawalRequestId` | `Guid` / `UUID` | **PK** | نعم | المعرف الفريد لطلب السحب. |
| `WalletId` | `Guid` / `UUID` | **FK** -> `Wallet` | نعم | المحفظة المسحوب منها المبلغ. |
| `Amount` | `decimal(14,2)` / `NUMERIC(14,2)` | - | نعم | المبلغ المطلوب سحبه. |
| `PaymentMethod` | `string(50)` / `VARCHAR(50)` | - | نعم | وسيلة استلام المستحقات (كريمي مميز، حساب بنكي، حوالة شبكة النجم، إلخ). |
| `AccountDetails` | `string(255)` / `VARCHAR(255)` | - | نعم | تفاصيل الحساب البنكي أو رقم الهوية والاسم الرباعي للاستلام عبر الصرافة. |
| `Status` | `enum` / `VARCHAR(20)` | Default: `Pending` | نعم | حالة السحب: `Pending`, `Approved`, `Processing`, `Completed`, `Rejected`. |
| `ReviewedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ اعتماد الطلب والتحويل المالي. |
| `RejectionReason` | `string(500)` / `VARCHAR(500)` | - | لا | سبب الرفض عند وجود عائق مالي أو بيانات حساب غير مطابقة. |
| `CreatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | نعم | تاريخ تقديم الطلب. |
| `UpdatedAt` | `DateTimeOffset` / `TIMESTAMPTZ` | - | لا | تاريخ آخر تعديل. |
