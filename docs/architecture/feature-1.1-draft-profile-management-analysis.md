# تقرير التحليل المعماري — Feature 1.1: Draft Profile Management

## Phase A: Analysis Only (AD-013 & Clean Architecture Alignment)

**المشروع:** منصة حمولة للخدمات اللوجستية (Hamoola Platform)  
**الموديول المستهدف:** `Hamoola.UserManagement`  
**الميزة قيد الدراسة:** Feature 1.1 — إدارة مسودة الملف الشخصي (Draft Profile Management)  
**الحالة:** تحليل معماري فقط (`Analysis Only`) — لا توجد أي تعديلات برمجية أو تغييرات على قاعدة البيانات.  
**المرجع التنظيمي:** خطة التنفيذ المعتمدة للقرارات `AD-013` و `AD-014` و `AD-015`.

---

## 1. ملخص الوضع الراهن الفعلي في الكود (Current Implementation Summary)

بعد فحص الكود البرمجي الفعلي في موديول `UserManagement` (الملفات: `UserProfile.cs`, `ProfileVerification.cs`, `UserProfileApplicationService.cs`, `ProfileVerificationApplicationService.cs`, `ProfileApiEndpoints.cs`):

1. **كيان `UserProfile` الحالي:**
   - يمثل كائناً وحيداً لكل مستخدم (`UserId`), ويحتوي على: `FullName`, `AccountType`, `ProfileType`, و `IdentityData`.
   - ترتبط به كيانات متخصصة مسجلة عبر مخازن مستقلة:
     - `CommercialRequesterProfile` (للسجل التجاري والمفوض).
     - `DriverProfile` (لرخصة القيادة وبيانات المركبة المؤقتة).
     - `IndividualRequesterProfile` و `TransportOfficeProfile`.
2. **سلوك `UpdateMyProfileAsync` الحالي:**
   - عند استدعاء `PUT /api/user-management/profiles/me`، يتم **تعديل كائن `UserProfile` والكيانات المتخصصة مباشرة في قاعدة البيانات**.
   - يتم التحقق من أن حالة التوثيق الحالية ليست `Submitted` أو `Rejected` لمنع التعديل أثناء المراجعة.
   - **الخلل الخطير المكتشف في السطر 121 من `UserProfileApplicationService.cs`:**  
     إذا كان المستخدم معتمداً بالفعل (`VerificationStatus.Approved`) ثم قام بتعديل اسمه أو بياناته، يقوم النظام تلقائياً بتحويل حالة التوثيق إلى `Draft` وتسجيل حدث `DraftedAfterApprovedChange`:
     ```csharp
     if (verification?.Status == VerificationStatus.Approved)
     {
         verification.Status = VerificationStatus.Draft; // ⚠️ يفقد اعتماده فوراً بمجرد حفظ تعديل!
         ...
     }
     ```
3. **آلية `SubmitAsync` الحالية:**
   - عند النقر على إرسال للتوثيق، يتحقق النظام من اكتمال الحقول الإلزامية والوثائق، ثم ينشئ لقطة مجمدة `ProfileVerificationSnapshot` ويحفظها داخل حدث التوثيق في `ProfileVerificationCase`.
4. **تخزين الوثائق:**
   - يتم رفع الوثائق عبر `UploadDocumentAsync` وتُخزن في جدول `profile_document_records` مع التحقق من النوع والحجم وملكيتها للمستخدم.

---

## 2. تحليل الفجوة المعمارية (Architectural Gap Analysis)

### أ. هل يتم تعديل `UserProfile` مباشرة حالياً؟

**نعم، يتم تعديله مباشرة.** لا يوجد كيان مستقل للمسودة؛ البيانات الحالية في `UserProfile` والملفات المتخصصة هي مزيج غير مفصول يمثل "آخر ما كتبه المستخدم"، سواء كان معتمداً أو غير معتمد.

### ب. هل توجد مسودة منفصلة حالياً؟

**لا توجد مسودة منفصلة.** الكيان الوحيد المنفصل هو `ProfileVerificationSnapshot`، ولكنه يُنشأ فقط كـ JSON/Value Object **بعد** الإرسال (`Submit`) لغرض المراجعة، وليس مسودة عمل يستطيع المستخدم حفظها والرجوع إليها وتعديلها تدريجياً.

### ج. ما البيانات التي يجب أن تبقى رسمية أثناء تعديل المستخدم لبياناته؟

المستخدم المعتمد (مثل سائق لديه رخصة سارية وينفذ رحلات، أو تاجر معتمد يمتلك ضماناً مالياً نشطاً):

- يجب أن تظل **بياناته الرسمية السابقة (Official Profile)**: اسمه المعتمد، رقمه الضريبي، رخصته السارية، وحالة اعتماده (`Approved`) هي المرئية في النظام التجاري وموديولات `OffersAgreements` و `Trips` و `Finance`.
- لا يجوز إسقاط اعتماده أو تحويله إلى `Draft` بمجرد رغبته في تحديث رقم سجل تجاري أو تجديد وثيقة!

### د. هل يمكن أن يكون للمستخدم ملف رسمي مع طلب تحديث جديد قيد المراجعة؟

**بالتأكيد، وهذا هو جوهر القرار المعماري AD-013.**
يجب أن يدعم النظام تزامناً آمناً:

- **ملف رسمي معتمد (`Official Profile`):** نشط ومعتمد ويقود العمليات التشغيلية.
- **مسودة تعديل معلقة (`Pending Draft / Update Request`):** قيد الإعداد أو قيد المراجعة الإدارية، ولا تسري إلا بعد صدور قرار المراجع بقبولها.

### هـ. ما علاقة `RegistrationProcess` بالمسودة؟

- كائن `RegistrationProcess` هو مسار مؤقت (Ephemeral Onboarding Workflow) لإتمام التحقق من رقم الهاتف عبر OTP، وقبول الشروط والأحكام، وربط الحساب بـ Identity.
- بمجرد اكتمال تسجيل الحساب وإنشاء الهوية والدخول الأول (`Completed`)، **ينتهي دور `RegistrationProcess` تماماً**. لا ينبغي استخدام `RegistrationProcess` كمسودة لتعديل الملفات الشخصية اللاحقة.

### و. هل توجد كيانات حالية يمكن إعادة استخدامها بدلاً من اختراع جداول مكررة؟

**نعم.** الكيانات الحالية تمثل التصميم السليم لبيانات البروفايل (`UserProfile`, `CommercialRequesterProfile`, `DriverProfile`)، ولكن ينقصها التمييز الصريح بين:

1. **البيانات الحية المعتمدة (Official):** ما تم اعتماده ويُقرأ عبر النظام.
2. **بيانات المسودة (Draft):** مساحة عمل المستخدم الخاصة للتعديل قبل الإرسال.

---

## 3. التصميم المعماري المقترح لـ Feature 1.1 (Proposed Architectural Design)

### 1. النموذج المعماري لإدارة المسودة مقابل الملف الرسمي:

نقترح أحد خيارين هندسيين، ونوصي بالخيار الأول:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        PROPOSED ARCHITECTURAL PATTERN: OPTION 1                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ Working Draft Workspace ]                     [ Official Active State ]            │
│   ProfileDraft (Entity / Working Table)          UserProfile (Official State)          │
│   ──────────────────────────────────             ─────────────────────────────         │
│   • FullName (Draft)                             • FullName (Official Approved)        │
│   • IdentityData (Draft)                         • IdentityData (Official)             │
│   • Commercial/Driver Data (Draft)               • VerificationStatus = Approved       │
│   • State: Draft, SubmittedForReview             • Visible to Trips, Finance, Offers   │
│   • User edits freely anytime                    • Read-only to marketplace            │
│                                                                                        │
│                            │                                                           │
│                            │ 1. Submit -> Creates Snapshot                             │
│                            ▼                                                           │
│                  ProfileVerificationCase                                               │
│                            │                                                           │
│                            │ 2. Admin Approves -> Promotes Draft to Official           │
│                            └───────────────────────────────►                           │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

#### البديل المقترح والموصى به (Option 1 - Clean Separation):

- **إبقاء `UserProfile` كملف رسمي معتمد (Official Profile).**
- **إضافة كيان مسودة مخصص: `UserProfileDraft` (أو تخصيص حالة مسودة واضحة):**
  - يحتوي على نفس حقول المسودة القابلة للتعديل (`FullName`, `IdentityData`, `CommercialData`, `DriverData`).
  - عند التسجيل الجديد: ينشئ المستخدم المسودة أولاً، ويكون `UserProfile` بحالة `PendingInitialVerification`.
  - عند التعديل لمستخدم معتمد: يعدل المستخدم في `UserProfileDraft`، بينما يظل `UserProfile` محتفظاً ببياناته المعتمدة وحالته `Approved`.
  - عند قبول الإدارة: يتم نسخ (Promote) بيانات `UserProfileDraft` إلى `UserProfile`، وتعود المسودة لحالة مستقرة.

#### البديل المقارن (Option 2 - Versioned In-Place State):

- استخدام نفس جدول `UserProfile` مع حقول إضافية: `ApprovedData` (JSON) و `DraftData` (JSON).
- **عيوب البديل 2:** يقلل كفاءة الفهرسة والبحث الصارم في قاعدة البيانات ويجعل العلاقات البرمجية معقدة.

### 2. دورة حياة المسودة (Draft Lifecycle):

1. **`Uninitialized / Empty`:** المستخدم أنشأ حسابه للتو، تُهيأ له مسودة فارغة.
2. **`EditableDraft`:** المستخدم يعدل الحقول، يرفع الوثائق، ويحفظ تدريجياً عبر `PUT /api/user-management/profiles/me/draft`.
3. **`Submitted`:** نقر المستخدم على "إرسال للتوثيق". يتم فحص اكتمال الحقول، وقفل المسودة ضد التعديل، وتوليد `Snapshot` وإرسالها لطابور مراجعة الإدارة.
4. **`ReopenedForCorrection`:** رفض المراجع وثيقة معينة؛ تعود المسودة لحالة القابلية للتعديل مع إظهار ملاحظات المراجع للمستخدم.
5. **`PromotedToOfficial`:** وافقت الإدارة؛ تُنسخ بيانات المسودة إلى الملف الرسمي، وتصبح المسودة جاهزة لأي تعديل مستقبلي دون المساس بالملف الرسمي.

### 3. سيناريو التعديل لمستخدم معتمد مسبقاً (Updating Verified Profile):

- التاجر المعتمد لديه رحلات جارية ومحفظة نشطة.
- يفتح التطبيق لتعديل العنوان أو تجديد السجل:
  - يسترجع النظام المسودة عبر `GET /api/user-management/profiles/me/draft`.
  - يكتب التعديل ويحفظه عبر `PUT /api/user-management/profiles/me/draft`.
  - **الأثر على النظام:** `UserProfile.VerificationStatus` يظل `Approved`، والرحلات مستمرة دون أدنى توقف.
  - عند إرسال المسودة، يدخل طلب التعديل طابور الإدارة كـ `UpdateVerificationCase`.
  - فور اعتماد التعديل، تنعكس التحديثات على `UserProfile`.

---

## 4. خطة الاختبارات المقترحة لـ Feature 1.1 (Proposed Test Plan)

لإثبات نجاح Feature 1.1 دون أي شك، سنصمم اختبارات وحدات وتكامل جديدة تغطي الحالات التالية:

1. **`Draft_Creation_InitialUser`:** التحقق من أن المستخدم الجديد يحصل على مسودة فارغة صالحة للتعديل فور اكتمال تسجيله.
2. **`Draft_Update_SavesPartialData`:** التحقق من أن حفظ المسودة يسمح بالحقول الجزئية (Draft State) ولا يشترط اكتمال جميع الوثائق أثناء التعديل الأولي.
3. **`Draft_Isolation_OfficialProfileNotModified`:** **(الاختبار الجوهري لـ AD-013)** التحقق من أن تعديل المسودة لمستخدم معتمد مسبقاً لا يغير حقول `UserProfile` الرسمية ولا يغير حالته `Approved`.
4. **`Draft_Authorization_UserCannotModifyOtherUsersDraft`:** التحقق من عزل الأمان الصارم (403/404) عند محاولة تعديل مسودة لا يملكها المستخدم.
5. **`Draft_Locking_WhenSubmitted`:** التحقق من قفل المسودة ومنع تعديلها فور انتقالها إلى حالة `Submitted` بانتظار قرار الإدارة.
6. **`Draft_Document_Validation`:** التحقق من أن المسودة لا تقبل ربط وثائق غير موجودة أو وثائق تعود لمستخدم آخر.

---

## 5. الملفات المتوقع تأثرها في Feature 1.1 (Affected Files Matrix)

| الملف ومساره                                                                    |   نوع التغيير    | سبب التعديل ودوره المعماري                                                                                                                                    |
| :------------------------------------------------------------------------------ | :--------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `UserManagement/Domain/Entities/UserProfile.cs`                                 |      تعديل       | إضافة حقول/خصائص تميز بين الحالة الرسمية المعتمدة وحالة المسودة، أو تعريف كيان `UserProfileDraft`.                                                            |
| `UserManagement/Domain/Entities/UserProfileDraft.cs`                            | **جديد (مقترح)** | كيان مستقل لمسودة العمل لعزل بيانات المسودة كلياً عن الملف الرسمي وفق AD-013.                                                                                 |
| `UserManagement/Application/Features/Profiles/ProfileManagementContracts.cs`    |      تعديل       | إضافة عقود ونماذج نقل البيانات الخاصة بالمسودة (`DraftProfileView`, `UpdateDraftProfileRequest`).                                                             |
| `UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs` |      تعديل       | فصل دوال التعامل مع المسودة (`GetMyDraftAsync`, `UpdateMyDraftAsync`) عن قراءة الملف الرسمي (`GetMyProfileAsync`)، وحذف السطر الذي يسقط الاعتماد عند التعديل. |
| `UserManagement/Application/Interfaces/IUserProfileStores.cs`                   |      تعديل       | إضافة واجهة التخزين للمسودة `IUserProfileDraftStore`.                                                                                                         |
| `UserManagement/Infrastructure/InMemoryProfileStores.cs`                        |      تعديل       | إضافة التنفيذ المؤقت لمخزن المسودة لدعم الاختبارات السريعة.                                                                                                   |
| `UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs`                          |      تعديل       | إضافة مسارات صريحة للمسودة: `GET /api/user-management/profiles/me/draft` و `PUT /api/user-management/profiles/me/draft`.                                      |
| `tests/Hamoola.UserManagement.Tests/`                                           |  تعديل / إضافة   | إضافة حزمة اختبارات `DraftProfileManagementTests.cs` للتحقق من العزل الكامل.                                                                                  |

---

## 6. التغييرات المحتملة على قاعدة البيانات (Database Impact)

- **في هذه المرحلة (Phase A):** **لن يتم تنفيذ أي تغيير على قاعدة البيانات أو Migrations.**
- **التصميم المستقبلي لـ Persistence:**
  - إضافة جدول جديد مخصص للمسودة: `user_management.user_profile_drafts` مرتبط بـ `user_profiles.id`.
  - أو إضافة حقول تدعم حالة المسودة داخل نفس المخطط.
  - سيتم تقديم تصميم Persistence تفصيلي عند الوصول لمرحلة الـ Persistence الخاصة بالـ Feature.

---

## 7. المخاطر والبدائل والتوصية المعمارية (Risks & Final Recommendation)

| الخيار المعماري                                                  | المزايا                                                                                                       | المخاطر والعيوب                                                                                | الموقف والتوصية                            |
| :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------- | :----------------------------------------- |
| **الوضع الحالي (تعديل مباشر على `UserProfile` وإسقاط الاعتماد)** | بسيط ولا يحتاج جداول جديدة.                                                                                   | عالي الخطورة: المستخدم المعتمد يفقد صفته الحية عند أي تعديل، وخلط غير آمن بين المسودة والرسمي. | **مرفوض قطعاً (ينتهك AD-013).**            |
| **Option 1: إنشاء كيان مسودة منفصل `UserProfileDraft`**          | عزل تام للمسؤوليات، حماية 100% للملف الرسمي المعتمد، إمكانية التعديل بحرية دون قفل الحساب، وتوافق تام مع DDD. | يتطلب إدارة كائن إضافي ومزامنة البيانات عند الاعتماد.                                          | **هو الخيار الموصى به هندسياً ومعمارياً.** |
| **Option 2: دمج المسودة والرسمي كأعمدة JSON في نفس الجدول**      | جدول واحد فقط.                                                                                                | صعوبة التحقق من الحقول وفقدان قيود التكامل، وضعف الاستعلامات.                                  | غير محبذ.                                  |

---

## 8. الأسئلة والقرارات المفتوحة للموافقة قبل الانتقال إلى التصميم التففيذي (Phase B)

وفق مبادئ `arch-partner`، نطرح **سؤالاً محدداً ومحورياً** للاعتماد:

> [!IMPORTANT]
> **السؤال المطلوب اعتماده للانتقال إلى المرحلة التالية (Phase B: Design Proposal):**  
> **هل توافق على اعتماد (Option 1) بإنشاء كيان مخصص لمسودة الملف الشخصي (`UserProfileDraft`) مع واجهات مخصصة (`/api/user-management/profiles/me/draft`)، بحيث تبقى بيانات `UserProfile` مخصصة حصراً للبيانات الرسمية المعتمدة، مع إلغاء السلوك الحالي الذي يسقط اعتماد المستخدم عند التعديل؟**

---

_بانتظار توجيهكم الصريح وملاحظاتكم على هذا التحليل لاعتماد التوجه والانتقال إلى Phase B._
