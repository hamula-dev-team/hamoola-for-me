# خطة التنفيذ المرحلية لمساري رخصة القيادة وإدارة المركبات (`Driver License & Vehicle Verification Implementation Plan`)

**تاريخ التحديث:** 2026-11-25  
**الحالة:** خطة تنفيذ محدثة بالقرارات المعتمدة **`Q1`–`Q5`** — **توثيق فقط (بانتظار المراجعة النهائية وإذن بدء التنفيذ البرمجي لـ `Phase A`)**  
**المراجع المعتمدة:**
- المتطلبات والتصميم التفصيلي لـ `Phase A`: [driver-license-vehicle-detailed-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/driver-license-vehicle-detailed-design.md)
- متطلبات رخصة القيادة: [driver-license-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-draft-requirements.md)
- متطلبات مسودة المركبة (`DR-002`, `DR-003`): [vehicle-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/vehicle-draft-requirements.md)
- القرارات المعمارية (`AD-013`–`AD-030`): [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md)
- المنسق النهائي الحالي: [FinalDriverVerificationCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs)

> [!NOTE]
> **إعادة استخدام البنية المشتركة:** تعتمد هذه الخطة بالكامل على البنية المنفذة في `Personal Identity Draft` (دورة المسودة، `EditVersion`، التجميد `AD-025`، الرفع المرحلي والتعويض `AD-020`/`AD-029`، `VerificationSnapshot` المجمدة، `VerificationCaseIngestionService`، و`AD-030`) دون إعادة بنائها. تركز هذه الوثيقة على الفروقات الخاصة بالبيانات والعلاقات والتخزين وقواعد الاعتماد والأهلية التشغيلية.

---

## 1. القرارات المعتمدة نهائياً (`Q1`–`Q5`)

1. **`Q1` — تعدد المركبات (`DriverProfile 1:N Vehicles`):**
   - اعتماد علاقة **`1:N`** بين السائق ومركباته الرسمية؛ يمكن للسائق امتلاك/تسجيل عدة مركبات، وكل مركبة مرتبطة بسائق مالك واحد.
   - يكفي وجود **مركبة واحدة معتمدة وصالحة تشغيلياً على الأقل** لاستيفاء شرط المركبة عند الاعتماد النهائي للسائق أو في الأهلية التشغيلية.
   - رفض أو انتهاء صلاحية إحدى المركبات لا يؤثر على حالة السائق (`Verified`) ولا على أهليته التشغيلية ما دامت لديه مركبة أخرى معتمدة وصالحة.
2. **`Q2` — وثيقة التأمين:**
   - تأجيل وثيقة التأمين خارج نطاق التنفيذ الحالي.
   - الاعتماد في هذه المرحلة على **كرت التسجيل والترخيص** و**إثبات الملكية** (بالإضافة إلى الصور الأربع).
   - تصميم نموذج وثائق المركبة بقابلية التوسع لإضافة التأمين مستقبلاً دون إعادة بناء دورة المركبات.
3. **`Q3` — أثر انتهاء الصلاحية (`VerificationStatus` مقابل `OperationalEligibility`):**
   - اعتماد **الخيار A**: تبقى `VerificationStatus = Verified` (و`VerifiedVersion`) بعد انتهاء صلاحية رخصة القيادة أو وثائق المركبات، ولا تُسقط حالة التوثيق بسبب مرور الزمن.
   - تتوقف **الأهلية التشغيلية (`OperationalEligibility`)** تلقائياً عند انتهاء صلاحية الرخصة أو انتهاء وثائق جميع مركبات السائق المعتمدة، وتعود الأهلية التشغيلية تلقائياً فور تجديد الوثائق واعتمادها.
4. **`Q4` — قيم `TrailerType` ومراجعة التوافق:**
   - استخدام قيم منظمة وقابلة للتوسعة لـ `TrailerType`.
   - مراجعة التوافق بين القاطرة والمقطورة والهيكل **يدوياً من الإدارة** في المرحلة الحالية، مع تأجيل مصفوفة التوافق الآلية.
5. **`Q5` — قضايا مراجعة القاطرة والمقطورة (`TractorWithTrailer`):**
   - إنشاء **قضيتي مراجعة مستقلتين**: `VehicleTractor` و`VehicleTrailer`، وربطهما بنفس **`VehicleCombination`**.
   - لا تُعتمد المجموعة ولا تُحتسب صالحة تشغيلياً إلا بعد **اعتماد الجزأين معاً** وتأكيد الإدارة لتوافقهما.
   - دعم الاستبدال الجزئي لاحقاً (تبديل القاطرة وحدها أو المقطورة وحدها) دون إعادة تقديم أو مراجعة الجزء الآخر.

---

## 2. مسار رخصة القيادة (`Driver License Draft`)

- **الاختصاص والارتباط:** حساب `Driver` فقط (`AccountType == Driver`)، بعلاقة **`1:1`** مع `DriverProfile` (`DR-001`)، وضمن ملكية `UserManagement` (`AD-015`).
- **البيانات المطلوبة (5 حقول فقط دون تكرار البيانات الشخصية أو حقل `LicenseStatus`):**
  - `LicenseNumber` (`string`), `LicenseType` (`HeavyTransport` | `PublicWorksVehicles` | `LightTransport`), `IssueDate` (`DateOnly`), `ExpiryDate` (`DateOnly` = `IssueDate.AddYears(5)`), `IssuingAuthority` (`string`).
- **الصور المطلوبة (`.jpg`/`.jpeg`/`.png` فقط):** `LicenseFrontImage` و`LicenseBackImage`.
- **التخزين والدورة:** جدول `driver_license_drafts` + الأعمدة الرسمية في `driver_profiles` (`DriverLicenseNumber`, `LicenseType`, `LicenseIssueDate`, `LicenseExpiryDate`, `LicenseIssuingAuthority`, `IsDriverLicenseApproved`, `ApprovedLicenseSnapshotId`, `OfficialLicenseVersion`)؛ مع السماح بتقديم رخصة منتهية لقرار الإدارة، والإبقاء على الرخصة الرسمية السابقة سارية أثناء مراجعة أي تعديل جديد.

---

## 3. مسار إدارة المركبات والتحقق منها (`Vehicle Management & Verification`)

- **الملكية والارتباط (`AD-015` + `Q1`):** ضمن موديول **`TransportResources`** (`transport_resources` schema) بعلاقة `Driver 1:N Vehicles` (معرّف `OwnerUserProfileId` على كل مركبة/مجموعة، دون كتابة مباشرة في `user_management`).
- **الأنواع المدعومة (`8` قيم `VehicleType` إجمالاً):**
  - **`VehicleIntegrated` (الأنواع المتكاملة السبعة):** `HeavyTruck`, `DumpTruck`, `RefrigeratedTruck`, `Dyna`, `Tanker`, `HeavyEquipmentCarrier`, `TractorOnly`.
  - **`VehicleTractor` + `VehicleTrailer` (النوع الثامن `TractorWithTrailer`):** يُقسّم إلى جزأين مستقلين مرتبطين بـ `VehicleCombinationId` (`Q5`)؛ ولكل جزء بياناته ووثائقه وصوره وقضية مراجعته المستقلة.
- **البيانات والوثائق:**
  - **بيانات المركبة المتكاملة والقاطرة (11 حقلاً إلزامياً):** `VehicleType`, `Make`, `Model`, `ManufactureYear`, `PlateNumber`, `ChassisNumber`, `Color`, `MaxPayload` (تُخزن بالكيلوجرام `kg` مع `PayloadUnit`), `VolumeCapacityCubicMeters` (`m³`), `BodyType` (القائمة الموحدة ذات الـ 9 أنواع).
  - **بيانات المقطورة:** نفس الحقول مع `TrailerType` المنظم والقابل للتوسعة (`Q4`) واستثناء `Make?`, `Model?`, `Color?`.
  - **الصور (`.jpg`/`.jpeg`/`.png` فقط):** 4 صور لكل مركبة متكاملة أو لكل جزء (`Front`, `Back`, `Side`, `PlateNumber`).
  - **الوثائق الرسمية المعتمدة (`Q2`):** كرت التسجيل والترخيص (`RegistrationCardNumber`, `IssuingAuthority`, `IssueDate`, `ExpiryDate?` + صورتا الوجهين) + إثبات الملكية (`OwnershipDeed` | `SaleContract` | `OfficialOwnershipDocument`). *(التأمين مؤجل مع قابلية التوسع)*.
- **الاستبدال الكامل والجزئي:** تبقى المركبة/المجموعة الرسمية الحالية سارية ومؤهلة تشغيلياً أثناء مراجعة البديل، ويُحفظ سجلها التاريخي بعد اعتماد البديل؛ وفي الاستبدال الجزئي (`Tractor` أو `Trailer`) لا يُعاد تقديم الجزء غير المستبدل (`Q5`) وتُراجع الإدارة التوافق يدوياً (`Q4`).

---

## 4. تكامل الإدارة والمراجعة (`Administration`)

- استقبال الطلبات في `VerificationCaseIngestionService` عبر القيم `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer` (مع ربط `VehicleCombinationId` لقضايا `VehicleTractor` و`VehicleTrailer` حسب `Q5`).
- إضافة عقود فصل المنسقين في `BuildingBlocks/Contracts/Verification/`:
  - `IDriverLicensePromotionCoordinator` و`IDriverLicenseActionRequiredCoordinator` (يُنفذان في `UserManagement`).
  - `IVehiclePromotionCoordinator` و`IVehicleActionRequiredCoordinator` (يُنفذان في `TransportResources`).
- توجيه `VerificationDecisionService` و`VerificationRetryWorker` حسب `DraftSubjectType` بحيث لا يصل أي طلب رخصة أو مركبة إلى منسق `PersonalIdentity`.

---

## 5. التمييز بين `VerificationStatus` و`OperationalEligibility` والربط النهائي للسائق

### أ) `VerificationStatus` (حالة توثيق السائق)
- **متى ينتقل السائق من `Unverified` إلى `Verified` (`VerifiedVersion = 1`):**
  عبر `FinalDriverVerificationCoordinator` عند اجتماع الشروط الثلاثة:
  1. `IsIdentityApproved == true`.
  2. `IsDriverLicenseApproved == true` (عبر التنفيذ الحقيقي لـ `IDriverLicenseVerificationStatusReader` في `UserManagement`).
  3. وجود **مركبة واحدة معتمدة وصالحة على الأقل** (أو `VehicleCombination` معتمدة بجزأيها القاطرة والمقطورة) عبر التنفيذ الحقيقي لـ `IDriverVehicleVerificationStatusReader` في `TransportResources`.
- **عدم إسقاط `Verified` (`Q3`):** لا تُسقط `VerificationStatus = Verified` ولا تتغير `VerifiedVersion` عند انتهاء صلاحية الرخصة أو أي مركبة لاحقاً، ولا عند إضافة/استبدال مركبة جديدة.

### ب) `OperationalEligibility` (الأهلية التشغيلية للسائق)
- يصبح السائق **مؤهلاً تشغيلياً** (مسموح له باستقبال وتنفيذ الرحلات والطلبات) فقط عند تحقق:
  1. `VerificationStatus == Verified`.
  2. رخصة القيادة الرسمية معتمدة وسارية (`LicenseExpiryDate >= Today`).
  3. وجود **مركبة معتمدة واحدة على الأقل** وثائقها سارية (`RegistrationCard.ExpiryDate is null or >= Today`) — وبالنسبة لـ `TractorWithTrailer`، يكون جزآ `VehicleCombination` معتمدين وساريي الصلاحية.
- **عند انتهاء الصلاحية أو رفض التحديث:** تتوقف `OperationalEligibility` للوحدة المنتهية (أو للسائق بأكمله إذا انتهت رخصته أو انتهت جميع مركباته المعتمدة)، وتعود `OperationalEligibility` تلقائياً فور اعتماد التجديد دون المساس بـ `VerificationStatus = Verified`.

---

## 6. مراحل التنفيذ والاعتماديات ومعايير القبول

| المرحلة | النطاق | التبعيات | معايير القبول |
|---|---|---|---|
| **Phase A: التصميم التفصيلي وعقود `BuildingBlocks`** *(مكتمل توثيقياً — بانتظار المراجعة)* | تصميم جداول `UserManagement` (الرخصة) و`TransportResources` (`1:N` للمركبات والمجموعات والوثائق)، تعريف `TrailerType` القابل للتوسع، وعقود المنسقين والأهلية التشغيلية في [driver-license-vehicle-detailed-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/driver-license-vehicle-detailed-design.md) | موافقة المستخدم على هذه الخطة المحدثة | مراجعة واعتماد وثيقة التصميم التفصيلي وعقود `BuildingBlocks` |
| **Phase B: تنفيذ Driver License Draft** | Domain + Migration + `DriverLicenseDraftService` + Endpoints + `DriverLicenseVerificationStatusReader` الحقيقي + منسقو الترقية والإجراء المطلوب | Phase A | نجاح Unit & Integration Tests لدورة الرخصة + اتساق `IssueDate`/`ExpiryDate` + قراءة حالة الاعتماد الحقيقية |
| **Phase C: تنفيذ Vehicle Management (`TransportResources`)** | `TransportResourcesDbContext` + Migration + `VehicleDraftService` (أنواع المركبات الـ 8: 7 متكاملة + قاطرة مع مقطورة، والهياكل الـ 9، و`1:N Vehicles`، و`VehicleCombination`، وكرت التسجيل وإثبات الملكية) + `DriverVehicleVerificationStatusReader` الحقيقي + الاستبدال الكامل والجزئي | Phase A | نجاح Unit & Integration Tests لتعدد المركبات، والمركبة المتكاملة، وقضيتي `VehicleTractor` + `VehicleTrailer` المرتبطتين بـ `VehicleCombination`، والاستبدال الجزئي والكامل |
| **Phase D: تكامل `Administration` والربط النهائي والأهلية التشغيلية** | توجيه `VerificationDecisionService` و`VerificationRetryWorker` حسب `DraftSubjectType` + استدعاء `FinalDriverVerificationCoordinator` + إزالة القارئين المؤقتين + خدمة فحص `OperationalEligibility` | Phase B و Phase C | صفر توجيه خاطئ لـ `PersonalIdentity`؛ بقاء السائق `Unverified` مع نقص أي شرط؛ ترقيته إلى `Verified` عند وجود 1 مركبة معتمدة صالحة على الأقل؛ توقف `OperationalEligibility` عند انتهاء الصلاحية مع بقاء `Verified` |
| **Phase E: الاختبارات الشاملة وE2E** | Migration QA على `hamoola_test` + اختبارات التزامن وRetry وIDOR + اختبار E2E كامل من تسجيل السائق حتى `Verified` والأهلية التشغيلية | Phase D | `100%` Pass لجميع حزم الحل + E2E كامل على `hamoola_dev` بعد Gate اعتماد |

---

## 7. ملاحظات تصميمية معتمدة في `Phase A`
- **قائمة `TrailerType` التسع المعتمدة (`Q4`):** اعتُمدت القيم التسع (`Flatbed`, `Box`, `Refrigerated`, `Tanker`, `Tipper`, `Lowbed`, `ContainerChassis`, `Curtainsider`, `Custom`) مع إبقاء `Custom` للمراجعة اليدوية.
- **`VehicleCombinationId?` في `VerificationCase`:** اعتُمدت إضافته لربط قضيتي القاطرة والمقطورة بنفس المجموعة مع سجل تاريخي للمراجعات في `vehicle_combination_compatibility_reviews`.
- **نطاقات التحقق الرقمية:** تبقى حدود سنة الصنع والحمولة والسعة قيماً مقترحة قابلة للتعديل عبر الإعدادات (`Options`) حتى مراجعة ملاءمتها لأنواع المركبات المختلفة.
