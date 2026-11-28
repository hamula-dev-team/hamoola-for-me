# تقرير تدقيق: دعم حساب مكتب النقل (TransportOffice) في Identity وUserManagement

**التاريخ:** 2026-11-22  
**المُدقِّق:** Lead Engineer / Senior Backend Auditor  
**النطاق:** `Hamoola.Identity` + `Hamoola.UserManagement` + الاختبارات  
**الحالة:** مراجعة مطلوبة قبل أي تنفيذ

---

## A. الملخص التنفيذي (Executive Summary)

| جانب | الحالة |
|---|---|
| التسجيل (Registration) | ✅ مدعوم بالكامل |
| إنشاء الملف الشخصي (Profile Creation) | ✅ مدعوم — `TransportOfficeProfile` entity موجودة ومسجّلة |
| عرض الملف الشخصي (GetMyProfile) | ⚠️ **جزئي** — البيانات المتخصصة `null` دائماً لا يوجد عرض لها في `BuildProfileView` |
| تعديل الملف (UpdateMyProfile) | ⚠️ **محظور بالكامل** — `HasCompatibleSections` ترفض كل شيء لـ TransportOffice |
| رفع المستندات (Document Upload) | ❌ **مستحيل** — `AllowedDocumentTypes` ترجع `HashSet` فارغاً |
| متطلبات التوثيق (Verification Requirements) | ❌ **غير مدعوم** — `IsVerificationSupported` تستثني TransportOffice صراحةً |
| تقديم للتوثيق (Submit Verification) | ❌ **غير مدعوم** — ترجع `RequirementsNotSupported` |
| مراجعة التوثيق (Verification Review) | ❌ لا تظهر في قائمة المراجعة |
| اختبارات HTTP Integration | ⚠️ **اختبار واحد فقط** — `GetAccountTypes` يتحقق من وجود TransportOffice في القائمة |
| اختبارات Unit | ⚠️ **لا توجد** اختبارات مخصصة لـ TransportOffice |

**الخلاصة:** مكتب النقل يمكنه التسجيل وإنشاء حساب Identity وملف `UserProfile` أساسي، لكنه **لا يستطيع** ملء أي بيانات متخصصة أو تقديم مستندات أو طلب التوثيق. الملف يظهر فارغاً ومجمّداً بعد التسجيل.

---

## B. التنفيذ الموجود حالياً (What Is Actually Implemented)

### B1. طبقة Identity

| المكوّن | الحالة | ملاحظة |
|---|---|---|
| `AccountType` enum | ✅ | يحتوي على `TransportOffice = 3` |
| `RegisterRequest` | ✅ | يقبل `AccountType.TransportOffice` |
| `ApplicationUser` | ✅ | لا يفرّق بين أنواع الحسابات |
| OTP Flow | ✅ | مشترك لجميع أنواع الحسابات |
| Provisioning | ✅ | `IdentityAccountProvisioningService` لا يحتاج نوع الحساب |

### B2. طبقة UserManagement

| المكوّن | الملف | الحالة | ملاحظة |
|---|---|---|---|
| `UserProfileType.TransportOffice` | `UserProfile.cs` | ✅ | enum value موجودة |
| `UserAccountType.TransportOffice` | `RegistrationProcess.cs` | ✅ | enum value موجودة |
| `TransportOfficeProfile` record | `UserProfile.cs` | ✅ | موجودة — لكن **بلا حقول متخصصة** (فارغة) |
| `ITransportOfficeProfileStore` | `IUserProfileStores.cs` | ✅ | Interface موجود — `FindByUserProfileId` + `TryCreate` فقط (بدون `TryUpdate`) |
| `InMemoryTransportOfficeProfileStore` | `InMemoryProfileStores.cs` | ✅ | مسجّل في InMemory |
| `ProfileTypeResolver` | `ProfileTypeResolver.cs` | ✅ | يحوّل `(TransportOffice, null) → UserProfileType.TransportOffice` |
| `UserProfileCreationService` | `UserProfileCreationService.cs` | ✅ | يستدعي `transportOfficeProfileStore.TryCreate(...)` |
| `RegistrationEligibilityService` | `RegistrationEligibilityService.cs` | ✅ | يقبل `TransportOffice` ولا يتطلب `RequesterProfileType` |
| الـ API endpoint لأنواع الحسابات | `RegistrationApiEndpoints.cs` | ✅ | يعرض `TransportOffice` في `GET /api/user-management/account-types` |

---

## C. تدفق التسجيل — خطوة بخطوة

```
[الخطوة 1] GET /api/user-management/account-types
  ✅ TransportOffice مدرج في القائمة المُعادة

[الخطوة 2] POST /api/user-management/registrations/phone/validate
  ✅ لا يرتبط بنوع الحساب

[الخطوة 3] POST /api/user-management/registrations
  ✅ AccountType="TransportOffice", RequesterProfileType=null
  ✅ RegistrationEligibilityService يقبله
  ✅ تُرسَل OTP للهاتف

[الخطوة 4] POST .../otp/verify
  ✅ مشترك لجميع الأنواع

[الخطوة 5] POST .../complete { Password }
  ✅ Identity Account يُنشَأ
  ✅ TransportOfficeProfile يُنشَأ (فارغ)
  
[الخطوة 6] ما بعد التسجيل — ❌ الحصار الكامل
  ❌ لا يمكن رفع أي مستند
  ❌ لا يمكن تعديل الملف بأي بيانات
  ❌ لا يمكن طلب التوثيق
```

---

## D. نموذج ملف مكتب النقل (TransportOffice Profile Model)

### D1. ما هو موجود

```csharp
// UserProfile.cs — الكيان الأساسي المشترك
public sealed class UserProfile
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string FullName { get; set; }
    public UserAccountType AccountType { get; init; }     // TransportOffice
    public RequesterProfileType? RequesterProfileType { get; init; }  // null
    public UserProfileType ProfileType { get; init; }     // UserProfileType.TransportOffice
    public IdentityProfileData? IdentityData { get; set; } // ⚠️ مقيّد بـ HasCompatibleSections
    // ...
}

// الملف المتخصص — فارغ تماماً
public sealed record TransportOfficeProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId);
// ← لا حقول تجارية، لا مستندات، لا بيانات
```

### D2. ما هو مفقود من نموذج البيانات

بناءً على نموذج أعمال منصة حمولة، يحتاج مكتب النقل إلى:

| الحقل المفقود | الوصف | مقارنة |
|---|---|---|
| `OfficeName` | اسم المكتب التجاري | موجود في CommercialRequester كـ `BusinessName` |
| `CommercialRegistrationNumber` | رقم السجل التجاري | موجود في CommercialRequester |
| `LicenseNumber` | رقم ترخيص مكتب النقل | خاص بمكتب النقل |
| `LicenseExpiryDate` | تاريخ انتهاء الترخيص | خاص بمكتب النقل |
| `OperatingRegions` | مناطق العمل | خاص بمكتب النقل |
| `ContactPerson` | الشخص المفوّض | مشابه لـ `AuthorizedRepresentativeData` |
| `OfficeAddress` | عنوان المكتب | خاص بمكتب النقل |
| أنواع المستندات المرخّصة | صورة ترخيص المكتب، السجل التجاري | مفقودة كلياً |

---

## E. البيانات التجارية والمستندات

### E1. أنواع المستندات الحالية (`ProfileDocumentType` enum)

```
PersonalPhoto, IdentityFront, IdentityBack, IdentitySelfie,
CommercialRegistryFront, CommercialRegistryBack, CommercialRegistryPdf, TaxCard,
RepresentativeAuthorization,
DriverLicenseFront, DriverLicenseBack,
VehicleFront, VehicleBack, VehicleSide, VehiclePlate
```

**مفقود لمكتب النقل:**
- `OfficeCommercialLicense` — رخصة مكتب النقل
- `OfficeRegistryDocument` — السجل التجاري للمكتب
- لا يوجد `ProfileDocumentType` خاص بمكتب النقل

### E2. المشكلة الجوهرية في `AllowedDocumentTypes`

```csharp
// UserProfileApplicationService.cs:422-456
private static IReadOnlySet<ProfileDocumentType> AllowedDocumentTypes(UserProfileType profileType) =>
    profileType switch
    {
        UserProfileType.IndividualRequester => new HashSet<ProfileDocumentType> { ... },
        UserProfileType.CommercialRequester => new HashSet<ProfileDocumentType> { ... },
        UserProfileType.Driver              => new HashSet<ProfileDocumentType> { ... },
        _                                   => new HashSet<ProfileDocumentType>()   // ← TransportOffice يقع هنا!
    };
```

**النتيجة:** `UploadDocumentAsync` يرفض كل أنواع المستندات لمكتب النقل بـ `InvalidDocumentType`.

---

## F. جرد الـ APIs — جدول شامل

### F1. Registration APIs (مشتركة — مدعومة لـ TransportOffice)

| Method | Route | Auth | TransportOffice | HTTP Test | Unit Test |
|---|---|---|---|---|---|
| GET | `/api/user-management/account-types` | None | ✅ مُدرج | ✅ | — |
| POST | `/api/user-management/registrations/phone/validate` | None | ✅ | ✅ | — |
| POST | `/api/user-management/registrations` | None | ✅ AccountType="TransportOffice" | ✅ (Merchant tests) | ✅ |
| GET | `/api/user-management/registrations/{id}` | Reg Token | ✅ | ✅ | ✅ |
| POST | `/api/user-management/registrations/{id}/otp/verify` | Reg Token | ✅ | ✅ | — |
| POST | `/api/user-management/registrations/{id}/otp/resend` | Reg Token | ✅ | ✅ | — |
| POST | `/api/user-management/registrations/{id}/complete` | Reg Token | ✅ TransportOffice profile يُنشأ | ✅ (Merchant) | ✅ |
| POST | `/api/user-management/registrations/{id}/access/refresh` | Reg Token | ✅ | ✅ | — |
| POST | `/api/user-management/registrations/recover` | None | ✅ | ✅ | — |

### F2. Profile APIs (مقيّدة أو مكسورة لـ TransportOffice)

| Method | Route | Auth | TransportOffice | المشكلة | HTTP Test | Unit Test |
|---|---|---|---|---|---|---|
| GET | `/api/user-management/profiles/me` | JWT | ⚠️ | يُعيد ملفاً فارغاً، لا `TransportOfficeView` | ✅ (عام) | ✅ (عام) |
| PUT | `/api/user-management/profiles/me` | JWT | ⚠️ | يقبل `FullName` فقط، يرفض كل البيانات الأخرى | ✅ (عام) | ✅ (عام) |
| POST | `/api/user-management/profiles/me/documents/{type}` | JWT | ❌ | `AllowedDocumentTypes` فارغ → `InvalidDocumentType` | ✅ (عام) | ✅ (عام) |
| GET | `/api/user-management/profiles/me/documents/{id}/content` | JWT | ✅ | لا مشكلة (لكن لا مستندات موجودة) | ✅ (عام) | — |
| DELETE | `/api/user-management/profiles/me/documents/{id}` | JWT | ✅ | لا مشكلة (لكن لا مستندات موجودة) | — | — |

### F3. Verification APIs (غير مدعومة لـ TransportOffice)

| Method | Route | Auth | TransportOffice | المشكلة | HTTP Test |
|---|---|---|---|---|---|
| GET | `/api/user-management/verifications/requirements` | JWT | ❌ | `RequirementsNotSupported` (422) | ✅ (عام) |
| POST | `/api/user-management/verifications` | JWT | ❌ | `RequirementsNotSupported` (422) | ✅ (عام) |
| GET | `/api/user-management/verifications/me` | JWT | ⚠️ | يُعيد حالة فارغة (لا توثيق) | ✅ (عام) |
| GET | `/api/user-management/verifications/{id}` | JWT | ⚠️ | يُعيد 404 | — |
| GET | `/api/user-management/verifications/review-queue` | Reviewer | ❌ | لا يظهر في قائمة المراجعة أبداً | ✅ (عام) |
| GET | `/api/user-management/verifications/{id}/review` | Reviewer | ❌ | لا توثيق موجود | — |
| POST | `/api/user-management/verifications/{id}/approve` | Reviewer | ❌ | لا توثيق موجود | — |
| POST | `/api/user-management/verifications/{id}/reject` | Reviewer | ❌ | لا توثيق موجود | — |
| POST | `/api/user-management/verifications/{id}/reopen` | Reviewer | ❌ | لا توثيق موجود | — |

---

## G. تغطية الاختبارات

### G1. اختبارات HTTP Integration (Hamoola.Api.IntegrationTests)

| الاختبار | نوع حساب المختبَر | يغطي TransportOffice؟ |
|---|---|---|
| `GetAccountTypes_ReturnsAllTypes` | — | ✅ نعم |
| تسجيل — start/verify/complete | Merchant (CommercialRequester) | ⚠️ جزئياً (flow مشترك) |
| `GetMyProfile_ReturnsProfile` | Merchant | ❌ لا |
| `UploadDocument_CommercialPdf` | Merchant | ❌ لا |
| `GetVerificationRequirements` | Merchant | ❌ لا |
| `SubmitVerification` | Merchant | ❌ لا |

**ملخص:** اختبار واحد فقط يذكر TransportOffice صراحةً. جميع اختبارات Flow الكاملة تستخدم Merchant.

### G2. اختبارات Unit

| ملف الاختبار | يغطي TransportOffice؟ |
|---|---|
| `UserProfileCreationTests.cs` | ✅ لا توجد إشارة صريحة (لكن ProfileTypeResolver مختبَر بشكل عام) |
| `ProfileVerificationTests.cs` | ⚠️ سطر واحد في `ProfileFixture.ToAccountType()` |
| `RegistrationOrchestrationTests.cs` | ❌ لا |
| `CompleteRegistrationTests.cs` | ❌ لا |

### G3. ما هو غائب كلياً من الاختبارات

```
❌ تسجيل TransportOffice كامل (OTP → Complete) عبر HTTP
❌ GetMyProfile لـ TransportOffice — التحقق من بنية الاستجابة
❌ UploadDocument لـ TransportOffice — التحقق من رفضه (مع الرسالة المناسبة)
❌ GetVerificationRequirements لـ TransportOffice — التحقق من RequirementsNotSupported
❌ SubmitVerification لـ TransportOffice — يجب أن يرجع 422
❌ unit tests: ProfileTypeResolver مع TransportOffice
❌ unit tests: HasCompatibleSections مع TransportOffice
❌ unit tests: AllowedDocumentTypes مع TransportOffice
```

---

## H. مراجعة المعمارية والـ SOLID

### H1. مخالفات Open/Closed Principle (OCP)

| المكان | الكود الإشكالي | الوصف |
|---|---|---|
| `UserProfileApplicationService.AllowedDocumentTypes()` | `_ => new HashSet<ProfileDocumentType>()` | Catch-all فارغ — TransportOffice خفيّ |
| `ProfileVerificationApplicationService.IsVerificationSupported()` | `profileType is IndividualRequester or CommercialRequester or Driver` | قائمة بيضاء صريحة تستثني TransportOffice |
| `ProfileVerificationApplicationService.FindMissingFields()` | لا `else if` لـ TransportOffice | يتجاهل TransportOffice في حالة Submit |
| `ProfileVerificationApplicationService.BuildSnapshot()` | لا TransportOffice data في الـ Snapshot | نفس المشكلة |
| `UserProfileApplicationService.BuildProfileView()` | لا `TransportOfficeView` في `UserProfileView` | لا توجد حاوية للبيانات المتخصصة |
| `UpdateMyProfileRequest` | لا `TransportOfficeData` | لا يمكن تمرير بيانات مكتب النقل |

### H2. مخالفة Single Responsibility — `ProfileVerificationApplicationService`

هذه الكلاس تحتوي على `FindMissingFields` و`BuildRequirements` و`BuildSnapshot` وكلها switch/if بمنطق مختلف لكل نوع حساب. إضافة TransportOffice تعني تعديل ثلاث دوال على الأقل — علامة على SRP/OCP violation.

### H3. الديون التقنية المقصودة (Known — Acceptable)

- `ITransportOfficeProfileStore` لا يملك `TryUpdate` — مقصود لأن الملف فارغ حالياً.
- `BuildProfileView` لا يُعيد `TransportOfficeView` — مقصود لأنه لا حقول بعد.

---

## I. الميزات المفقودة (Gaps)

### I1. النموذج الأساسي للبيانات — مفقود كلياً

| ما هو مفقود | الموقع المطلوب |
|---|---|
| حقول `TransportOfficeProfile` (اسم المكتب، الترخيص، المناطق...) | `Domain/Entities/UserProfile.cs` |
| `TransportOfficeProfileData` record في contracts | `ProfileManagementContracts.cs` |
| `TransportOfficeProfileView` في API Response | `ProfileManagementContracts.cs` |
| `UpdateMyProfileRequest` بـ `TransportOfficeData?` | `ProfileManagementContracts.cs` |

### I2. أنواع المستندات — مفقودة

| ما هو مفقود | الموقع المطلوب |
|---|---|
| `OfficeLicense` أو `OfficeCommercialRegistry` في `ProfileDocumentType` enum | `Domain/Entities/ProfileVerification.cs` |
| `AllowedDocumentTypes` case لـ TransportOffice | `UserProfileApplicationService.cs` |

### I3. دعم التوثيق — مفقود كلياً

| ما هو مفقود |
|---|
| `IsVerificationSupported` تُرجع `true` لـ TransportOffice |
| `FindMissingFields` branch لـ TransportOffice |
| `BuildRequirements` branch لـ TransportOffice |
| `BuildSnapshot` يلتقط بيانات TransportOffice |
| `CollectDocumentIds` يضيف مستندات TransportOffice |

### I4. `ITransportOfficeProfileStore` — ناقص

```csharp
// الحالي — يفتقر إلى TryUpdate
public interface ITransportOfficeProfileStore
{
    TransportOfficeProfile? FindByUserProfileId(Guid userProfileId);
    bool TryCreate(TransportOfficeProfile profile);
    // ❌ bool TryUpdate(TransportOfficeProfile profile); — مفقود
}
```

### I5. خيارات الـ UpdateMyProfile لـ TransportOffice

```csharp
// الحالي — يرفض كل البيانات
UserProfileType.TransportOffice => request.IdentityData is null &&
    request.CommercialRegistryData is null && ...
// ❌ لا يوجد TransportOfficeData field في UpdateMyProfileRequest
```

---

## J. الأخطاء المؤكّدة (Confirmed Bugs)

| رقم | الخطأ | الموقع | الأثر |
|---|---|---|---|
| BUG-TO-01 | `AllowedDocumentTypes` ترجع `HashSet` فارغاً لـ TransportOffice — رسالة الخطأ `InvalidDocumentType` مضللة | `UserProfileApplicationService.cs:456` | لا يمكن رفع أي مستند |
| BUG-TO-02 | `IsVerificationSupported` تستثني TransportOffice صراحةً دون مسار بديل | `ProfileVerificationApplicationService.cs:605` | 422 `RequirementsNotSupported` دون تفسير |
| BUG-TO-03 | `BuildProfileView` لا يقرأ `TransportOfficeProfile` من المخزن — الـ store يُستدعى فقط في `FindExistingSubtype` | `UserProfileApplicationService.cs:276` | الملف يُعرض فارغاً حتى بعد إضافة بيانات |
| BUG-TO-04 | `UpdateMyProfile` يرفض `IdentityData` لـ TransportOffice — المالك لا يمكنه حتى تعديل اسمه الكامل في IdentityData | `UserProfileApplicationService.cs:384` | المكتب لا يمكنه توثيق هويته الشخصية |

> ملاحظة: BUG-TO-04 قد يكون **تصميمياً** — يتطلب قرار Product: هل يحتاج مكتب النقل لـ IdentityData؟

---

## K. تبعيات الموديولات المستقبلية

| موديول مستقبلي | التبعية على TransportOffice |
|---|---|
| `Hamoola.Fleet` | يحتاج `TransportOfficeProfile.Id` كـ ForeignKey لإدارة الأسطول |
| `Hamoola.Dispatch` | يحتاج حالة التوثيق (Verified) لقبول الطلبات |
| `Hamoola.Contracts` | يحتاج بيانات المكتب التجارية لإصدار العقود |
| `Hamoola.Payments` | يحتاج بيانات المكتب المالية |
| `Hamoola.Ratings` | يحتاج `TransportOfficeProfile.Id` |

> **تحذير:** تأخير تعريف `TransportOfficeProfile` حقوله الجوهرية الآن سيُعقّد migration في المستقبل عند إضافة EF Core.

---

## L. Backlog الميزات الموصى به (مرتّب حسب الأولوية)

### TO-01 — تعريف نموذج البيانات الأساسي لمكتب النقل
**الأولوية:** P0 — الأساس الذي تعتمد عليه كل الميزات التالية  
**Story Points:** 3  
**Acceptance Criteria:**
- [ ] `TransportOfficeProfileData` record يحتوي على: `OfficeName`, `CommercialRegistrationNumber`, `LicenseNumber`, `LicenseExpiryDate`, `OfficeAddress`, `OperatingRegions[]`, `ContactPersonName`, `ContactPersonPhone`
- [ ] `TransportOfficeProfile` يحتوي على `TransportOfficeProfileData?` و `AuthorizedRepresentativeData?`
- [ ] `ITransportOfficeProfileStore` يضيف `TryUpdate`
- [ ] `InMemoryTransportOfficeProfileStore` يُنفّذ `TryUpdate`
- [ ] لا تعديل على Interface العام لـ `UserProfileView` بعد — يؤجّل إلى TO-02

---

### TO-02 — دعم أنواع مستندات مكتب النقل
**الأولوية:** P0  
**Story Points:** 2  
**Acceptance Criteria:**
- [ ] إضافة `ProfileDocumentType.OfficeLicense` و `OfficeCommercialRegistry` إلى الـ enum
- [ ] `AllowedDocumentTypes` يحتوي case لـ `TransportOffice` بالأنواع المناسبة
- [ ] Unit test: `AllowedDocumentTypes_TransportOffice_ReturnsCorrectTypes`
- [ ] Unit test: `UploadDocument_TransportOffice_AcceptsOfficeLicense`
- [ ] Unit test: `UploadDocument_TransportOffice_RejectsDriverLicense`

---

### TO-03 — دعم `UpdateMyProfile` لمكتب النقل
**الأولوية:** P1  
**Story Points:** 3  
**Acceptance Criteria:**
- [ ] `UpdateMyProfileRequest` يضيف `TransportOfficeData?`
- [ ] `HasCompatibleSections` يسمح بـ `TransportOfficeData` وحدها لـ TransportOffice
- [ ] `UpdateMyProfileAsync` يحدّث `TransportOfficeProfile` عبر `TryUpdate`
- [ ] `BuildProfileView` يُعيد `TransportOfficeView` مع البيانات الفعلية
- [ ] `UserProfileView` يضيف `TransportOfficeProfileView? TransportOffice`
- [ ] Unit test: `UpdateProfile_TransportOffice_UpdatesOfficeName`
- [ ] Unit test: `UpdateProfile_TransportOffice_RejectsDriverLicenseData`
- [ ] HTTP Integration test: `PUT /profiles/me` لـ TransportOffice

---

### TO-04 — دعم التوثيق لمكتب النقل
**الأولوية:** P1 — مطلوب قبل تفعيل مكتب النقل في الإنتاج  
**Story Points:** 5  
**Acceptance Criteria:**
- [ ] `IsVerificationSupported` تُرجع `true` لـ TransportOffice
- [ ] `BuildRequirements` branch لـ TransportOffice يُعدّد الحقول المطلوبة
- [ ] `FindMissingFields` يتحقق من بيانات TransportOffice
- [ ] `BuildSnapshot` يلتقط `TransportOfficeProfileData` و مستنداته
- [ ] `CollectDocumentIds` يضيف مستندات مكتب النقل
- [ ] `ProfileVerificationSnapshot` يضيف `TransportOfficeData?`
- [ ] Unit test: `GetRequirements_TransportOffice_ReturnsOfficeFields`
- [ ] Unit test: `Submit_TransportOffice_FailsWithMissingLicense`
- [ ] Unit test: `Submit_TransportOffice_SucceedsWithCompleteData`
- [ ] HTTP Integration test: دورة كاملة لمكتب النقل (register → upload → submit → approve)

---

### TO-05 — اختبارات HTTP Integration مخصصة لمكتب النقل
**الأولوية:** P2  
**Story Points:** 3  
**Acceptance Criteria:**
- [ ] Integration test: تسجيل TransportOffice كامل (OTP → Complete)
- [ ] Integration test: `GET /profiles/me` يُعيد `ProfileType=TransportOffice`
- [ ] Integration test: `POST /documents/OfficeLicense` ينجح
- [ ] Integration test: `POST /documents/DriverLicenseFront` يفشل بـ `InvalidDocumentType`
- [ ] Integration test: `GET /verifications/requirements` يُعيد متطلبات TransportOffice

---

## M. الملاحظات الختامية

1. **التسجيل يعمل** — مكتب النقل يمكنه إنشاء حساب Identity وملف `UserProfile` فارغ.
2. **الملف مجمّد بعد التسجيل** — 4 bugs جوهرية تمنع أي تقدم بعد التسجيل.
3. **الأساس موجود** — الـ Store، الـ Interface، الـ enum value — كلها موجودة. الجهد المطلوب هو ملء النموذج والمنطق.
4. **الأولوية الأولى:** TO-01 (نموذج البيانات) قبل أي شيء آخر — كل الميزات الأخرى تعتمد عليه.
5. **قرار Product مطلوب قبل TO-01:** ما هي الحقول الإلزامية لملف مكتب النقل في المرحلة الأولى؟ وهل يحتاج المكتب لـ `IdentityData` (هوية المالك الشخصية) أم فقط البيانات التجارية؟

---

*تم إنشاء هذا التقرير بناءً على الكود الفعلي في: `d:\None\Hamoola-Backend\Backend\` بتاريخ 2026-11-22.*  
*القرارات التجارية في هذا التقرير هي توصيات — لا تُنفَّذ قبل موافقة المنتج.*
