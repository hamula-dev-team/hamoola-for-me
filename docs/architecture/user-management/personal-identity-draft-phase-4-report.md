# تقرير تنفيذ Phase 4 — الترقية، الإصدارات، التوافق التاريخي، وحارس السائق النهائي (`Personal Identity Draft — Phase 4 Report`)

**تاريخ التقرير:** 2026-11-25  
**الحالة النهائية:** **`PHASE 4 COMPLETED`**

---

## 1. ملخص التنفيذ
تم تنفيذ نطاق `Phase 4` بالكامل وفق خطة التنفيذ المعتمدة [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md) والتصميم التفصيلي [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md) وقرارات `AD-013`–`AD-030`:
- ترقية الهوية الرسمية المهيكلة إلى `UserProfile` (`OfficialIdentityPayload`, `OfficialIdentityVersion`, `IsIdentityApproved`, `ApprovedIdentitySnapshotId`) حصراً بعد اعتماد الإدارة.
- الفصل التام بين `VerifiedVersion` (أهلية المستخدم/السائق النهائية) و`OfficialIdentityVersion` (إصدار الهوية الرسمية المهيكلة) مع ضمان Idempotency.
- التوافق الآمن مع اللقطات التاريخية غير المهيكلة (`FullName` فقط) دون تقسيم الاسم أو إنشاء `OfficialIdentityPayload` ناقص أو زيادة `OfficialIdentityVersion`.
- تنفيذ `IFinalDriverVerificationCoordinator` (`FinalDriverVerificationCoordinator`) في `UserManagement` و`IDriverVehicleVerificationStatusReader` المؤقت (`DriverVehicleVerificationStatusReader`) في `TransportResources` وتسجيلهما في DI دون أي مراجع دائرية.

---

## 2. الملفات الجديدة والمعدلة

### ملفات جديدة
- [FinalDriverVerificationCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs)
- [DriverVehicleVerificationStatusReader.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs)
- [Phase4PromotionVersionsAndDriverGuardTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase4/Phase4PromotionVersionsAndDriverGuardTests.cs)
- [Phase4DiAndDriverGuardIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase4/Phase4DiAndDriverGuardIntegrationTests.cs)

### ملفات معدلة
- [VerificationPromotionCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs)
- [UserManagementModuleExtensions.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs)
- [ModuleRegistration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/TransportResources/ModuleRegistration.cs)
- **تحديث اختبارات التكامل المتأثرة بقرار السائق (`Driver` لا يُرقّى بالهوية وحدها) وحالات الهوية غير السائقة:**
  - [AdministrationPhase6LiveVerificationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Administration/AdministrationPhase6LiveVerificationIntegrationTests.cs)
  - [Phase8RejectedDocumentGuardIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase8/Phase8RejectedDocumentGuardIntegrationTests.cs)
  - [Phase7CoordinationAndRetryFaultTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7CoordinationAndRetryFaultTests.cs)
  - [AdministrationVerificationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Administration/AdministrationVerificationIntegrationTests.cs)

---

## 3. تفاصيل Official Identity Promotion
- لا تتغير البيانات الرسمية في `UserProfile` عند حفظ المسودة أو تعديلها أو تقديمها أو رفضها.
- في `VerificationPromotionCoordinator.PromoteVerifiedProfileAsync`:
  - حجز انتقال `VerificationRequest.RequestStatus` إلى `"Approved"` ذرياً عبر `ExecuteUpdateAsync` (`WHERE RequestStatus != 'Approved'`) لمنع التكرار عند `Retry`/`Restart`.
  - استخراج `PersonalIdentityPayload` (الـ 12 حقلاً) من `VerificationSnapshot.SnapshotDataPayload` وحفظه في `OfficialIdentityPayload`, وتعيين `IsIdentityApproved = true`, `ApprovedIdentitySnapshotId = snapshotId`, واشتقاق `UserProfile.FullName` من الأجزاء الأربعة.

---

## 4. تفاصيل `VerifiedVersion` و`OfficialIdentityVersion`
- **`VerifiedVersion`:** يبدأ من `0`، يصبح `1` عند أول اعتماد نهائي فقط (لغير السائقين عند اعتماد الهوية؛ وللسائق عند تحقق الهوية + الرخصة + المركبة)، ولا يزيد عند تحديثات الهوية اللاحقة أو `Retry`/`Restart`.
- **`OfficialIdentityVersion`:** يبدأ من `0`، يصبح `1` عند أول اعتماد لهوية مهيكلة، ويزيد `+1` عند كل تحديث هوية جديد معتمد (مع التحقق `ApprovedIdentitySnapshotId != snapshotId`)، ولا يزيد عند اعتماد Snapshot تاريخية غير مهيكلة أو عند `Retry`/`Restart`.

---

## 5. تفاصيل Legacy Snapshot Compatibility
- عند اعتماد `VerificationSnapshot` قديمة تحتوي `FullName` فقط (بدون الحقول الـ 12):
  - يُضبط `IsIdentityApproved = true` و`ApprovedIdentitySnapshotId = snapshotId`.
  - يبقى `OfficialIdentityPayload = null` و`OfficialIdentityVersion = 0`.
  - لا يُقسّم `FullName` القديم آلياً، ولا تُعدّل `VerificationSnapshot.SnapshotDataPayload` أو `SnapshotSha256`.
  - لا يُضاف `IdentitySchemaVersion` ولا `LegacyCombinedProfile`.

---

## 6. تفاصيل `IFinalDriverVerificationCoordinator`
- نُفّذ في `FinalDriverVerificationCoordinator`:
  - يتحقق من `IsIdentityApproved && ApprovedIdentitySnapshotId.HasValue` ومن اعتماد رخصة القيادة (`DriverProfile.DriverLicenseNumber`) ومن حالة المركبة عبر `IDriverVehicleVerificationStatusReader`.
  - يلتزم بحدود الموديولات (`AD-030`) دون أي كتابة مباشرة في `transport_resources` أو `administration`.
  - عند تحقق الشروط الثلاثة، يُنفذ تحديثاً ذرياً مشروطاً `WHERE verification_status != 'Verified'` لرفع `VerificationStatus = "Verified"` و`VerifiedVersion = 1` مرة واحدة فقط.

---

## 7. تفاصيل `IDriverVehicleVerificationStatusReader` المؤقت
- نُفّذ في `TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs`:
  - يعيد `(IsAvailable: true, IsVehicleApproved: false)` مؤقتاً حتى بناء `VehicleDraft` الفعلي في `TransportResources`.
  - في `FinalDriverVerificationCoordinator`: إذا أعاد القارئ `IsAvailable == false` أو رمى استثناءً عابراً، تُعاد نتيجة `Succeeded = false, IsTransientFailure = true` دون اعتبار المركبة مرفوضة ودون تغيير `VerifiedVersion`.

---

## 8. تفاصيل Dependency Injection
- `UserManagementModuleExtensions`: تسجيل `IFinalDriverVerificationCoordinator` -> `FinalDriverVerificationCoordinator` (`Scoped`).
- `TransportResources/ModuleRegistration`: تسجيل `IDriverVehicleVerificationStatusReader` -> `DriverVehicleVerificationStatusReader` (`Scoped`).
- `Hamoola.API/Program.cs` (Composition Root): يجمع الموديولين دون أي مراجع دائرية؛ وثبت حل الاعتمادات عبر `Phase4DiAndDriverGuardIntegrationTests`.

---

## 9. نتائج Driver Verification Guard
- اعتماد هوية السائق وحدها يُبقي `VerificationStatus = "Unverified"` و`VerifiedVersion = 0` مع `IsIdentityApproved = true` و`OfficialIdentityVersion = 1`.
- وجود الهوية والرخصة بدون مركبة معتمدة يُبقي السائق `Unverified`.
- تعذر قراءة المركبة (`IsAvailable = false` أو استثناء) يُبقي الحالة قابلة لإعادة المحاولة (`IsTransientFailure = true`) ثم يعتمد السائق مرة واحدة (`VerifiedVersion = 1`) عند توفر المركبة واعتمادها.
- حسابات `Individual`, `Commercial`, `TransportOffice`, `TransportCompany` تستمر في مسار اعتمادها الطبيعي (`Verified` عند اعتماد الهوية).

---

## 10–12. نتائج Build والاختبارات

| الحزمة | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | — | — | — |
| **`Hamoola.UserManagement.Tests`** (تشمل 4 اختبارات شاملة في `Phase4PromotionVersionsAndDriverGuardTests`) | **151** | **0** | **0** | **151** |
| **`Hamoola.Administration.Tests`** | **36** | **0** | **0** | **36** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** (تشمل `Phase4DiAndDriverGuardIntegrationTests` و`Phase6_04` و`Phase8`) | **136** | **0** | **0** | **136** |

---

## 13–17. قواعد البيانات، الاختلافات، والضوابط
- **قواعد البيانات التي تم الاتصال بها:** `hamoola_unit_tests` (`localhost:5434`) و`hamoola_test` (`localhost:5434`).
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.
- **ملاحظة/حدود الحالية:** التحقق من `DriverLicense` داخل `FinalDriverVerificationCoordinator` يقرأ حالياً `DriverProfile.DriverLicenseNumber` حتى بناء `DriverLicenseDraft` الفعلي لاحقاً، والتحقق من المركبة يستخدم `DriverVehicleVerificationStatusReader` المؤقت حتى بناء `VehicleDraft` الفعلي (بما فيه منطق `TractorWithTrailer`) في `TransportResources`.
- **تأكيد Git والمرحلة التالية:** لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 5`.

**`PHASE 4 COMPLETED`**

