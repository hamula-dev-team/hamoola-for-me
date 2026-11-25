# تقرير التدقيق المعماري المحدود — حارس اعتماد رخصة القيادة (`Phase 4 — Driver License Approval Guard Audit`)

**تاريخ التقرير:** 2026-11-25  
**نتيجة التدقيق:** **تم رصد فجوة معمارية حقيقية (`ARCHITECTURAL GAP FOUND`)** — لم يُنفَّذ أي تعديل برمجي بانتظار موافقتك على المقترح المعماري أدناه.

---

## 1. ملخص النتيجة الأساسية
يتحقق `FinalDriverVerificationCoordinator` حالياً في [FinalDriverVerificationCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs#L63-L64) من شرط رخصة القيادة عبر:
```csharp
bool isLicenseApproved = profile.DriverProfile is not null &&
                         !string.IsNullOrWhiteSpace(profile.DriverProfile.DriverLicenseNumber);
```
**هذا الشرط غير كافٍ معمارياً** ولا يثبت اعتماد الإدارة لرخصة القيادة.

---

## 2. الإجابات التفصيلية على أسئلة التدقيق

### 1. هل `DriverProfile.DriverLicenseNumber` يمثل اعتماداً رسمياً أم مجرد وجود رقم رخصة؟
- **يمثل وجود رقم رخصة فقط، وليس اعتماداً رسمياً.**
- **الدليل من الكود:**
  - في [UserProfileApplicationService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs#L114-L118) و[PostgreSqlDriverProfileStore.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/PostgreSqlDriverProfileStore.cs#L63)، يستطيع السائق كتابة `DriverLicenseNumber` مباشرة في `user_management.driver_profiles` عبر تحديث الملف الشخصي (`UpdateMyProfileAsync`) **دون أي مراجعة أو اعتماد من الإدارة**.
  - كيان [DriverProfile.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DriverProfile.cs#L1-L24) لا يحتوي أي حقل لاعتماد الرخصة (مثل `IsLicenseApproved` أو `ApprovedLicenseSnapshotId`).

### 2. ما الحقل أو الحالة التي تثبت اعتماد الرخصة حالياً؟
- **لا يوجد حالياً أي حقل أو حالة معتمدة تثبت اعتماد رخصة القيادة في `UserManagement`**، لأن مسودة رخصة القيادة المستقلة (`DriverLicenseDraft`) لم تُبنَ بعد (محجوزة لمرحلة لاحقة بعد إغلاق مسودة الهوية الشخصية).

### 3. هل يمكن الوصول إلى `Verified` دون اعتماد الرخصة؟
- **نظرياً نعم بمجرد تفعيل قارئ المركبة الحقيقي:** إذا كان لدى السائق `DriverLicenseNumber` غير معتمد (مكتوب عبر `UserProfileApplicationService`) مع هوية معتمدة ومركبة معتمدة، فإن `FinalDriverVerificationCoordinator` سيعتبر `isLicenseApproved = true` ويرقّي السائق إلى `Verified` رغم عدم اعتماد الرخصة إدارياً.
- **عملياً الآن:** قارئ المركبة المؤقت (`DriverVehicleVerificationStatusReader`) يعيد `IsVehicleApproved = false`، لذا لا يمكن لأي سائق الوصول إلى `Verified` حالياً عبر DI، لكن الفجوة في حارس الرخصة نفسه قائمة ويجب إغلاقها قبل الانتقال.

### 4. هل توجد مسارات أخرى تتجاوز `FinalDriverVerificationCoordinator`؟
- **لا.** تم فحص جميع مواضع `"Verified"` و`VerifiedVersion` في `Modules/` و`BuildingBlocks/`:
  - [VerificationPromotionCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L134-L167): يرقّي غير السائقين فقط، ويحوّل `Driver` حصراً إلى `IFinalDriverVerificationCoordinator`.
  - [FinalDriverVerificationCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs#L137-L166): هو الموضع الوحيد الذي يرقّي السائق إلى `Verified`.

### 5. هل زيادة `VerifiedVersion` محمية من التكرار والتزامن؟
- **نعم.** توجد حماية مزدوجة: فحص `if (profile.VerificationStatus == "Verified")` + تحديث ذري مشروط `ExecuteUpdateAsync` بشرط `WHERE verification_status != 'Verified'`.

### 6. هل اعتماد الهوية وحدها لحسابات غير السائقين ما زال يعمل وفق السياسة المعتمدة؟
- **نعم.** `Individual`, `Commercial`, `TransportOffice`, `TransportCompany` تُرقّى إلى `Verified` (`VerifiedVersion = 1`) عند اعتماد الهوية فقط، وقد نجحت اختباراتها التكاملية (`Phase6_04`, `Phase8`).

---

## 3. المقترح المعماري الأدنى لإغلاق الفجوة (للموافقة قبل التنفيذ)

لإغلاق الفجوة بنفس النمط المعماري النظيف المعتمد لـ `IDriverVehicleVerificationStatusReader` و**دون أي Migration جديدة**:

1. **إضافة عقد قراءة اعتماد الرخصة في `BuildingBlocks/Contracts/Verification/IDriverLicenseVerificationStatusReader.cs`:**
   - `GetDriverLicenseVerificationStatusAsync(Guid userId, Guid userProfileId, CancellationToken cancellationToken)`
   - يعيد `DriverLicenseVerificationStatusResult(bool IsAvailable, bool IsDriverLicenseApproved, string? ErrorMessage = null)`.
2. **تنفيذ قارئ مؤقت مغلق آمن (`Fail-Closed Placeholder`) في `UserManagement` (`DriverLicenseVerificationStatusReader`):**
   - يعيد `(IsAvailable: true, IsDriverLicenseApproved: false)` حتى يتم بناء `DriverLicenseDraft` الفعلي واعتمادها إدارياً.
   - **بذلك يمتنع اعتبار `DriverProfile.DriverLicenseNumber` غير المعتمد كاعتماد رسمي.**
   - وعند تنفيذ `DriverLicenseDraft` لاحقاً، يُستبدل التنفيذ المؤقت بقراءة حالة الاعتماد الرسمي للرخصة (`IsLicenseApproved`) دون تغيير `FinalDriverVerificationCoordinator` أو العقد.
3. **تحديث `FinalDriverVerificationCoordinator`:**
   - استبدال فحص `!string.IsNullOrWhiteSpace(profile.DriverProfile.DriverLicenseNumber)` باستدعاء `_licenseStatusReader.GetDriverLicenseVerificationStatusAsync(...)`.
   - معالجة `IsAvailable == false` أو الاستثناءات كـ `IsTransientFailure = true` لإعادة المحاولة (مثل المركبة)، وعدم الترقية إلى `Verified` عند `IsDriverLicenseApproved == false`.
4. **تسجيل `IDriverLicenseVerificationStatusReader` في `UserManagementModuleExtensions.cs`.**

---

## 4. الاختبارات اللازمة عند الموافقة على التنفيذ
1. وجود `DriverProfile.DriverLicenseNumber` غير معتمد (حتى مع هوية معتمدة ومركبة معتمدة) **لا** يؤدي إلى `Verified` ويبقى `VerifiedVersion = 0`.
2. تقديم رخصة دون اعتمادها **لا** يؤدي إلى `Verified`.
3. تعذر قراءة حالة الرخصة (`IsAvailable = false` أو استثناء) يعيد `IsTransientFailure = true` دون تغيير الحالة.
4. اعتماد الرخصة الفعلي (`IsDriverLicenseApproved = true`) مع اعتماد الهوية والمركبة يؤدي إلى `Verified` (`VerifiedVersion = 1`) مرة واحدة فقط.
5. `Retry` لا يكرر زيادة `VerifiedVersion`، ولا توجد مسارات جانبية تتجاوز الحارس.

---

## 5. تأكيدات الضوابط
- لم يتم تعديل أي كود أو اختبارات أثناء هذا التدقيق.
- لم يتم الاتصال بـ `hamoola_dev` أو تطبيق أي Migration عليها.
- لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 5`.

