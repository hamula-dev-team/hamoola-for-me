# 03 — مصفوفة العلاقات ودرجات التعدد والقيود المرجعية (Relationships, Cardinalities & Integrity Constraints)

**تاريخ الاعتماد:** 2026-11-17  
**الإصدار:** Version 1.0 (معتمد وفق Chen Conceptual Stage 6 Corrected)  
**الحالة:** معتمد رسمياً (`Approved`)  
**المشروع:** منصة حمولة للخدمات اللوجستية (Hamoola Logistics Platform)

---

## 📌 1. نظرة عامة على شبكة العلاقات (Relationship Architecture)

يربط نموذج بيانات **منصة حمولة** بين **41 كياناً** عبر **59 علاقة منطقية** مصممة بعناية فائقة لضمان تكامل البيانات اللوجستية والمالية والإدارية، ومنع التكرار (Normalization - 3NF)، وتطبيق مبادئ السلامة المرجعية (Referential Integrity).

### تصنيف درجات التعدد المعتمدة:
1. **علاقات رأس برأس (1 : 1 أو 1 : 0..1):** تُستخدم لتوزيع تفاصيل الأدوار والملفات التشغيلية التخصصية دون تضخيم جدول المستخدم الأساسي.
2. **علاقات رأس بأطراف (1 : N):** تمثل النمط الأوسع في النموذج (مثل: مستخدم يمتلك عدة مركبات، طلب نقل يتلقى عدة عروض، رحلة تسجل عدة مواقع جغرافية).
3. **علاقات أطراف بأطراف (M : N):** مُحققة عبر جداول وسيطة رابطة (مثل: منح الأدوار والصلاحيات `Role` و `Permission`).
4. **علاقات انعكاسية وشجرية (Self-Referencing / Unary):** متمثلة في `ParentOfferId` لربط العروض المقابلة في سلسلة تفاوض متصلة.

---

## 📊 2. المصفوفة الشاملة لجميع العلاقات الـ 59

يوضح الجدول التالي كافة العلاقات المعتمدة في النظام، مع بيان الكيان الأب (Parent)، الكيان التابع (Child)، الحقل الرابط (Foreign Key)، درجة التعدد (Cardinality)، وسياسة الحذف والتعديل المرجعي (Referential Action):

| # | الكيان الأب (Parent) | الكيان التابع (Child) | الحقل الرابط (Foreign Key) | درجة التعدد | سياسة الحذف (On Delete) | سياسة التعديل (On Update) | الغرض التشغيلي والقواعد |
|:---:|---|---|---|:---:|:---:|:---:|---|
| **1** | `User` | `UserProfile` | `UserProfile.UserId` | 1 : 1 | `CASCADE` | `CASCADE` | ربط المستخدم الفرد بملفه التعريفي الشخصي. |
| **2** | `User` | `ServiceRequesterProfile` | `ServiceRequesterProfile.UserId` | 1 : 0..1 | `RESTRICT` | `CASCADE` | ربط المستخدم ببروفايل طالب الخدمة (التاجر). |
| **3** | `User` | `DriverProfile` | `DriverProfile.UserId` | 1 : 0..1 | `RESTRICT` | `CASCADE` | ربط المستخدم ببروفايل السائق التشغيلي. |
| **4** | `User` | `TransportOfficeProfile` | `TransportOfficeProfile.UserId` | 1 : 0..1 | `RESTRICT` | `CASCADE` | ربط المستخدم المسؤول بإدارة بروفايل مكتب النقل. |
| **5** | `User` | `PlatformManager` | `PlatformManager.UserId` | 1 : 0..1 | `RESTRICT` | `CASCADE` | ربط حساب المستخدم بدور مدير المنصة الإداري. |
| **6** | `User` | `Wallet` | `Wallet.UserId` | 1 : 1 | `RESTRICT` | `CASCADE` | لكل مستخدم محفظة مالية رقمية واحدة فقط بالمنصة. |
| **7** | `User` | `VerificationRequest` | `VerificationRequest.UserId` | 1 : N | `RESTRICT` | `CASCADE` | سجل طلبات التوثيق والتحقق المرفوعة من المستخدم. |
| **8** | `User` | `Notification` | `Notification.UserId` | 1 : N | `CASCADE` | `CASCADE` | الإشعارات المرسلة إلى المستخدم في التطبيق. |
| **9** | `User` | `CommunicationLog` (Initiated) | `CommunicationLog.InitiatedBy` | 1 : N | `RESTRICT` | `CASCADE` | توثيق المستخدم الذي بادر بالاتصال/الواتساب. |
| **10**| `User` | `CommunicationLog` (Contacted) | `CommunicationLog.ContactedUserId` | 1 : N | `RESTRICT` | `CASCADE` | توثيق المستخدم المستهدف بالمكالمة. |
| **11**| `User` | `TripIssue` (Reporter) | `TripIssue.ReportedBy` | 1 : N | `RESTRICT` | `CASCADE` | المستخدم الذي أبلغ عن عطل أو مشكلة في الرحلة. |
| **12**| `User` | `Rating` (Rater) | `Rating.RatedBy` | 1 : N | `RESTRICT` | `CASCADE` | المستخدم الذي أصدر التقييم. |
| **13**| `User` | `Rating` (Rated) | `Rating.RatedUserId` | 1 : N | `RESTRICT` | `CASCADE` | المستخدم الذي تم تقييم أدائه. |
| **14**| `User` | `RequestStatusHistory` | `RequestStatusHistory.ChangedBy` | 1 : N | `SET NULL` | `CASCADE` | المستخدم المتسبب في تعديل حالة طلب النقل. |
| **15**| `User` | `TripStatusHistory` | `TripStatusHistory.ChangedBy` | 1 : N | `SET NULL` | `CASCADE` | المستخدم المتسبب في تعديل حالة الرحلة. |
| **16**| `Address` | `UserProfile` | `UserProfile.AddressId` | 1 : N | `RESTRICT` | `CASCADE` | العنوان الجغرافي لسكن المستخدم الفرد. |
| **17**| `Address` | `TransportOfficeProfile` | `TransportOfficeProfile.AddressId` | 1 : N | `RESTRICT` | `CASCADE` | العنوان الجغرافي المعتمد لمقر مكتب النقل. |
| **18**| `Address` | `TransportRequest` (Pickup) | `TransportRequest.PickupAddressId` | 1 : N | `RESTRICT` | `CASCADE` | العنوان المعتمد لموقع شحن وتحميل البضاعة. |
| **19**| `Address` | `TransportRequest` (Delivery) | `TransportRequest.DeliveryAddressId` | 1 : N | `RESTRICT` | `CASCADE` | العنوان المعتمد لموقع تسليم وتفريغ البضاعة. |
| **20**| `BusinessType` | `ServiceRequesterProfile` | `ServiceRequesterProfile.BusinessTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تصنيف النشاط التجاري للتاجر (للحساب التجاري). |
| **21**| `BusinessType` | `TransportOfficeProfile` | `TransportOfficeProfile.BusinessTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تصنيف نشاط مكتب النقل والخدمات اللوجستية. |
| **22**| `VerificationRequest` | `VerificationDocument` | `VerificationDocument.VerificationRequestId` | 1 : N | `CASCADE` | `CASCADE` | الوثائق والمستندات المرفقة بطلب التوثيق المعين. |
| **23**| `DocumentType` | `VerificationDocument` | `VerificationDocument.DocumentTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تحديد نوع الوثيقة الرسمية (بطاقة، جواز، سجل). |
| **24**| `DriverProfile` | `DriverLicense` | `DriverLicense.DriverProfileId` | 1 : 1 | `RESTRICT` | `CASCADE` | رخصة القيادة المعتمدة الخاصة بالسائق. |
| **25**| `LicenseType` | `DriverLicense` | `DriverLicense.LicenseTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تصنيف فئة رخصة القيادة الصادرة من المرور. |
| **26**| `DriverProfile` | `Vehicle` | `Vehicle.DriverProfileId` | 1 : N | `RESTRICT` | `CASCADE` | الشاحنات والمركبات المسجلة بملف السائق. |
| **27**| `VehicleType` | `Vehicle` | `Vehicle.VehicleTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تصنيف نوع الشاحنة (تريلا، دينا، لوبد، ونيت). |
| **28**| `BodyType` | `Vehicle` | `Vehicle.BodyTypeId` | 1 : N | `RESTRICT` | `CASCADE` | نوع المقطورة أو هيكل الشاحنة (سطحة، براد، صندوق). |
| **29**| `MeasurementUnit` | `Vehicle` | `Vehicle.MeasurementUnitId` | 1 : N | `RESTRICT` | `CASCADE` | وحدة قياس السعة التحميلية للمركبة (طن، م³). |
| **30**| `Vehicle` | `VehicleDocument` | `VehicleDocument.VehicleId` | 1 : N | `CASCADE` | `CASCADE` | استمارة الملكية ووثائق التأمين المرفقة بالمركبة. |
| **31**| `VehicleDocumentType` | `VehicleDocument` | `VehicleDocument.VehicleDocumentTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تحديد نوع وثيقة المركبة (استمارة، تأمين، فحص). |
| **32**| `ServiceRequesterProfile` | `Cargo` | `Cargo.ServiceRequesterProfileId` | 1 : N | `RESTRICT` | `CASCADE` | الحمولات والبضائع المملوكة للتاجر. |
| **33**| `CargoType` | `Cargo` | `Cargo.CargoTypeId` | 1 : N | `RESTRICT` | `CASCADE` | تصنيف البضاعة المنقولة (أغذية، بناء، بترول، إلخ). |
| **34**| `MeasurementUnit` | `Cargo` (Weight) | `Cargo.MeasurementUnitId` | 1 : N | `RESTRICT` | `CASCADE` | وحدة قياس الوزن للبضاعة (طن، كيلوجرام). |
| **35**| `MeasurementUnit` | `Cargo` (Quantity) | `Cargo.QuantityUnitId` | 1 : N | `RESTRICT` | `CASCADE` | وحدة قياس عدد الطرود والكمية (كرتون، كيس، باليت). |
| **36**| `Cargo` | `TransportRequest` | `TransportRequest.CargoId` | 1 : 1 | `RESTRICT` | `CASCADE` | الحمولة المطلوب نقلها في طلب النقل. |
| **37**| `VehicleType` | `TransportRequest` | `TransportRequest.VehicleTypeId` | 1 : N | `RESTRICT` | `CASCADE` | نوع الشاحنة المشترطة لنقل الحمولة. |
| **38**| `BodyType` | `TransportRequest` | `TransportRequest.BodyTypeId` | 1 : N | `RESTRICT` | `CASCADE` | نوع الهيكل أو المقطورة المطلوب للطلب. |
| **39**| `MeasurementUnit` | `TransportRequest` | `TransportRequest.MeasurementUnitId` | 1 : N | `RESTRICT` | `CASCADE` | وحدة قياس السعة المطلوبة للطلب. |
| **40**| `TransportRequest` | `RequestPublication` | `RequestPublication.TransportRequestId` | 1 : N | `RESTRICT` | `CASCADE` | عمليات نشر طلب النقل وإعادة نشره. |
| **41**| `DriverProfile` | `RequestPublication` | `RequestPublication.TargetDriverId` | 1 : N | `RESTRICT` | `CASCADE` | السائق المستهدف حصرياً عند الاستهداف الفردي. |
| **42**| `TransportOfficeProfile`| `RequestPublication` | `RequestPublication.TargetOfficeId` | 1 : N | `RESTRICT` | `CASCADE` | مكتب النقل المستهدف حصرياً عند الاستهداف المكتبي. |
| **43**| `TransportRequest` | `RequestStatusHistory` | `RequestStatusHistory.TransportRequestId` | 1 : N | `CASCADE` | `CASCADE` | سجل التغيرات الزمنية في حالة طلب النقل. |
| **44**| `TransportRequest` | `Offer` | `Offer.TransportRequestId` | 1 : N | `RESTRICT` | `CASCADE` | عروض الأسعار المقدمة على طلب النقل. |
| **45**| `RequestPublication` | `Offer` | `Offer.RequestPublicationId` | 1 : N | `RESTRICT` | `CASCADE` | ربط العرض بجلسة النشر المحددة التي أرسل فيها. |
| **46**| `DriverProfile` | `Offer` | `Offer.DriverProfileId` | 1 : N | `RESTRICT` | `CASCADE` | السائق مقدم العرض (عند التقديم من سائق). |
| **47**| `TransportOfficeProfile`| `Offer` | `Offer.TransportOfficeProfileId` | 1 : N | `RESTRICT` | `CASCADE` | مكتب النقل مقدم العرض (عند التقديم من مكتب). |
| **48**| `Offer` | `Offer` (Counter-Offer)| `Offer.ParentOfferId` | 1 : N | `RESTRICT` | `CASCADE` | سلسلة التفاوض والعروض المقابلة الشجرية. |
| **49**| `TransportRequest` | `Agreement` | `Agreement.TransportRequestId` | 1 : 1 | `RESTRICT` | `CASCADE` | الاتفاق النهائي المبرم لطلب النقل (علاقة فريدة). |
| **50**| `Offer` | `Agreement` | `Agreement.OfferId` | 1 : 0..1 | `RESTRICT` | `CASCADE` | العرض المعتمد النهائي الذي تم الاتفاق عليه. |
| **51**| `Agreement` | `Trip` | `Trip.AgreementId` | 1 : 1 | `RESTRICT` | `CASCADE` | الرحلة الميدانية المتولدة عن الاتفاق المؤكد. |
| **52**| `DriverProfile` | `Trip` | `Trip.DriverProfileId` | 1 : N | `RESTRICT` | `CASCADE` | السائق المنفذ للرحلة الميدانية. |
| **53**| `Vehicle` | `Trip` | `Trip.VehicleId` | 1 : N | `RESTRICT` | `CASCADE` | الشاحنة المستخدمة في تنفيذ الرحلة. |
| **54**| `Trip` | `TripExecution` | `TripExecution.TripId` | 1 : 1 | `CASCADE` | `CASCADE` | سجل إثباتات التحميل والتسليم (POD) للرحلة. |
| **55**| `Trip` | `TripStatusHistory` | `TripStatusHistory.TripId` | 1 : N | `CASCADE` | `CASCADE` | سجل التتبع التاريخي لحالات الرحلة الميدانية. |
| **56**| `Trip` | `TripLocation` | `TripLocation.TripId` | 1 : N | `CASCADE` | `CASCADE` | نقاط التتبع الجغرافي المسجلة أثناء مسار الرحلة. |
| **57**| `Trip` | `TripIssue` | `TripIssue.TripId` | 1 : N | `RESTRICT` | `CASCADE` | البلاغات والأعطال الميدانية المسجلة بالرحلة. |
| **58**| `Trip` | `Rating` | `Rating.TripId` | 1 : N | `RESTRICT` | `CASCADE` | التقييمات المتبادلة بين طرفي الرحلة. |
| **59**| `Wallet` | `WalletTransaction` | `WalletTransaction.WalletId` | 1 : N | `RESTRICT` | `CASCADE` | الحركات المالية (حجز ضمان، تحرير، شحن، سحب). |
| **60**| `Agreement` | `WalletTransaction` | `WalletTransaction.AgreementId` | 1 : N | `RESTRICT` | `CASCADE` | العمليات المالية المرتبطة بأجر وضمان الاتفاق. |
| **61**| `Wallet` | `RechargeRequest` | `RechargeRequest.WalletId` | 1 : N | `RESTRICT` | `CASCADE` | طلبات شحن وإيداع الرصيد في المحفظة. |
| **62**| `Wallet` | `WithdrawalRequest` | `WithdrawalRequest.WalletId` | 1 : N | `RESTRICT` | `CASCADE` | طلبات سحب الأرباح والمستحقات من المحفظة. |
| **63**| `PlatformManager` | `AdminActionLog` | `AdminActionLog.PlatformManagerId`| 1 : N | `RESTRICT` | `CASCADE` | سجل العمليات الإدارية المنفذة بواسطة المدير. |
| **64**| `PlatformManager` | `SystemSetting` | `SystemSetting.UpdatedBy` | 1 : N | `SET NULL` | `CASCADE` | إعدادات النظام المحدثة بواسطة مدير المنصة. |
| **65**| `Role` | `Permission` | `RolePermission` (Grants) | M : N | `CASCADE` | `CASCADE` | مصفوفة منح الصلاحيات للأدوار الإدارية. |

---

## 🔒 3. قواعد السلامة المرجعية والنزاهة المعمارية (Referential Integrity Policies)

لضمان عدم حدوث تشوهات بيانات (Data Corruption) أو فقدان للأدلة القانونية والمالية:

### أ) سياسة المنع الصارم (`RESTRICT / NO ACTION`):
- تُطبق على جميع السجلات المالية والتعاقدية:
  - لا يمكن حذف مستخدم (`User`) لديه محفظة مالية (`Wallet`) أو طلبات نقل سابقة (`TransportRequest`) أو رحلات منفذة (`Trip`).
  - لا يمكن حذف اتفاق (`Agreement`) أو عرض (`Offer`) مرتبط بحركات مالية أو رحلة نشطة.
  - لا يمكن حذف نوع مركبة أو نوع حمولة إذا كان مرتبطاً بسجلات شاحنات أو طلبات جارية.

### ب) سياسة الحذف التتابعي المحكوم (`CASCADE`):
- تُطبق فقط على السجلات الفرعية المملوكة كلياً لسجل أب وتفقد قيمتها بدونه:
  - حذف طلب التوثيق (`VerificationRequest`) يحذف وثائقه المرفقة (`VerificationDocument`).
  - حذف الرحلة (`Trip`) - في بيئات الاختبار فقط - يحذف سجل تنفيذها (`TripExecution`) وتاريخ حالاتها (`TripStatusHistory`) ومواقع تتبعها (`TripLocation`).

### ج) سياسة الإلغاء المنطقي بدل الحذف الفيزيائي (`Soft Delete Principle`):
- لا يتم حذف الحسابات أو المركبات أو طلبات النقل فيزيائياً من قاعدة البيانات الإنتاجية، بل يتم استخدام حقول الحالة (`Status / AccountStatus / CargoStatus`) وتحويلها إلى `Cancelled` أو `Suspended` أو `Retired`.
