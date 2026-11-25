# وثيقة مقترح التصميم المعماري النهائي المنقح — Feature 1.1: Draft Profile Management
## Final Design Document (Addressing Architectural Review & Boundary Clarifications)

**المشروع:** منصة حمولة للخدمات اللوجستية (Hamoola Platform)  
**الموديول:** `Hamoola.UserManagement`  
**الميزة:** Feature 1.1 — إدارة مسودة الملف الشخصي (Draft Profile Management)  
**الحالة:** مواصفة معمارية نهائية منقحة للنقاش والاعتماد (`Final Design Review — Pending Explicit Approval`) — لا توجد أي تعديلات برمجية منفذة.  
**المرجع:** القرارات المعمارية المعتمدة `AD-013` و `AD-014` و `AD-015`.  
**المستند المستهدف:** `docs/architecture/feature-1.1-draft-profile-management-design.md`

---

## 1. التوافق التراجعي الكامل مع تطبيق Flutter (Flutter Backward Compatibility)

### أ. تحليل سلوك تطبيق Flutter الحالي بدقة:
يعتمد تطبيق الهاتف المحمول (Flutter) حالياً على دورة عمل **Read-Modify-Write**:
1. عند فتح شاشة الملف الشخصي، يستدعي التطبيق `GET /api/user-management/profiles/me`.
2. يعرض البيانات الحالية في حقول الإدخال، ويقوم المستخدم بتعديل بعض البيانات أو رفع وثائق جديدة.
3. يضغط المستخدم زر "حفظ" (Save)، فيرسل التطبيق طلب `PUT /api/user-management/profiles/me`.
4. يستقبل التطبيق كائن `UserProfileView` المحدث ويُعيد مباشرة استدعاء `GET /api/user-management/profiles/me` أو يعتمد على ما رجع له لتحديث واجهته فوراً.

### ب. المعالجة المعمارية لمنع عرض بيانات رسمية قديمة بعد الـ PUT:
لحل الإشكالية دون الحاجة لتحديث فوري لكود Flutter ودون كسر العقد المعماري:
- **في مسار `PUT /api/user-management/profiles/me`:**
  - يتم توجيه الحفظ دائماً إلى **مسودة الملف الشخصي (`UserProfileDraft`)**.
  - يتم إرجاع كائن الاستجابة المعياري `ApiResponse<UserProfileView>` بحيث يمثل **البيانات المحفوظة حديثاً في المسودة** فوراً (`200 OK`)؛ وبذلك يرى تطبيق Flutter نجاح العملية وتحديث البيانات لحظياً.
- **في مسار `GET /api/user-management/profiles/me` (Effective Profile Resolution):**
  - **للمستخدم الجديد (غير المعتمد بعد):** بما أنه لا يملك ملفاً رسمياً معتمداً، يقرأ المسار مباشرة من مسودته النشطة (`UserProfileDraft`)؛ فيرى دائماً بياناته التي حفظها.
  - **للمستخدم المعتمد مسبقاً (`Approved`):**
    - إذا كانت لديه مسودة تعديل نشطة (`Active Draft`):
      - **التصميم التوافقي الذكي:** يعيد المسار البيانات المدمجة للمستخدم نفسه في حقول `UserProfileView` ليرى ما قام بتعديله على شاشته، مع إرفاق الكائن الإرشادي الصريح `"pendingDraft": { ... }` والكائن الرسمي `"officialProfile": { ... }`.
      - **الأمان التشغيلي:** العمليات الداخلية للمنصة (الرحلات في `Trips`، والضمان المالي في `Finance`، والمطابقة في `OffersAgreements`) تقرأ **حصراً** من كائن `UserProfile` الرسمي المعتمد عبر العقود البينية (`Contracts`) ولا ترى مسودة التعديل إطلاقاً حتى يتم اعتمادها من الإدارة.
- **المسارات الصريحة الجديدة للواجهات الحديثة:**
  - `GET /api/user-management/profiles/me/draft`: استرجاع مساحة عمل المسودة حصراً.
  - `PUT /api/user-management/profiles/me/draft`: حفظ مساحة عمل المسودة حصراً.

---

## 2. آلية تهيئة المسودة (Draft Initialization)

### أ. للمستخدم الجديد (Initial Registration Flow):
1. عند اكتمال التحقق من الهاتف والدخول الأول في `RegistrationProcess`، تتولى خدمة `UserProfileCreationService` إنشاء كيان `UserProfile` الأساسي.
2. **التهيئة التلقائية للمسودة:** تقوم خدمة `UserProfileCreationService` فور إنشاء `UserProfile` بإنشاء مسودة فارغة مرتبطة به `UserProfileDraft` بالحالة `Active` و `Version = 1`، وترث الاسم ونوع الحساب (`FullName`, `ProfileType`).
3. إذا طلب المستخدم مسودته ولم تكن موجودة لأي سبب، تقوم دالة `GetMyDraftAsync` بتهيئتها ذاتياً (Lazy Initialization) وإرجاعها فارغة وقابلة للتعديل.

### ب. للمستخدم المعتمد مسبقاً (`Approved User`):
1. عندما يقرر مستخدم معتمد البدء في تعديل بياناته، يستدعي `GET /api/user-management/profiles/me/draft`.
2. **الاستنساخ الأولي من الرسمي (Clone from Official Profile):**
   - إذا لم تكن هناك مسودة نشطة سابقة، يقوم النظام **تلقائياً بنسخ بيانات ملفه الرسمي المعتمد الحالي** (`FullName`, `IdentityData`, والبيانات المتخصصة المعتمدة) ووضعها كبداية لمسودته النشطة الجديدة.
   - **الهدف:** تمكين المستخدم من تعديل حقل واحد (مثلاً تجديد تاريخ انتهاء السجل التجاري فقط) دون أن يُجبر على إعادة إدخال كافة بياناته ووثائقه من الصفر!
3. **الحصانة التامة للملف الرسمي:**
   - تعديل هذه المسودة وحفظها مراراً وتكراراً يتم فقط داخل جدول `user_profile_drafts`.
   - يظل كائن `UserProfile` في جدول `user_profiles` محتفظاً ببياناته الرسمية السابقة، وتظل حالة اعتماده `Approved` فعالة في السوق بلا أدنى انقطاع.

---

## 3. العلاقة بين `UserProfile` و `UserProfileDraft` والقيود المرجعية

### أ. ضمان الوجود والترتيب المعماري (Dependency Direction):
- **قاعدة ذهبية:** **لا توجد مسودة بدون ملف شخصي أساسي قائم.**
  - `UserProfile` هو الجذر الأساسي للهوية الشخصية في موديول `UserManagement` ويُنشأ بمجرد نجاح التسجيل الأولي بواسطة `UserProfileCreationService`.
  - كيان `UserProfileDraft` يرتبط دائماً بـ `UserProfileId` كمرجع إلزامي (`Foreign Key`).

### ب. القيود المرجعية في قاعدة البيانات (Relational Invariants):
```
┌─────────────────────────────────┐           ┌─────────────────────────────────┐
│          user_profiles          │ 1       1 │      user_profile_drafts        │
├─────────────────────────────────┤           ├─────────────────────────────────┤
│ id (PK, UUID)                   │◄──────────┤ user_profile_id (FK, UUID)      │
│ user_id (Unique, UUID)          │           │ user_id (Unique Index, UUID)    │
│ full_name (Official)            │           │ full_name (Draft)               │
│ profile_type (Enum)             │           │ profile_type (Enum)             │
│ identity_data (Official JSONB)  │           │ identity_data (Draft JSONB)     │
│ is_verified (Boolean)           │           │ status (DraftStatus)            │
│ created_at_utc                  │           │ version (Concurrency Token)     │
└─────────────────────────────────┘           └─────────────────────────────────┘
```
- **قيد الفهرس الفريد (Unique Index):**
  `CREATE UNIQUE INDEX uq_user_profile_drafts_user_id ON user_management.user_profile_drafts(user_id);`
  هذا القيد يضمن استحالة وجود أكثر من مسودة نشطة واحدة لنفس المستخدم.

---

## 4. التحكم في التزامن المتفائل واستجابة التعارض (Concurrency Control & HTTP 409)

### أ. آلية استخدام عمود `Version`:
1. يحتوي كيان `UserProfileDraft` على عمود عداد صحيح: `public int Version { get; set; } = 1;`.
2. عند استرجاع المسودة عبر `GET /me/draft` (أو `GET /me`)، يُرسل رقم النسخة الحالي للمستخدم (مثلاً `version: 3`).
3. عند إرسال التعديل عبر `PUT`، يُرسل العميل رقم النسخة التي عدل عليها:
   ```json
   {
     "version": 3,
     "fullName": "الاسم المعدل",
     ...
   }
   ```
4. تفحص خدمة `UpdateMyDraftAsync`:
   - إذا كان `request.Version != draft.Version` (بسبب قيام المستخدم بحفظ تعديل أحدث من جهاز أو نافذة أخرى):
     - ترفض الخدمة العملية فوراً وتُرجع فشلاً من نوع `ProfileOperationFailure.ConcurrencyConflict`.
     - يعيد الـ API رمز الاستجابة المعياري: **`HTTP 409 Conflict`**.
     - رسالة الخطأ توضح: *"تم تعديل هذه المسودة بواسطة جلسة أحدث، يرجى إعادة تحميل الصفحة واستئناف التعديل"*.
5. إذا كان الرقم مطابقاً:
   - يتم حفظ البيانات وزيادة العداد ذرياً: `draft.Version++;`.

---

## 5. تموضع `TemporaryVehicleData` وخطة الانتقال لـ TransportResources (AD-015)

### أ. الوضع المؤقت (Temporary Migration Bridge):
- **الحقيقة البرمجية:** موديول `UserManagement` يمتلك حالياً كائن `DriverVehicleData` في ملف السائق لتمكين تطبيق Flutter من حفظ رقم اللوحة والنوع وسنة الصنع.
- **التوصية الصارمة:**
  - يتم الاحتفاظ بهذا الكائن داخل `UserProfileDraft` تحت اسم صريح وموثق:
    `public DriverVehicleData? TemporaryVehicleData { get; set; }`
  - **التأكيد:** هذه **ليست** ملكية دائمة لبيانات المركبات؛ بل مجرد وعاء مؤقت (Data Carrier) لمنع انكسار واجهات Flutter الحالية.

### ب. خطة الانتقال الصارمة ومنع ازدواجية المصدر (Single Source of Truth):
1. **في Feature 1.1:** يستمر السائق في إدخال بيانات مركبته المبدئية في مسودته دون أي تغيير على واجهته في Flutter.
2. **عند تنفيذ موديول `TransportResources` (المرحلة القادمة):**
   - تُنشأ كيانات المركبة الحقيقية (`Vehicle`, `VehicleType`, `VehicleDocument`) في مخطط `transport_resources`.
   - عند مراجعة واعتماد ملف السائق، تقوم خدمة المراجعة بقراءة `TemporaryVehicleData` من المسودة وإرسال أمر تكاملي لإنشاء سجل مركبة رسمي في `TransportResources`، مع ربطها بالسائق ديناميكياً (`DriverVehicleAssignment`).
   - بمجرد اكتمال ذلك، يتم إيقاف (Deprecate) حقل `TemporaryVehicleData` في `UserManagement` وتوجيه التطبيق لاستخدام واجهات `TransportResources` المستقلة.

---

## 6. معالجة الاتساق الإضافية (Phone Number & DraftStatus)

### أ. رقم الهاتف (Phone Number Invariant):
- **رقم الهاتف ليس جزءاً من مسودة الملف الشخصي القابلة للتعديل العادي.**
- رقم الهاتف يمثل **الهوية الرقمية الأساسية** للمستخدم ويخضع لإدارة حصرية من موديول `Identity`.
- تعديل رقم الهاتف يتطلب مساراً أمنياً معزولاً يتضمن إعادة التحقق عبر OTP (`Phone Change Challenge`).
- في مسودة الملف الشخصي، لا يوجد حقل لتعديل رقم الهاتف؛ ولهذا تم تنقيح وتصحيح كافة الاختبارات وحذف أي ذكر لتعديل رقم الهاتف داخل مسودة البروفايل.

### ب. تبسيط وحسم دور `DraftStatus`:
- في مرحلة Feature 1.1، **يمتلك المستخدم مسودة واحدة دائمة ومستمرة**.
- تم إلغاء حالة `Archived` غير الضرورية في هذه المرحلة؛ ليكون التعداد دقيقاً ومطابقاً للحدود المعمارية الحالية:
  ```csharp
  namespace Hamoola.UserManagement.Domain.Entities;

  public enum DraftStatus
  {
      Active = 1 // المسودة نشطة وقابلة للتعديل والحفظ المتكرر
  }
  ```
  *(حالة `Submitted / Locked` ستضاف حصراً في Feature 1.2 عند بناء منطق التقديم والتجميد).*

---

## 7. نموذج النطاق والكيانات المعتمدة لـ Feature 1.1 (Domain Model)

```csharp
namespace Hamoola.UserManagement.Domain.Entities;

public sealed class UserProfileDraft
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public Guid UserProfileId { get; init; }
    public UserProfileType ProfileType { get; init; }
    
    // البيانات العامة
    public string FullName { get; set; } = string.Empty;
    public IdentityProfileData? IdentityData { get; set; }
    
    // البيانات المتخصصة (مفصولة بحسب نوع الملف)
    public CommercialRegistryData? CommercialRegistryData { get; set; }
    public AuthorizedRepresentativeData? RepresentativeData { get; set; }
    public DriverLicenseData? DriverLicenseData { get; set; }
    
    // جسر مؤقت لـ Flutter وفق AD-015
    public DriverVehicleData? TemporaryVehicleData { get; set; }
    
    public DraftStatus Status { get; set; } = DraftStatus.Active;
    public int Version { get; set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
```

---

## 8. عقود واجهات البرمجة النهائية (API Contracts)

### أ. استرجاع المسودة (`GET /api/user-management/profiles/me/draft`):
**الاستجابة (`200 OK`):**
```json
{
  "succeeded": true,
  "message": "تم استرجاع مسودة الملف الشخصي بنجاح",
  "data": {
    "draftId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "profileType": "Driver",
    "status": "Active",
    "version": 2,
    "fullName": "فهد ناصر الشميري",
    "identityData": {
      "fullName": "فهد ناصر الشميري",
      "documentType": "NationalId",
      "nationality": "Yemeni",
      "documentNumber": "00192841"
    },
    "commercialRequester": null,
    "driver": {
      "licenseData": {
        "licenseNumber": "88201",
        "category": "HeavyTransport"
      },
      "temporaryVehicleData": {
        "plateNumber": "ص-1049-نقل",
        "vehicleType": "Flatbed"
      }
    },
    "updatedAtUtc": "2026-11-23T17:40:00Z"
  }
}
```

### ب. تعديل المسودة (`PUT /api/user-management/profiles/me/draft`):
**الطلب (Request):**
```json
{
  "version": 2,
  "fullName": "فهد ناصر الشميري",
  "identityData": {
    "fullName": "فهد ناصر الشميري",
    "documentType": "NationalId",
    "nationality": "Yemeni",
    "documentNumber": "00192841",
    "issuingAuthority": "تعز",
    "personalPhotoDocumentId": "8f88c3a1-1234-4567-89ab-cdef01234567"
  },
  "commercialRegistryData": null,
  "representativeData": null,
  "driverLicenseData": {
    "licenseNumber": "88201",
    "category": "HeavyTransport"
  },
  "vehicleData": {
    "plateNumber": "ص-1049-نقل",
    "vehicleType": "Flatbed"
  }
}
```

---

## 9. خطة الاختبارات النهائية لـ Feature 1.1 (Updated Test Suite)

تتضمن حزمة الاختبارات الجديدة `DraftProfileManagementTests.cs` (8 اختبارات دقيقة تلتزم بحدود Feature 1.1 الصارمة):

| معرّف الاختبار | اسم الاختبار البرمجي | السيناريو والتحقق الهندسي |
| :--- | :--- | :--- |
| **TEST-01** | `GetMyDraft_NewUser_InitializesAndReturnsEmptyDraft` | مستخدم جديد يستدعي المسودة لأول مرة؛ يتم تهيئتها بنجاح وربطها بنوع حسابه و `Version = 1`. |
| **TEST-02** | `GetMyDraft_ApprovedUser_InitializesFromOfficialProfile` | مستخدم معتمد يستدعي المسودة لأول مرة؛ يتم تهيئتها تلقائياً بنسخة مطابقة من بيانات ملفه الرسمي المعتمد. |
| **TEST-03** | `UpdateDraft_PartialData_SavesSuccessfully` | حفظ مسودة بحقول جزئية (الاسم ورقم الهوية فقط)؛ ينجح الحفظ برمز 200 وتتحدث `UpdatedAtUtc`. |
| **TEST-04** | `UpdateDraft_ApprovedUser_OfficialProfileRemainsUntouched` | **(اختبار AD-013 الجوهري)** مستخدم معتمد يعدل مسودته؛ نتحقق من أن `UserProfile` الرسمي وحالته `Approved` لم يتغيرا إطلاقاً. |
| **TEST-05** | `UpdateDraft_ConcurrencyConflict_ReturnsConflict409` | **(اختبار التحكم بالتزامن)** إرسال رقم نسخة قديم (`request.Version != draft.Version`)؛ يُرفض الطلب برمز `409 Conflict`. |
| **TEST-06** | `BackwardCompatibility_PutMyProfile_UpdatesDraftAndReturnsView` | استدعاء المسار القديم `PUT /profiles/me`؛ نتحقق من كتابته في المسودة، وعدم إسقاط الاعتماد، وإرجاع البيانات المحدثة. |
| **TEST-07** | `UpdateDraft_UnownedDocument_FailsWithDocumentNotFound` | محاولة ربط وثيقة تعود لمستخدم آخر في المسودة؛ تُرفض برمز 404. |
| **TEST-08** | `UpdateDraft_SectionMismatch_FailsWithInvalidProfileType` | محاولة إرسال بيانات رخصة قيادة لمسودة من نوع تاجر (`CommercialRequester`)؛ تُرفض برمز 400. |

---

## 10. قائمة الملفات التي سيتم العمل عليها في مرحلة التنفيذ (Phase C)

| الملف ومساره | الإجراء |
| :--- | :---: |
| `Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfileDraft.cs` | **[ملف جديد]** |
| `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/ProfileManagementContracts.cs` | تعديل |
| `Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IUserProfileStores.cs` | تعديل |
| `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/InMemoryProfileStores.cs` | تعديل |
| `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs` | تعديل |
| `Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs` | تعديل |
| `Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Features/Profiles/DraftProfileManagementTests.cs` | **[ملف جديد]** |

---

## 11. القرار المعماري النهائي المطلوب لاعتماد التصميم والانتقال للتنفيذ

> [!IMPORTANT]
> **هل تعتمد هذه النسخة النهائية المنقحة من تصميم Feature 1.1، لنبدأ فوراً مرحلة التنفيذ البرمجي (Phase C: Implementation) وكتابة الاختبارات والكود المعتمد فقط؟**
